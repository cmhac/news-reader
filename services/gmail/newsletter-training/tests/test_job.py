from __future__ import annotations

import json
from collections.abc import Callable
from dataclasses import replace
from datetime import timedelta
from pathlib import Path
from typing import Any

import pytest
from news_reader_newsletter_training import check, grid, testlist
from news_reader_newsletter_training.claude import (
    ClaudeUnavailable,
    Client,
    Ledger,
    Raw,
    Request,
)
from news_reader_newsletter_training.fake import FakeClient
from news_reader_newsletter_training.job import Stopped, _utc_now, settle
from news_reader_newsletter_training.recipe import Recipe
from news_reader_newsletter_training.records import Record, unpack
from news_reader_newsletter_training.store import LocalStore
from news_reader_newsletter_training.testlist import Labelled
from news_reader_newsletter_training.write import Attempt, units

from .conftest import NOW, make_job


class Counting(FakeClient):
    """The stand-in, counting requests and failing when ``fail`` says so."""

    def __init__(
        self, recipe: Recipe, ledger: Ledger, fail: Callable[[int, Request], None] | None = None
    ) -> None:
        super().__init__(recipe, ledger)
        self.sent = 0
        self.fail = fail

    def _send(self, request: Request) -> Raw:
        self.sent += 1
        if self.fail:
            self.fail(self.sent, request)
        return super()._send(request)


def _state(root: Path) -> dict[str, Any]:
    run = json.loads((root / "current.json").read_text())["run"]
    data: dict[str, Any] = json.loads((root / "runs" / run / "state.json").read_text())
    return data


def test_a_trial_matches_the_recipe(recipe: Recipe, trial: Path, records: list[Record]) -> None:
    slots = grid.build(recipe, "trial")
    assert check.shortages(slots, {r.id: r for r in records}) == {}
    assert check.clashes(records) == {}
    state = _state(trial)
    assert state["status"] == "finished" and state["reserved"] == 0 < state["spent"]
    folder = trial / "runs" / state["run"]
    assert {p.name for p in folder.iterdir()} == {
        "batches", "dataset.tar.gz", "model.json", "release.json", "report.json", "report.md",
        "review.html", "state.json",
    }  # fmt: skip
    full = json.loads((folder / "report.json").read_text())
    assert full["cleared"] is False and full["cost"] == state["spent"] and full["blind_check"]


def test_a_finished_run_is_never_touched_again(recipe: Recipe, tmp_path: Path) -> None:
    first = make_job(recipe, tmp_path).generate("trial")
    before = {p: p.read_bytes() for p in (tmp_path / "runs").rglob("*") if p.is_file()}
    with pytest.raises(Stopped, match="already exists"):
        make_job(recipe, tmp_path).generate("trial", again=first.run)
    hour = make_job(recipe, tmp_path, now=lambda: NOW + timedelta(hours=1))
    later = hour.generate("trial", again=first.run)
    assert later.run != first.run
    assert all(p.read_bytes() == data for p, data in before.items())


def test_a_start_nobody_meant_never_pays_for_the_same_dataset(
    recipe: Recipe, tmp_path: Path
) -> None:
    first = make_job(recipe, tmp_path).generate("trial")
    before = {p for p in (tmp_path / "runs").rglob("*")}
    for hours, again in ((1, None), (2, "trial-of-another-day")):
        late = make_job(recipe, tmp_path, now=lambda h=hours: NOW + timedelta(hours=h))
        with pytest.raises(Stopped, match=f"{first.run} already made this trial dataset"):
            late.generate("trial", again=again)
    assert {p for p in (tmp_path / "runs").rglob("*")} == before


def _stop_then_go(
    recipe: Recipe, root: Path, fail: Callable[[int, Request], None]
) -> list[Counting]:
    clients: list[Counting] = []

    def make(ledger: Ledger) -> Client:
        clients.append(Counting(recipe, ledger, None if clients else fail))
        return clients[-1]

    job = make_job(recipe, root)
    job.make_client = make
    with pytest.raises(Stopped, match="Claude answered 529"):
        job.generate("trial")
    state = _state(root)
    assert state["status"] == "stopped" and state["reason"] == "Claude answered 529"
    job.generate("trial")
    return clients


