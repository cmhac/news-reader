"""Command-line entry point: `uv run source-admin <command>`."""

from __future__ import annotations

import argparse
import datetime as dt
import json
import sys
from collections.abc import Callable, Sequence
from pathlib import Path
from typing import Any, TextIO

import httpx

from . import ops
from .catalogue import Catalogue, CatalogueError, ConfigError
from .fetch import make_client
from .ops import OpResult, OpsError
from .postgrest import PostgrestCatalogue
from .seed import (
    DEFAULT_INTERVAL,
    SEED_PATH,
    SeedError,
    apply_import,
    dump_seed,
    export_seed,
    load_seed,
    summarize,
    verify_seed,
)
from .validate import validate_feed

OK, FAILED, USAGE = 0, 1, 2


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(
        prog="source-admin", description="Manage the news source catalogue."
    )
    sub = p.add_subparsers(dest="command", required=True)

    v = sub.add_parser("validate", help="check a candidate feed URL (writes nothing)")
    v.add_argument("url")
    v.add_argument("--kind", choices=["rss", "atom", "sitemap"])
    v.add_argument("--json", action="store_true")

    a = sub.add_parser("add", help="add a source with its feeds")
    a.add_argument("--slug", required=True)
    a.add_argument("--name", required=True)
    a.add_argument("--homepage", required=True)
    a.add_argument("--domain", required=True)
    a.add_argument("--paywalled", action="store_true")
    a.add_argument("--feed", action="append", default=[], metavar="KIND=URL")
    a.add_argument("--skip-validate", action="store_true")
    a.add_argument("--interval", type=int, default=DEFAULT_INTERVAL, metavar="SECONDS")

    ls = sub.add_parser("list", help="list sources, or failing feeds")
    ls.add_argument("--failing", action="store_true")
    ls.add_argument("--inactive", action="store_true")
    ls.add_argument("--json", action="store_true")

    i = sub.add_parser("inspect", help="show a source and its feeds' health")
    i.add_argument("slug")
    i.add_argument("--json", action="store_true")

    e = sub.add_parser("edit", help="change a source's details (slug is immutable)")
    e.add_argument("slug")
    e.add_argument("--name")
    e.add_argument("--homepage")
    e.add_argument("--domain")
    e.add_argument("--paywalled", action=argparse.BooleanOptionalAction, default=None)

    for name in ("pause", "resume"):
        x = sub.add_parser(name, help=f"{name} a source or one feed")
        x.add_argument("slug")
        x.add_argument("--feed", metavar="URL")

    f = sub.add_parser("feed", help="add, replace or remove one feed")
    fsub = f.add_subparsers(dest="feed_command", required=True)
    fa = fsub.add_parser("add")
    fa.add_argument("slug")
    fa.add_argument("feed", metavar="KIND=URL")
    fa.add_argument("--skip-validate", action="store_true")
    fa.add_argument("--interval", type=int, default=DEFAULT_INTERVAL, metavar="SECONDS")
    fr = fsub.add_parser("replace")
    fr.add_argument("slug")
    fr.add_argument("old_url")
    fr.add_argument("feed", metavar="KIND=URL")
    fr.add_argument("--skip-validate", action="store_true")
    fr.add_argument("--interval", type=int, metavar="SECONDS")
    frm = fsub.add_parser("remove")
    frm.add_argument("slug")
    frm.add_argument("url")

    r = sub.add_parser("remove", help="delete a source, its feeds and its items")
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


def main(
    argv: Sequence[str] | None = None,
    *,
    catalogue: Catalogue | None = None,
    client_factory: Callable[[], httpx.Client] = make_client,
    today: Callable[[], dt.date] = dt.date.today,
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
        return OK

    def catalogue_or_env() -> Catalogue:
        return catalogue if catalogue is not None else PostgrestCatalogue.from_env()

    try:
        return _run(args, say, show, catalogue_or_env, client_factory, today)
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
    client_factory: Callable[[], httpx.Client],
    today: Callable[[], dt.date],
) -> int:
    cmd = args.command
    if cmd == "validate":
        report = validate_feed(client_factory(), args.url, args.kind)
        say(json.dumps(report.to_dict(), indent=2) if args.json else report.render())
        return OK if report.ok else FAILED
    if cmd == "seed":
        return _seed(args, say, get_catalogue, client_factory, today)
    cat = get_catalogue()
    if cmd == "add":
        feeds = [ops.parse_feed_arg(x) for x in args.feed]
        client = None if args.skip_validate else client_factory()
        return show(
            ops.add_source(
                cat,
                client,
                slug=args.slug,
                name=args.name,
                homepage=args.homepage,
                domain=args.domain,
                paywalled=args.paywalled,
                feeds=feeds,
                interval=args.interval,
            )
        )
    if cmd == "list":
        rows = ops.list_sources(cat, failing=args.failing, inactive=args.inactive)
        say(json.dumps(rows, indent=2) if args.json else _table(rows))
        return OK
    if cmd == "inspect":
        info = ops.inspect_source(cat, args.slug)
        if args.json:
            say(json.dumps(info, indent=2))
        else:
            feeds = info.pop("feeds")
            say("\n".join(f"{k}: {v}" for k, v in info.items()))
            say(_table(feeds))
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
        return show(ops.set_active(cat, args.slug, cmd == "resume", args.feed))
    if cmd == "feed":
        return _feed(args, show, cat, client_factory)
    return show(ops.remove_source(cat, args.slug, args.confirm_slug))


def _feed(
    args: argparse.Namespace,
    show: Callable[[OpResult], int],
    cat: Catalogue,
    client_factory: Callable[[], httpx.Client],
) -> int:
    sub = args.feed_command
    if sub == "remove":
        return show(ops.feed_remove(cat, args.slug, args.url))
    kind, url = ops.parse_feed_arg(args.feed)
    client = None if args.skip_validate else client_factory()
    if sub == "add":
        return show(ops.feed_add(cat, client, args.slug, kind, url, args.interval))
    return show(ops.feed_replace(cat, client, args.slug, args.old_url, kind, url, args.interval))


def _seed(
    args: argparse.Namespace,
    say: Callable[[str], None],
    get_catalogue: Callable[[], Catalogue],
    client_factory: Callable[[], httpx.Client],
    today: Callable[[], dt.date],
) -> int:
    sub = args.seed_command
    if sub == "import":
        seed = load_seed(args.file)
        if args.offline:
            feeds = sum(len(s.feeds) for s in seed.sources)
            say(f"{args.file} is valid: {len(seed.sources)} sources, {feeds} feeds")
            return OK
        say(summarize(apply_import(seed, get_catalogue(), dry_run=args.dry_run)))
        return OK
    if sub == "export":
        existing = load_seed(args.file) if args.file.exists() else None
        args.file.write_text(dump_seed(export_seed(get_catalogue(), existing)), encoding="utf-8")
        say(f"wrote {args.file}")
        return OK
    seed = load_seed(args.file)
    client = client_factory()
    updated, results = verify_seed(seed, lambda k, u: validate_feed(client, u, k), today())
    for r in results:
        mark = "changed" if r.before != r.after else "same   "
        say(f"{mark}  {r.slug}  {r.url}  {r.before} -> {r.after}  ({r.detail})")
    if args.write:
        args.file.write_text(dump_seed(updated), encoding="utf-8")
        say(f"wrote {args.file}")
    return OK
