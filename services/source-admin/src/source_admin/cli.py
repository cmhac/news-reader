"""Command-line entry point: `uv run source-admin <command>`."""

from __future__ import annotations

import argparse
import datetime as dt
import json
import sys
from collections.abc import Callable, Sequence
from pathlib import Path
from typing import Any, TextIO

from . import ops
from .catalogue import Catalogue, CatalogueError, ConfigError
from .directory import BlueskyDirectory, Directory
from .ops import OpResult, OpsError
from .postgrest import PostgrestCatalogue
from .seed import (
    SEED_PATH,
    SeedError,
    apply_import,
    dump_seed,
    export_seed,
    load_seed,
    summarize,
    verify_seed,
)

OK, FAILED, USAGE = 0, 1, 2


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(
        prog="source-admin",
        description="Manage the news sources and the Bluesky accounts the news feed reads.",
    )
    sub = p.add_subparsers(dest="command", required=True)

    acc = sub.add_parser("account", help="add, list, pause, resume, remove or check accounts")
    asub = acc.add_subparsers(dest="account_command", required=True)
    add = asub.add_parser("add", help="add an account, creating its source when it is new")
    add.add_argument("handle")
    add.add_argument("--source", required=True, metavar="SLUG")
    add.add_argument("--name")
    add.add_argument("--domain")
    add.add_argument("--homepage", metavar="URL")
    add.add_argument("--paywalled", action="store_true")
    add.add_argument("--yes", action="store_true", help="add an account that has no proof")
    al = asub.add_parser("list")
    al.add_argument("--source", metavar="SLUG")
    al.add_argument("--json", action="store_true")
    for name in ("pause", "resume", "remove"):
        asub.add_parser(name).add_argument("handle")
    chk = asub.add_parser("check", help="ask Bluesky where the handles point now")
    chk.add_argument("handle", nargs="?")
    chk.add_argument("--fix", action="store_true")

    ls = sub.add_parser("list", help="list sources")
    ls.add_argument("--inactive", action="store_true")
    ls.add_argument("--json", action="store_true")

    i = sub.add_parser("inspect", help="show a source and its accounts' health")
    i.add_argument("slug")
    i.add_argument("--json", action="store_true")

    e = sub.add_parser("edit", help="change a source's details (slug is immutable)")
    e.add_argument("slug")
    e.add_argument("--name")
    e.add_argument("--homepage")
    e.add_argument("--domain")
    e.add_argument("--paywalled", action=argparse.BooleanOptionalAction, default=None)

    for name in ("pause", "resume"):
        sub.add_parser(name, help=f"{name} a source").add_argument("slug")

    r = sub.add_parser("remove", help="delete a source, its accounts, items and posts")
    r.add_argument("slug")
    r.add_argument("--confirm-slug")

    s = sub.add_parser("seed", help="import, export or verify the seed file")
    ssub = s.add_subparsers(dest="seed_command", required=True)
    for name in ("import", "export", "verify"):
        x = ssub.add_parser(name)
        x.add_argument("--file", type=Path, default=SEED_PATH)
    ssub.choices["import"].add_argument("--dry-run", action="store_true")
    ssub.choices["import"].add_argument("--offline", action="store_true")
    ssub.choices["verify"].add_argument("--write", action="store_true")
    return p


def _table(rows: list[dict[str, Any]]) -> str:
    if not rows:
        return "(none)"
    cols = list(rows[0])
    cells = [[str(r[c]) if r[c] is not None else "-" for c in cols] for r in rows]
    widths = [max(len(c), *(len(row[i]) for row in cells)) for i, c in enumerate(cols)]

    def line(vals: list[str]) -> str:
        return "  ".join(v.ljust(w) for v, w in zip(vals, widths, strict=True)).rstrip()

    return "\n".join([line(cols), *(line(r) for r in cells)])


def _ask(question: str) -> bool:  # pragma: no cover - needs a terminal
    return input(f"{question} [y/N] ").strip().lower() in ("y", "yes")


