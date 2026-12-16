"""Shared fixtures for spec 089: the app stores a newly approved sender's mail itself, with a
TypeScript copy of these rules (apps/client/src/gmail/approvalFetch/). These fixtures hold this
worker's own answers; the app's tests read the same files, so the two can never drift. Rewrite them
with `uv run python -c "import tests.test_shared_fixtures as t; t.write_all()"` from this folder
(then run prettier on them) whenever the rules change.
"""

from __future__ import annotations

import base64
import json
from pathlib import Path
from typing import Any

from news_reader_gmail_newsletters.build import body_html
from news_reader_gmail_newsletters.detect import detect
from news_reader_gmail_newsletters.featured import Picture, candidates, choose
from news_reader_gmail_newsletters.message import MessageParseError, parse_message
from news_reader_gmail_newsletters.preview import choose_preview

FIXTURES = Path(__file__).parent / "fixtures"
PARSE = FIXTURES / "parse-cases.json"
PREVIEW = FIXTURES / "preview-cases.json"
FEATURED = FIXTURES / "featured-cases.json"


def b64(text: str | bytes, charset: str = "utf-8") -> str:
    data = text.encode(charset) if isinstance(text, str) else text
    return base64.urlsafe_b64encode(data).decode().rstrip("=")


def part(mime: str, data: str | bytes | None = None, **extra: Any) -> dict[str, Any]:
    headers = extra.pop("headers", [])
    charset = extra.pop("charset", "utf-8")
    body: dict[str, Any] = {"size": len(data) if data is not None else extra.pop("size", 0)}
    if data is not None:
        body["data"] = b64(data, charset)
    if "attachmentId" in extra:
        body["attachmentId"] = extra.pop("attachmentId")
    return {"mimeType": mime, "headers": headers, "body": body, **extra}


def message(
    mid: str, headers: list[tuple[str, str]], parts: list[dict[str, Any]], snippet: str = ""
) -> dict[str, Any]:
    return {
        "id": mid,
        "internalDate": "1765800000000",
        "snippet": snippet,
        "payload": {
            "mimeType": "multipart/mixed",
            "headers": [{"name": n, "value": v} for n, v in headers],
            "body": {"size": 0},
            "parts": parts,
        },
    }


PNG = bytes.fromhex("89504e470d0a1a0a0000000d49484452000002580000012c0806000000")
LONG_HTML = "<p>" + "Long letter text. " * 20 + "</p>"


def parse_inputs() -> list[tuple[str, dict[str, Any]]]:
    news = [
        ("From", "Casey Newton <casey@platformer.news>"),
        ("Subject", "=?UTF-8?B?Q2Fmw6kgbm90ZXM=?="),
    ]
    return [
        (
            "html and text with a list id",
            message(
                "a1",
                [*news, ("List-Id", "<p.platformer.news>"), ("Message-ID", "<x@y>")],
                [
                    part(
                        "text/plain",
                        "Hello there.\n\nSecond paragraph of the letter, long enough to count.",
                    ),
                    part(
                        "text/html",
                        "<html><body><p>Hello &amp; welcome to this week's letter from Platformer, friends.</p></body></html>",
                    ),
                ],
                snippet="Hello &amp; welcome",
            ),
        ),
        (
            "text only with a body marker",
            message(
                "a2",
                [("From", "news@shop.example"), ("Subject", "Deals")],
                [
                    part(
                        "text/plain",
                        "View in browser\r\n\r\nOur deals this week are big ones for everyone here.\r\nSecond line.",
                    ),
                ],
            ),
        ),
        (
            "pictures in the email and an html attachment",
            message(
                "a3",
                [*news, ("List-Id", "x")],
                [
                    part("text/html", '<p>Look <img src="cid:hero@mail"></p>'),
                    part(
                        "image/png", PNG, headers=[{"name": "Content-ID", "value": "<hero@mail>"}]
                    ),
                    part("image/jpeg", None, attachmentId="ATT1", size=48213, filename="photo.jpg"),
                    part("text/html", "<p>attached page</p>", filename="page.html"),
                    part("image/gif", None, size=0),
                ],
            ),
        ),
        (
            "latin-1 text",
            message(
                "a4",
                [
                    ("From", '"Le Monde" <lettre@lemonde.example>'),
                    ("Subject", "Newsletter du jour"),
                ],
                [
                    part(
                        "text/plain",
                        "Café crème et résumé de la journée d'hier soir.",
                        charset="latin-1",
                        headers=[
                            {"name": "Content-Type", "value": 'text/plain; charset="ISO-8859-1"'}
                        ],
                    ),
                ],
            ),
        ),
        (
            "unknown charset falls back",
            message(
                "a5",
                [("From", "pat@friend.example"), ("Subject", "Dinner")],
                [
                    part(
                        "text/plain",
                        "See you at eight.",
                        headers=[
                            {"name": "Content-Type", "value": "text/plain; charset=x-nonsense"}
                        ],
                    ),
                ],
            ),
        ),
        (
            "a personal email is not a candidate",
            message(
                "a6",
                [("From", "Pat <pat@friend.example>"), ("Subject", "Dinner")],
                [
                    part(
                        "text/html",
                        "<style>.x{content:'view online'}</style><script>var a='newsletter'</script><p>See you at eight.</p>",
                    ),
                ],
            ),
        ),
        (
            "attachment text is not the body",
            message(
                "a7",
                [("From", "pat@friend.example"), ("Subject", "Notes")],
                [
                    part(
                        "text/plain",
                        "attached notes",
                        headers=[
                            {
                                "name": "Content-Disposition",
                                "value": "attachment; filename=notes.txt",
                            }
                        ],
                    ),
                    part("text/plain", "The real body."),
                ],
            ),
        ),
        (
            "a long body over a small limit",
            message(
                "a8",
                [("From", "letters@news.example"), ("Subject", "")],
                [part("text/html", LONG_HTML)],
            ),
        ),
        (
            "no sender address",
            message("a9", [("From", "undisclosed"), ("Subject", "x")], [part("text/plain", "x")]),
        ),
    ]


