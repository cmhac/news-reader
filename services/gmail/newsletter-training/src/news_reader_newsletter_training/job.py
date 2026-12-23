"""A whole run: write, check, train, test and save, in steps that survive a stop.

Everything a restart needs is in storage: ``state.json`` and one file per batch of senders. Which
senders pass and what is still missing is worked out from those files each time.
"""

from __future__ import annotations

import json
from collections import Counter, defaultdict
from collections.abc import Callable, Mapping, Sequence
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field, replace
from datetime import UTC, datetime
from typing import Any
from uuid import uuid4

from . import check, report, testlist
from .claude import ClaudeUnavailable, Client, Ledger, LimitReached
from .fit import fit
from .grid import Slot, build
from .recipe import Recipe
from .records import Record, archive, dataset_files, parse_files, unpack
from .store import Store
from .write import Attempt, Writer, units

__all__ = ["Job", "Result", "Stopped"]

CURRENT = "current.json"
TEST_LIST = "test-list.json"
SCORE_LOG = "score-log.json"


class Stopped(RuntimeError):
    """The run stopped early with its work saved. The message says why."""


@dataclass
class State:
    run: str
    mode: str
    recipe: str
    status: str = "running"
    spent: float = 0.0
    reserved: float = 0.0
    batches: int = 0
    reason: str | None = None
    # The start that is working on the run. A later start takes over.
    owner: str = ""


@dataclass(frozen=True)
class Result:
    run: str
    cleared: bool
    why: str
    cost: float


def _json(data: Any) -> bytes:
    return (json.dumps(data, ensure_ascii=False, indent=1, sort_keys=True) + "\n").encode()


def _utc_now() -> datetime:
    return datetime.now(UTC)


def _print(line: str) -> None:
    """At once, so the log of a long run shows where it is."""
    print(line, flush=True)