def main(
    argv: Sequence[str] | None = None,
    *,
    catalogue: Catalogue | None = None,
    directory_factory: Callable[[], Directory] = BlueskyDirectory,
    today: Callable[[], dt.date] = dt.date.today,
    confirm: Callable[[str], bool] = _ask,
    out: TextIO | None = None,
    err: TextIO | None = None,
) -> int:
    out, err = out or sys.stdout, err or sys.stderr
    args = build_parser().parse_args(argv)

    def say(text: str) -> None:
        print(text, file=out)

    def show(result: OpResult) -> int:
        for m in result.messages:
            say(m)
        return FAILED if result.problems else OK

    def catalogue_or_env() -> Catalogue:
        return catalogue if catalogue is not None else PostgrestCatalogue.from_env()

    try:
        return _run(args, say, show, catalogue_or_env, directory_factory, today, confirm)
    except ConfigError as exc:
        print(f"configuration error: {exc}", file=err)
        return USAGE
    except (OpsError, SeedError, CatalogueError) as exc:
        problems = exc.problems if isinstance(exc, SeedError) else [str(exc)]
        for problem in problems:
            print(f"error: {problem}", file=err)
        return FAILED


def _run(
    args: argparse.Namespace,
    say: Callable[[str], None],
    show: Callable[[OpResult], int],
    get_catalogue: Callable[[], Catalogue],
    directory_factory: Callable[[], Directory],
    today: Callable[[], dt.date],
    confirm: Callable[[str], bool],
) -> int:
    cmd = args.command
    if cmd == "seed":
        return _seed(args, say, get_catalogue, directory_factory, today)
    cat = get_catalogue()
    if cmd == "account":
        return _account(args, say, show, cat, directory_factory, confirm)
    if cmd == "list":
        rows = ops.list_sources(cat, inactive=args.inactive)
        say(json.dumps(rows, indent=2) if args.json else _table(rows))
        return OK
    if cmd == "inspect":
        info = ops.inspect_source(cat, args.slug)
        if args.json:
            say(json.dumps(info, indent=2))
        else:
            accounts = info.pop("accounts")
            say("\n".join(f"{k}: {v}" for k, v in info.items()))
            say(_table(accounts))
        return OK
    if cmd == "edit":
        return show(
            ops.edit_source(
                cat,
                args.slug,
                name=args.name,
                homepage=args.homepage,
                domain=args.domain,
                paywalled=args.paywalled,
            )
        )
    if cmd in ("pause", "resume"):
        return show(ops.set_active(cat, args.slug, cmd == "resume"))
    return show(ops.remove_source(cat, args.slug, args.confirm_slug))


def _account(
    args: argparse.Namespace,
    say: Callable[[str], None],
    show: Callable[[OpResult], int],
    cat: Catalogue,
    directory_factory: Callable[[], Directory],
    confirm: Callable[[str], bool],
) -> int:
    sub = args.account_command
    if sub == "add":
        return show(
            ops.account_add(
                cat,
                directory_factory(),
                args.handle,
                args.source,
                name=args.name,
                domain=args.domain,
                homepage=args.homepage,
                paywalled=args.paywalled,
                confirm=(lambda _: True) if args.yes else confirm,
            )
        )
    if sub == "list":
        rows = ops.account_list(cat, args.source)
        say(json.dumps(rows, indent=2) if args.json else _table(rows))
        return OK
    if sub in ("pause", "resume"):
        return show(ops.account_set_active(cat, args.handle, sub == "resume"))
    if sub == "remove":
        return show(ops.account_remove(cat, args.handle))
    return show(ops.account_check(cat, directory_factory(), args.handle, fix=args.fix))


def _seed(
    args: argparse.Namespace,
    say: Callable[[str], None],
    get_catalogue: Callable[[], Catalogue],
    directory_factory: Callable[[], Directory],
    today: Callable[[], dt.date],
) -> int:
    sub = args.seed_command
    if sub == "import":
        seed = load_seed(args.file)
        if args.offline:
            accounts = sum(len(s.accounts) for s in seed.sources)
            say(f"{args.file} is valid: {len(seed.sources)} sources, {accounts} accounts")
            return OK
        say(summarize(apply_import(seed, get_catalogue(), dry_run=args.dry_run)))
        return OK
    if sub == "export":
        existing = load_seed(args.file) if args.file.exists() else None
        args.file.write_text(dump_seed(export_seed(get_catalogue(), existing)), encoding="utf-8")
        say(f"wrote {args.file}")
        return OK
    seed = load_seed(args.file)
    updated, results = verify_seed(seed, directory_factory(), today())
    for r in results:
        say(f"{'ok     ' if r.ok else 'problem'}  {r.slug}  {r.handle}  ({r.detail})")
    if args.write:
        args.file.write_text(dump_seed(updated), encoding="utf-8")
        say(f"wrote {args.file}")
    return OK if all(r.ok for r in results) else FAILED