def _attachment(a: Any) -> dict[str, Any]:
    return {
        "attachment_id": a.attachment_id,
        "data": base64.b64encode(a.data).decode() if a.data is not None else None,
        "content_type": a.content_type,
        "content_id": a.content_id,
        "size": a.size,
    }


def parse_cases() -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for name, raw in parse_inputs():
        try:
            m = parse_message(raw)
        except MessageParseError:
            out.append({"name": name, "message": raw, "expect": {"unreadable": True}})
            continue
        found = detect(m)
        out.append(
            {
                "name": name,
                "message": raw,
                "expect": {
                    "gmail_id": m.gmail_id,
                    "received_at": m.received_at.isoformat().replace("+00:00", "Z"),
                    "from_address": m.from_address,
                    "from_name": m.from_name,
                    "subject": m.subject,
                    "snippet": m.snippet,
                    "text": m.text,
                    "html": m.html,
                    "attachments": [_attachment(a) for a in m.attachments],
                    "is_candidate": found.is_candidate,
                    "detected_as": found.detected_as if found.is_candidate else None,
                    "rule": found.rule,
                    "body_html": body_html(m, 2 * 1024 * 1024),
                    "body_html_small": body_html(m, 200),
                    "preview": choose_preview(m.html, m.text, m.subject, m.snippet),
                },
            }
        )
    return out


def preview_inputs() -> list[dict[str, str]]:
    real = json.loads((FIXTURES / "previews" / "cases.json").read_text("utf-8"))
    made = [
        {
            "html": "",
            "text": "Short.\n\nThis plain paragraph has well over eight words in it, so it counts.",
            "subject": "Plain",
            "snippet": "",
        },
        {
            "html": "",
            "text": "https://example.com/a link only\n\nToo short",
            "subject": "Links",
            "snippet": "Gmail says this much &amp; more",
        },
        {
            "html": "<p>" + ("A sentence that keeps going on. " * 10) + "</p>",
            "text": "",
            "subject": "Long",
            "snippet": "",
        },
        {"html": "<p>" + ("word " * 60) + "</p>", "text": "", "subject": "Words", "snippet": ""},
        {
            "html": "<p>" + ("x" * 260) + "</p>",
            "text": "",
            "subject": "One word",
            "snippet": "x" * 250,
        },
        {
            "html": '<div style="display:none">Same as subject here</div>',
            "text": "",
            "subject": "Same as subject here",
            "snippet": "Same as subject here",
        },
        {
            "html": '<span class="preheader">A hidden preview line for the inbox ͏ ͏ ͏</span><p>Body</p>',
            "text": "",
            "subject": "Pre",
            "snippet": "",
        },
        {
            "html": "<p>By Jane Doe, with more words to make it long enough</p><p>Today the council voted on the new budget after a long and heated night.</p>",
            "text": "",
            "subject": "Council",
            "snippet": "",
        },
        {
            "html": '<p><a href="x">Mostly a link with lots of words in it here</a> ok</p><p>Fallback paragraph that is long enough to be chosen as the preview.</p>',
            "text": "",
            "subject": "Links",
            "snippet": "",
        },
        {
            "html": "<p>Council news: the council voted today</p>",
            "text": "",
            "subject": "Council news",
            "snippet": "tiny",
        },
        {
            "html": "<table><tr><td><p>Inner paragraph with enough words to be the real first paragraph.</p></td></tr></table>",
            "text": "",
            "subject": "Nested",
            "snippet": "",
        },
        {
            "html": "<p>Visit www.example.com for the whole story about the thing we wrote.</p>",
            "text": "",
            "subject": "Url",
            "snippet": "Nothing | Monday, December 14, 2026",
        },
        {
            "html": "<p>😀 Emoji lead the way in this paragraph of more than eight words 🎉 "
            + ("and more " * 30)
            + "</p>",
            "text": "",
            "subject": "Emoji",
            "snippet": "",
        },
        {"html": "", "text": "", "subject": "Empty", "snippet": ""},
    ]
    return [{k: c.get(k, "") for k in ("html", "text", "subject", "snippet")} for c in real] + made


