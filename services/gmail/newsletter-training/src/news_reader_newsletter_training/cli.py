"""``newsletter-training``: every step of the process (contracts/cli-and-job.md).

Exit codes: 0 finished; 1 stopped or failed; 2 wrong usage or missing settings.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from collections.abc import Callable, Mapping, Sequence
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import httpx

from . import grid, takeout, testlist
from .claude import AnthropicClient, Client, Ledger
from .fake import FakeClient
from .job import TEST_LIST, Job, Result, Stopped
from .recipe import Recipe, load_prompts, load_recipe
from .records import DatasetError, archive, parse_files, read_dataset, unpack, write_dataset
from .store import LocalStore, StoreError, SupabaseStore

__all__ = ["SettingsError", "hosted", "main", "summary"]

# The only project a run may save to (FR-022).
DEV_PROJECT = "https://qsbqhqliqrcvonscupyd.supabase.co"
MODES = ("trial", "full", "retrain")
FAILURES = (
    Stopped, DatasetError, StoreError, takeout.TakeoutError, testlist.TestListError,
)  # fmt: skip


class SettingsError(ValueError):
    pass


def _real_client(recipe: Recipe, key: str) -> Callable[[Ledger], Client]:
    import anthropic

    sdk = anthropic.Anthropic(api_key=key, max_retries=6)
    return lambda ledger: AnthropicClient(recipe, ledger, sdk)


def _no_client(ledger: Ledger) -> Client:
    raise SettingsError("retraining never asks Claude")  # pragma: no cover - never called


def summary(result: Result) -> str:
    return f"run {result.run}: ${result.cost:.2f}. {result.why}"


def _say(result: Result) -> int:
    print(summary(result))
    return 0


def _plan(args: argparse.Namespace) -> int:
    slots = grid.build(load_recipe(), args.mode)
    print(f"{len(slots)} senders, {sum(s.emails for s in slots)} emails")
    for name, counts in grid.summary(slots).items():
        print(f"\n{name}")
        for key, n in counts.items():
            print(f"  {n:5} {key}")
    return 0


def _local_job(root: Path, make: Callable[[Ledger], Client], tests: Path | None = None) -> Job:
    recipe = load_recipe()
    return Job(recipe, load_prompts(), LocalStore(root), make, LocalStore(tests) if tests else None)


def _run(args: argparse.Namespace) -> int:
    recipe = load_recipe()
    if args.fake:
        make: Callable[[Ledger], Client] = lambda ledger: FakeClient(recipe, ledger)
    else:
        make = _real_client(recipe, _need(os.environ, "ANTHROPIC_API_KEY")["ANTHROPIC_API_KEY"])
    result = _local_job(args.out, make).generate(args.mode, args.again)
    raw = (args.out / "runs" / result.run / "dataset.tar.gz").read_bytes()
    folder = args.out / "dataset"
    if not folder.exists():
        write_dataset(unpack(raw), folder)
    return _say(result)


def _train(args: argparse.Namespace) -> int:
    """Train on a dataset folder. Results go straight into ``--out``."""
    records, _ = read_dataset(args.data)
    files = {
        p.relative_to(args.data).as_posix(): p.read_bytes()
        for p in args.data.rglob("*")
        if p.is_file()
    }
    work = args.out / ".work"
    store = LocalStore(work)
    store.write("runs/local/dataset.tar.gz", archive(files))
    if args.test_list:
        store.write(f"tests/{TEST_LIST}", args.test_list.read_bytes())
    job = _local_job(work, _no_client, work / "tests" if args.test_list else None)
    # A fixed moment, so the same dataset always gives the same files.
    job.now = lambda: datetime(2000, 1, 1, tzinfo=UTC)
    try:
        result = job.retrain("local")
        for name in ("model.json", "report.md", "report.json", "release.json"):
            data = store.read(f"runs/{result.run}/{name}")
            assert data is not None
            (args.out / name).write_bytes(data)
    finally:
        _clear(work)
    print(f"trained on {sum(r.split == 'train' for r in records)} senders; see {args.out}")
    return _say(result)


def _clear(folder: Path) -> None:
    import shutil

    shutil.rmtree(folder)


def _check_data(args: argparse.Namespace) -> int:
    _, manifest = read_dataset(args.data)
    print(json.dumps(manifest, indent=1))
    return 0


def _unpack(args: argparse.Namespace) -> int:
    files = unpack(args.archive.read_bytes())
    _, manifest = parse_files(files)
    write_dataset(files, args.out)
    print(f"dataset {manifest['version']}, fingerprint {manifest['fingerprint']}")
    return 0


def _takeout(args: argparse.Namespace) -> int:
    takeout.refuse_repo(args.out)
    now = datetime.now(UTC)
    print("Reading the export. A large one takes several minutes.")
    scan = takeout.collect(
        takeout.read_exports(args.export), takeout.since_months(now, args.months)
    )
    print(takeout.describe(scan))
    if args.count_only:
        return 0
    answers = takeout.label(scan, args.out, input, print)
    counts = takeout.save(scan, answers, args.out, f"{now:%Y-%m-%d}")
    print(f"Saved {args.out}: {', '.join(f'{n} {k}' for k, n in counts.items())}")
    return 0


def _need(env: Mapping[str, str], *names: str) -> Mapping[str, str]:
    missing = [n for n in names if not env.get(n)]
    if missing:
        raise SettingsError(f"missing settings: {', '.join(missing)}")
    return env


def hosted(
    mode: str,
    run: str,
    env: Mapping[str, str],
    transport: httpx.BaseTransport | None = None,
) -> Result:
    """What the Render workflow runs. Everything is checked before anything is spent.

    ``run`` names an earlier run: the one whose dataset to train on for ``retrain``, or for
    ``trial`` and ``full`` the finished one to pay for again.
    """
    if mode not in MODES:
        raise SettingsError(f"the first input must be one of {', '.join(MODES)}")
    if mode == "retrain" and not run:
        raise SettingsError("retrain needs the name of the run whose dataset to train on")
    key_needed = [] if mode == "retrain" else ["ANTHROPIC_API_KEY"]
    _need(env, "SUPABASE_URL", "SUPABASE_SECRET_KEY", *key_needed)
    url = env["SUPABASE_URL"].rstrip("/")
    if url != DEV_PROJECT:
        raise SettingsError("SUPABASE_URL must be the dev project")
    import lightgbm  # noqa: F401 - a missing system library must show up before Claude is paid

    recipe = load_recipe()
    key = env["SUPABASE_SECRET_KEY"]
    headers = {"apikey": key, "Authorization": f"Bearer {key}"}
    with httpx.Client(headers=headers, timeout=60, transport=transport) as client:
        job = Job(
            recipe,
            load_prompts(),
            SupabaseStore(client, url, "classifier-datasets"),
            _no_client if mode == "retrain" else _real_client(recipe, env["ANTHROPIC_API_KEY"]),
            SupabaseStore(client, url, "classifier-test-data"),
            SupabaseStore(client, url, "classifier-models"),
            env.get("RENDER_GIT_COMMIT", "unknown"),
        )
        if mode == "retrain":
            return job.retrain(run)
        return job.generate(mode, run)


def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="newsletter-training")
    sub = parser.add_subparsers(required=True)

    def command(name: str, run: Callable[[argparse.Namespace], int], about: str) -> Any:
        p = sub.add_parser(name, help=about)
        p.set_defaults(run=run)
        return p

    p = command("plan", _plan, "print the counts the recipe produces")
    p.add_argument("--mode", choices=grid.MODES, default="full")
    p = command("run", _run, "make a dataset and a model in a local folder")
    p.add_argument("--out", type=Path, required=True)
    p.add_argument("--mode", choices=grid.MODES, default="trial")
    p.add_argument("--again", metavar="RUN", help="a finished run to pay for a second time")
    p.add_argument("--fake", action="store_true", help="use the free stand-in for Claude")
    p = command("train", _train, "train and test on a dataset folder; free")
    p.add_argument("--data", type=Path, required=True)
    p.add_argument("--out", type=Path, required=True)
    p.add_argument("--test-list", type=Path, help="your own labelled mail")
    p = command("check-data", _check_data, "check a dataset folder's markers and fingerprint")
    p.add_argument("data", type=Path)
    p = command("unpack", _unpack, "unpack a run's dataset.tar.gz")
    p.add_argument("archive", type=Path)
    p.add_argument("--out", type=Path, required=True)
    p = command("takeout", _takeout, "label a Google Takeout export; private and offline")
    p.add_argument("export", type=Path, nargs="+")
    p.add_argument("--out", type=Path, required=True)
    p.add_argument("--months", type=int, default=12)
    p.add_argument("--count-only", action="store_true")
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    args = _parser().parse_args(argv)
    try:
        code: int = args.run(args)
        return code
    except SettingsError as error:
        print(error, file=sys.stderr)
        return 2
    except FAILURES as error:
        print(f"stopped: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":  # pragma: no cover
    sys.exit(main())
