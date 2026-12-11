"""Candidates from a letter's HTML and the featured picture rule (spec 044, research R1, R5)."""

from __future__ import annotations

import json
from pathlib import Path

from news_reader_gmail_newsletters.featured import (
    MAX_PICTURES,
    Candidate,
    Picture,
    candidates,
    choose,
    qualifies,
)

FIXTURES = Path(__file__).parent / "fixtures" / "featured" / "letters.json"


def remote(url: str, w: int, h: int) -> Picture:
    return Picture(url, None, w, h)


# candidates --------------------------------------------------------------------------------------


def test_candidates_in_reading_order_with_kinds() -> None:
    html = """
      <img src="https://cdn.l.test/mast.png" width="600" height="90">
      <p>Hi</p>
      <img src="cid:hero@mail">
      <img src="//cdn.l.test/photo.jpg">
      <img src="http://cdn.l.test/plain.jpg" width="600">
    """
    assert candidates(html) == [
        Candidate("https://cdn.l.test/mast.png", None),
        Candidate(None, "hero@mail"),
        Candidate("https://cdn.l.test/photo.jpg", None),
        Candidate("http://cdn.l.test/plain.jpg", None),
    ]


def test_candidates_skip_pixels_data_hopeless_and_repeats() -> None:
    html = """
      <img src="https://t.l.test/open.gif" width="1" height="1">
      <img src="https://t.l.test/wide-pixel.gif" width="600" height="1">
      <img src="data:image/png;base64,AAAA">
      <img src="https://cdn.l.test/icon.png" width="32" height="32">
      <img src="https://cdn.l.test/thin.png" width="600" height="20">
      <img src="https://cdn.l.test/narrow.png" width="60" height="400">
      <img src="https://cdn.l.test/photo.jpg" width="auto">
      <img src="https://cdn.l.test/photo.jpg">
      <img src="cid:a"><img src="CID:a">
      <img src="cid:">
      <img src="/relative.png">
      <img>
    """
    assert candidates(html) == [
        Candidate("https://cdn.l.test/photo.jpg", None),
        Candidate(None, "a"),
    ]


def test_candidates_cap_remote_pictures() -> None:
    html = (
        "".join(f'<img src="https://cdn.l.test/{n}.jpg">' for n in range(20)) + '<img src="cid:x">'
    )
    found = candidates(html, max_remote=12)
    assert len([c for c in found if c.url]) == 12
    assert Candidate(None, "x") in found


def test_candidates_of_broken_or_empty_html() -> None:
    assert candidates("") == []
    assert candidates("<p>no pictures</p>") == []


# the rule ----------------------------------------------------------------------------------------


def test_qualifies_on_size_and_shape() -> None:
    assert qualifies(300, 150)
    assert qualifies(900, 300)  # exactly 3:1
    assert qualifies(300, 600)  # exactly 1:2
    assert not qualifies(299, 800)
    assert not qualifies(800, 149)
    assert not qualifies(600, 90)  # masthead banner, wider than 3:1
    assert not qualifies(300, 601)  # skyscraper, taller than 1:2


def test_largest_area_wins() -> None:
    chosen = choose(
        [
            remote("https://l.test/mast.png", 600, 90),
            remote("https://l.test/hero.jpg", 1200, 800),
            remote("https://l.test/small.jpg", 640, 427),
            remote("https://l.test/avatar.jpg", 200, 200),
            remote("https://l.test/pixel.gif", 1, 1),
        ]
    )
    assert chosen == [remote("https://l.test/hero.jpg", 1200, 800)]


def test_exact_ties_make_a_collage_of_the_first_three() -> None:
    pics = [remote(f"https://l.test/{n}.jpg", 800, 600) for n in range(4)]
    assert choose(pics) == pics[:MAX_PICTURES]
    # a picture of the same area but another shape is not a tie
    odd = remote("https://l.test/odd.jpg", 600, 800)
    assert choose([pics[0], odd]) == [pics[0]]


def test_the_same_picture_counts_once() -> None:
    stored = Picture(None, "img-1", 800, 600)
    again = Picture(None, "img-1", 800, 600)
    hero = remote("https://l.test/a.jpg", 800, 600)
    assert choose([hero, hero, stored, again]) == [hero, stored]


def test_nothing_qualifies() -> None:
    assert choose([]) == []
    assert choose([remote("https://l.test/mast.png", 600, 90)]) == []


# SC-001: a set of synthetic newsletter-style letters ---------------------------------------------


def test_fixture_letters_pick_the_main_picture() -> None:
    """At least 20 letters built from common newsletter layouts (no real mail). The rule must pick
    the labelled main picture in at least 85% of them, and never a pixel, icon or banner."""
    letters = json.loads(FIXTURES.read_text())
    assert len(letters) >= 20
    matches = 0
    for letter in letters:
        sizes = {p["src"]: (p["real"][0], p["real"][1]) for p in letter["pictures"]}
        kinds = {p["src"]: p["kind"] for p in letter["pictures"]}
        found = candidates(letter["html"])
        measured = [
            Picture(c.url, c.content_id, *sizes[c.url or f"cid:{c.content_id}"])
            for c in found
            if (c.url or f"cid:{c.content_id}") in sizes
        ]
        picked = [p.url or f"cid:{p.image_id}" for p in choose(measured)]
        assert not {kinds[p] for p in picked} & {"pixel", "icon", "banner"}, letter["name"]
        matches += picked == letter["expected"]
    assert matches / len(letters) >= 0.85