def test_a_stopped_run_continues_without_paying_twice(recipe: Recipe, tmp_path: Path) -> None:
    def fail(sent: int, request: Request) -> None:
        if sent > 150:
            raise ClaudeUnavailable("Claude answered 529")

    clients = _stop_then_go(recipe, tmp_path / "a", fail)
    whole: list[Counting] = []

    def make(ledger: Ledger) -> Client:
        whole.append(Counting(recipe, ledger))
        return whole[-1]

    job = make_job(recipe, tmp_path / "b")
    job.make_client = make
    job.generate("trial")
    # Only the senders being written at the moment of the stop are written again.
    assert clients[1].sent < whole[0].sent - 100
    a, b = _state(tmp_path / "a"), _state(tmp_path / "b")
    assert a["run"] == b["run"] and a["status"] == "finished"
    data = [read_archive(tmp_path / x / "runs" / a["run"] / "dataset.tar.gz") for x in ("a", "b")]
    assert len(data[0]) == len(data[1])


def read_archive(path: Path) -> dict[str, bytes]:
    return unpack(path.read_bytes())


def test_a_stop_before_anything_is_written_saves_no_batch(recipe: Recipe, tmp_path: Path) -> None:
    def fail(sent: int, request: Request) -> None:
        raise ClaudeUnavailable("Claude answered 529")

    _stop_then_go(recipe, tmp_path, fail)


def test_a_killed_batch_counts_as_spent(recipe: Recipe, tmp_path: Path) -> None:
    lines: list[str] = []
    job = make_job(recipe, tmp_path, log=lines.append)

    def die(ledger: Ledger) -> Client:
        def fail(sent: int, request: Request) -> None:
            raise KeyboardInterrupt

        return Counting(recipe, ledger, fail)

    job.make_client = die
    with pytest.raises(KeyboardInterrupt):
        job.generate("trial")
    state = _state(tmp_path)
    assert state["status"] == "running" and state["reserved"] > 0
    make_job(recipe, tmp_path, log=lines.append).generate("trial")
    assert _state(tmp_path)["spent"] > state["reserved"]
    assert any(line.startswith("continuing run") for line in lines)


def test_the_spending_limit_holds_across_restarts(recipe: Recipe, tmp_path: Path) -> None:
    tight = replace(recipe, limits=replace(recipe.limits, dollars=0.12))
    for _ in range(2):
        with pytest.raises(Stopped, match=r"could pass the \$0.12 limit"):
            make_job(tight, tmp_path).generate("trial")
        assert _state(tmp_path)["spent"] <= 0.12
    make_job(recipe, tmp_path).generate("trial")
    assert _state(tmp_path)["status"] == "finished"


def test_a_second_start_takes_over_and_the_first_stops(recipe: Recipe, tmp_path: Path) -> None:
    first = make_job(recipe, tmp_path)
    second = make_job(recipe, tmp_path)

    def make(ledger: Ledger) -> Client:
        def start_again(sent: int, request: Request) -> None:
            if sent == 1:
                second._begin("trial", resume=True)

        return Counting(recipe, ledger, start_again)

    first.make_client = make
    with pytest.raises(Stopped, match="another start is now working on run trial-"):
        first.generate("trial")
    state = _state(tmp_path)
    assert state["status"] == "running" and state["owner"] == second._state.owner
    assert not list(tmp_path.rglob("batches/*"))


def test_another_recipe_or_mode_starts_a_new_run(recipe: Recipe, tmp_path: Path) -> None:
    tight = replace(recipe, limits=replace(recipe.limits, dollars=0.0))
    with pytest.raises(Stopped):
        make_job(tight, tmp_path).generate("trial")
    other = replace(tight, hash="other")
    with pytest.raises(Stopped):
        make_job(other, tmp_path, now=lambda: NOW + timedelta(minutes=1)).generate("trial")
    assert len(list((tmp_path / "runs").iterdir())) == 2


def test_replacements_that_keep_failing_name_what_is_short(recipe: Recipe, tmp_path: Path) -> None:
    few = replace(recipe, limits=replace(recipe.limits, rounds=1))

    class Refuses(FakeClient):
        trouble = 0.0

        def _send(self, request: Request) -> Raw:
            if request.slots[0].edge == "short" and request.kind == "write":
                return Raw("", "refusal", 10, 5)
            return super()._send(request)

    job = make_job(few, tmp_path)
    job.make_client = lambda ledger: Refuses(few, ledger)
    with pytest.raises(Stopped, match=r"still short: .*edge train/short \(3\)"):
        job.generate("trial")
    # Starting again gives the same run its full number of rounds again.
    again = make_job(few, tmp_path)
    again.generate("trial")
    assert _state(tmp_path)["status"] == "finished"
    assert len(list((tmp_path / "runs").iterdir())) == 1