def preview_cases() -> list[dict[str, Any]]:
    return [
        {**c, "expected": choose_preview(c["html"] or None, c["text"], c["subject"], c["snippet"])}
        for c in preview_inputs()
    ]


def featured_cases() -> list[dict[str, Any]]:
    letters = json.loads((FIXTURES / "featured" / "letters.json").read_text())
    made = [
        {
            "name": "cid and protocol-relative",
            "html": '<img src="cid:<hero@m>"><img src="//cdn.x.test/a.jpg"><img src="data:image/png;base64,AA"><img src=" "><img src="cid:"><img src="https://cdn.x.test/a.jpg">',
            "pictures": [
                {"src": "cid:hero@m", "real": [800, 400]},
                {"src": "https://cdn.x.test/a.jpg", "real": [800, 400]},
            ],
        },
        {
            "name": "declared sizes",
            "html": '<img src="https://c.test/1" width="2"><img src="https://c.test/2" height="40px"><img src="https://c.test/3" width=" 99 "><img src="https://c.test/4" width="abc" height="300px">',
            "pictures": [{"src": "https://c.test/4", "real": [900, 300]}],
        },
        {
            "name": "ties make a collage of three",
            "html": "".join(f'<img src="https://c.test/{i}">' for i in range(5)),
            "pictures": [{"src": f"https://c.test/{i}", "real": [600, 400]} for i in range(5)],
        },
        {
            "name": "too wide and too tall",
            "html": '<img src="https://c.test/w"><img src="https://c.test/t"><img src="https://c.test/s">',
            "pictures": [
                {"src": "https://c.test/w", "real": [1000, 300]},
                {"src": "https://c.test/t", "real": [300, 700]},
                {"src": "https://c.test/s", "real": [299, 200]},
            ],
        },
        {
            "name": "more than twelve remote",
            "html": "".join(f'<img src="https://c.test/r{i}">' for i in range(15)),
            "pictures": [],
        },
        {"name": "empty", "html": "   ", "pictures": []},
    ]
    out = []
    for letter in [*letters, *made]:
        sizes = {p["src"]: tuple(p["real"]) for p in letter["pictures"]}
        found = candidates(letter["html"])
        keys = [c.url or f"cid:{c.content_id}" for c in found]
        measured = [
            Picture(c.url, c.content_id, *sizes[k])
            for c, k in zip(found, keys, strict=True)
            if k in sizes
        ]
        picked = [p.url or f"cid:{p.image_id}" for p in choose(measured)]
        out.append(
            {
                "name": letter["name"],
                "html": letter["html"],
                "sizes": {k: list(v) for k, v in sizes.items()},
                "candidates": keys,
                "chosen": picked,
            }
        )
    return out


def write_all() -> None:  # pragma: no cover - run by hand when the rules change
    PARSE.write_text(json.dumps(parse_cases(), indent=2, ensure_ascii=False) + "\n", "utf-8")
    PREVIEW.write_text(json.dumps(preview_cases(), indent=2, ensure_ascii=False) + "\n", "utf-8")
    FEATURED.write_text(json.dumps(featured_cases(), indent=2, ensure_ascii=False) + "\n", "utf-8")


def test_parse_fixture_matches_this_worker() -> None:
    assert json.loads(PARSE.read_text("utf-8")) == parse_cases()


def test_preview_fixture_matches_this_worker() -> None:
    assert json.loads(PREVIEW.read_text("utf-8")) == preview_cases()


def test_featured_fixture_matches_this_worker() -> None:
    assert json.loads(FEATURED.read_text("utf-8")) == featured_cases()