@dataclass
class Job:
    """``make_client`` builds the Claude client around the run's ledger."""

    recipe: Recipe
    prompts: Mapping[str, str]
    runs: Store
    make_client: Callable[[Ledger], Client]
    tests: Store | None = None
    models: Store | None = None
    code: str = "unknown"
    now: Callable[[], datetime] = _utc_now
    log: Callable[[str], None] = _print
    _state: State = field(init=False)

    # Saved state

    def _path(self, name: str) -> str:
        return f"runs/{self._state.run}/{name}"

    def _save_state(self) -> None:
        self.runs.write(self._path("state.json"), _json(vars(self._state)))

    def _begin(self, mode: str, resume: bool, again: str | None = None) -> None:
        """Continue the current run when it is unfinished and asks for the same mail.

        A finished run is only paid for again when ``again`` names it, so a start nobody meant
        costs nothing.
        """
        pointer = self.runs.read(CURRENT) if resume else None
        if pointer:
            raw = self.runs.read(f"runs/{json.loads(pointer)['run']}/state.json")
            old = State(**json.loads(raw)) if raw else None
            same = old is not None and (old.mode, old.recipe) == (mode, self.recipe.hash)
            if old is not None and same and old.status == "finished" and again != old.run:
                raise Stopped(
                    f"run {old.run} already made this {mode} dataset; change the recipe, "
                    f"or give {old.run} as the run to pay for again"
                )
            if old is not None and same and old.status != "finished":
                # A batch that was cut off counts as if it cost the most it could.
                self._state = replace(
                    old,
                    spent=old.spent + old.reserved,
                    reserved=0.0,
                    status="running",
                    owner=uuid4().hex,
                )
                self._save_state()
                self.log(f"continuing run {old.run}, ${self._state.spent:.2f} spent so far")
                return
        name = f"{mode}-{self.now():%Y-%m-%d.%H%M%S}"
        self._state = State(name, mode, self.recipe.hash, owner=uuid4().hex)
        if not self.runs.create(self._path("state.json"), _json(vars(self._state))):
            raise Stopped(f"run {self._state.run} already exists")
        if resume:
            self.runs.write(CURRENT, _json({"run": self._state.run}))
        self.log(f"starting run {self._state.run}")

    def _check_owner(self) -> None:
        """Two starts can be active at once. The older one stops, so nothing is paid for twice."""
        raw = self.runs.read(self._path("state.json"))
        if raw and json.loads(raw).get("owner", "") != self._state.owner:
            raise Stopped(f"another start is now working on run {self._state.run}")

    def _stop(self, reason: str) -> Stopped:
        self._state.status, self._state.reason = "stopped", reason
        self._save_state()
        return Stopped(reason)

    # Writing

    def _load_attempts(self) -> list[Attempt]:
        attempts: list[Attempt] = []
        while raw := self.runs.read(self._path(f"batches/{self._state.batches + 1:04d}.jsonl")):
            attempts += [Attempt.from_json(json.loads(line)) for line in raw.splitlines()]
            self._state.batches += 1
        return attempts

    def _batch(
        self, writer: Writer, ledger: Ledger, work: Sequence[tuple[tuple[Slot, ...], int]]
    ) -> list[Attempt]:
        """Write one batch and save it. A stop saves whatever was finished first."""
        self._check_owner()
        most = sum(writer.most(unit, n) for unit, n in work)
        self._state.reserved = min(most, max(0.0, ledger.limit - ledger.spent))
        self._save_state()
        done: list[Attempt] = []
        stop: Exception | None = None
        with ThreadPoolExecutor(self.recipe.limits.workers) as pool:
            for future in [pool.submit(writer.run, unit, n) for unit, n in work]:
                try:
                    done += future.result()
                except (LimitReached, ClaudeUnavailable) as error:
                    stop = error
        self._check_owner()
        if done:
            self._state.batches += 1
            lines = [json.dumps(a.to_json(), ensure_ascii=False) + "\n" for a in done]
            self.runs.write(
                self._path(f"batches/{self._state.batches:04d}.jsonl"), "".join(lines).encode()
            )
        self._state.spent, self._state.reserved = ledger.spent, 0.0
        self._save_state()
        if stop is not None:
            raise self._stop(str(stop))
        return done

    def _write(self, slots: Sequence[Slot]) -> tuple[dict[str, Record], list[Attempt]]:
        """Write, check and replace until every sender in the recipe is there."""
        self._state.batches = 0
        attempts = self._load_attempts()
        ledger = Ledger(self.recipe.limits.dollars, self._state.spent)
        writer = Writer(self.recipe, self.prompts, self.make_client(ledger))
        work = units(slots)
        # Each start gets the full number of rounds, so a stopped run can be tried again.
        before = Counter(a.slot for a in attempts)
        while True:
            accepted = settle(work, attempts)
            tried: dict[str, int] = defaultdict(int)
            for a in attempts:
                tried[a.slot] += 1
            missing = [(u, tried[u[0].id]) for u in work if u[0].id not in accepted]
            if not missing:
                break
            self.log(
                f"{len(accepted)} of {len(slots)} senders ready, "
                f"{sum(len(u) for u, _ in missing)} to write, ${ledger.spent:.2f} spent"
            )
            if any(n - before[u[0].id] > self.recipe.limits.rounds for u, n in missing):
                short = check.shortages(slots, accepted)
                names = ", ".join(f"{k} ({n})" for k, n in short.items())
                raise self._stop(f"replacements kept failing; still short: {names}")
            size = self.recipe.limits.batch
            for i in range(0, len(missing), size):
                attempts += self._batch(writer, ledger, missing[i : i + size])
        short = check.shortages(slots, accepted)
        if short:
            raise self._stop(f"the dataset does not match the recipe: {', '.join(short)}")
        return accepted, attempts

    # Runs

    def generate(self, mode: str, again: str | None = None) -> Result:
        """A trial or a full run."""
        self._begin(mode, resume=True, again=again)
        slots = build(self.recipe, mode)
        accepted, attempts = self._write(slots)
        records = [accepted[s.id] for s in slots]
        version = self._state.run.removeprefix(f"{mode}-")
        files = dataset_files(records, version, self.recipe.hash, self.recipe.models)
        self.runs.write(self._path("dataset.tar.gz"), archive(files))
        page = report.review_page(self.recipe, records)
        self.runs.write(self._path("review.html"), page.encode())
        lost = check.lost(attempts, {s.id: s for s in slots})
        return self._finish(files, lost)

    def retrain(self, dataset: str) -> Result:
        """Train again on an earlier run's dataset. Claude is never asked."""
        raw = self.runs.read(f"runs/{dataset}/dataset.tar.gz")
        if raw is None:
            raise Stopped(f"there is no dataset for run {dataset}")
        self._begin("retrain", resume=False)
        return self._finish(unpack(raw), {})

    def _finish(self, files: Mapping[str, bytes], lost: Mapping[str, Any]) -> Result:
        records, manifest = parse_files(files)
        state = self._state
        self.log(f"training on {len(records)} senders")
        raw_list = self.tests.read(TEST_LIST) if self.tests and state.mode != "trial" else None
        tests = testlist.parse(raw_list) if raw_list else None
        version = state.run.removeprefix(f"{state.mode}-")
        fitted = fit(records, version, self.recipe.stages, tests["tuning"] if tests else ())
        real = report.real_results(fitted.bundle, tests) if tests else None
        final = real["final"]["all emails"] if real and real["final"] else None
        ruling = report.verdict(real["tuning"]["all emails"] if real else None, final)
        facts = {
            "run": state.run,
            "mode": state.mode,
            "version": version,
            "dataset": manifest["version"],
            "fingerprint": manifest["fingerprint"],
            "recipe": manifest["recipe"],
            "models": manifest["models"],
            "code": self.code,
            "senders": len(records),
            "emails": sum(len(r.emails) for r in records),
            "cost": state.spent,
            "times": self._count_score(final is not None, version),
        }
        record = report.release_record(facts, fitted, real, ruling)
        found = check.giveaways(records)
        model = json.dumps(fitted.data, ensure_ascii=False, separators=(",", ":")).encode()
        self.runs.write(self._path("model.json"), model)
        self.runs.write(self._path("release.json"), _json(record))
        full = {
            **record,
            "cost": state.spent,
            "blind_check": lost,
            "giveaways": [vars(g) for g in found],
            "tuning_mistakes": real["tuning_mistakes"] if real else [],
        }
        self.runs.write(self._path("report.json"), _json(full))
        text = report.markdown(facts, fitted, real, ruling, lost, found)
        self.runs.write(self._path("report.md"), text.encode())
        if ruling.cleared and self.models is not None:
            self.models.create(f"{version}.json", model)
        state.status, state.reason = "finished", None
        self._save_state()
        self.log(f"finished run {state.run}, ${state.spent:.2f} spent. {ruling.why}")
        return Result(state.run, ruling.cleared, ruling.why, state.spent)

    def _count_score(self, scored: bool, version: str) -> int:
        """How many runs have scored the final set, this one included."""
        if self.tests is None:
            return 0
        raw = self.tests.read(SCORE_LOG)
        if scored:
            raw = testlist.add_score(raw, self._state.run, version, self.now().isoformat())
            self.tests.write(SCORE_LOG, raw)
        return testlist.times(raw) if raw else 0


def settle(work: Sequence[tuple[Slot, ...]], attempts: Sequence[Attempt]) -> dict[str, Record]:
    """The accepted senders, worked out round by round so that earlier ones are never displaced."""
    tries: dict[str, list[Attempt]] = defaultdict(list)
    for a in attempts:
        tries[a.slot].append(a)
    accepted: dict[str, Record] = {}
    for n in range(max((len(t) for t in tries.values()), default=0)):
        new: dict[str, tuple[Slot, ...]] = {}
        fresh: list[Record] = []
        for unit in work:
            if unit[0].id in accepted or len(tries[unit[0].id]) <= n:
                continue
            found = [tries[s.id][n].record for s in unit if tries[s.id][n].status == "ok"]
            good = [r for r in found if r is not None and check.problem(r) is None]
            if len(good) == len(unit):
                fresh += good
                new |= {r.id: unit for r in good}
        dropped = {
            s.id for id in check.clashes([*accepted.values(), *fresh]) for s in new.get(id, ())
        }
        accepted |= {r.id: r for r in fresh if r.id not in dropped}
    return accepted