def test_a_dataset_that_misses_the_recipe_is_not_trained_on(
    recipe: Recipe, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(check, "shortages", lambda slots, records: {"rule 2 other": 1})
    with pytest.raises(Stopped, match="does not match the recipe: rule 2 other"):
        make_job(recipe, tmp_path).generate("trial")
    assert not list(tmp_path.rglob("model.json"))


def test_settle_drops_both_of_a_pair_and_keeps_earlier_senders(
    recipe: Recipe, records: list[Record]
) -> None:
    slots = grid.build(recipe, "trial")
    by_id = {r.id: r for r in records}
    pair = next(u for u in units(slots) if len(u) == 2)
    single = next(u for u in units(slots) if len(u) == 1)

    def ok(id: str, n: int, record: Record, status: str = "ok") -> Attempt:
        return Attempt(id, n, status, None, record, (True,), 0.0)

    a, b = (by_id[s.id] for s in pair)
    one = by_id[single[0].id]
    copy = replace(one, organization=a.organization)
    work = [single, pair]
    first = [ok(a.id, 0, a), ok(b.id, 0, b, "disagreed"), ok(one.id, 0, one)]
    assert set(settle(work, first)) == {one.id}
    second = [*first, ok(a.id, 1, a), ok(b.id, 1, b)]
    assert set(settle(work, second)) == {one.id, a.id, b.id}
    clash = [ok(one.id, 0, one), ok(a.id, 0, replace(a, organization=one.organization)), ok(b.id, 0, b)]  # fmt: skip
    assert set(settle(work, clash)) == {one.id}
    assert set(settle([pair, single], [ok(a.id, 0, a), ok(b.id, 0, b), ok(one.id, 0, copy)])) == {
        a.id, b.id,
    }  # fmt: skip
    assert settle(work, []) == {}


def _with_tests(records: list[Record], root: Path, repeat: int = 3) -> LocalStore:
    """A test list made from the synthetic senders themselves, so the model does well on it."""
    people = [
        Labelled(f"{i}.{r.address}", r.display_name, r.label == "newsletter", r.sender().emails)
        for i in range(repeat)
        for r in records
    ]
    store = LocalStore(root)
    store.write("test-list.json", testlist.dump(people, 0, "2026-12-23"))
    return store


def test_a_cleared_model_is_released_to_the_model_bucket(
    recipe: Recipe, trial: Path, records: list[Record], tmp_path: Path
) -> None:
    run = _state(trial)["run"]
    runs = LocalStore(tmp_path / "runs-store")
    archive = LocalStore(trial).read(f"runs/{run}/dataset.tar.gz")
    assert archive is not None
    runs.write(f"runs/{run}/dataset.tar.gz", archive)
    tests, models = _with_tests(records, tmp_path / "t"), LocalStore(tmp_path / "m")
    job = make_job(recipe, tmp_path / "runs-store", tests=tests, models=models, code="abc")
    # Easy to pass on purpose: this test is about what happens to a model that does.
    result = job.retrain(run)
    released = list((tmp_path / "m").glob("*.json"))
    public = json.loads(next((tmp_path / "runs-store").rglob("release.json")).read_text())
    assert result.cost == 0 and public["code"] == "abc" and public["fingerprint"]
    assert public["times_final_set_scored"] == 1
    assert result.cleared and [p.name for p in released] == ["2026-12-23.093000.json"]
    assert not (tmp_path / "runs-store" / "current.json").exists()
    with pytest.raises(Stopped, match="no dataset for run nothing"):
        job.retrain("nothing")


def test_a_trial_never_opens_the_real_list(
    recipe: Recipe, records: list[Record], tmp_path: Path
) -> None:
    tests = _with_tests(records, tmp_path / "t", 1)
    models = LocalStore(tmp_path / "m")
    result = make_job(recipe, tmp_path / "r", tests=tests, models=models).generate("trial")
    assert not result.cleared and "skipped" in result.why
    assert tests.read("score-log.json") is None and not (tmp_path / "m").exists()


def test_default_clock() -> None:
    assert _utc_now().tzinfo is not None
