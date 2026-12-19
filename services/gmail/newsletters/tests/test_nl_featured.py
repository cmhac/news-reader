"""Candidates from a letter's HTML and the featured picture rule (spec 044, research R1, R5)."""

from __future__ import annotations

import json
from pathlib import Path

from news_reader_gmail_newsletters.featured import (
    BIG_HEIGHT,
    BIG_WIDTH,
    MAX_PICTURES,
    Candidate,
    Picture,
    big,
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


def test_largest_area_wins_when_nothing_is_big() -> None:
    """The fallback (spec 044 rule): no picture reaches 800 x 400."""
    chosen = choose(
        [
            remote("https://l.test/mast.png", 600, 90),
            remote("https://l.test/small.jpg", 500, 250),
            remote("https://l.test/hero.jpg", 600, 400),
            remote("https://l.test/avatar.jpg", 200, 200),
            remote("https://l.test/pixel.gif", 1, 1),
        ]
    )
    assert chosen == [remote("https://l.test/hero.jpg", 600, 400)]


def test_fallback_exact_ties_make_a_collage_of_the_first_three() -> None:
    pics = [remote(f"https://l.test/{n}.jpg", 640, 480) for n in range(4)]
    assert choose(pics) == pics[:MAX_PICTURES]
    # a picture of the same area but another shape is not a tie
    odd = remote("https://l.test/odd.jpg", 480, 640)
    assert choose([pics[0], odd]) == [pics[0]]


def test_the_same_picture_counts_once() -> None:
    stored = Picture(None, "img-1", 640, 480)
    again = Picture(None, "img-1", 640, 480)
    hero = remote("https://l.test/a.jpg", 640, 480)
    assert choose([hero, hero, stored, again]) == [hero, stored]
    big_one = remote("https://l.test/b.jpg", 900, 500)
    assert choose([big_one, big_one]) == [big_one]


def test_nothing_qualifies() -> None:
    assert choose([]) == []
    assert choose([remote("https://l.test/mast.png", 600, 90)]) == []


# the first big picture (spec 111) ---------------------------------------------------------------


def test_big_on_size_and_shape() -> None:
    assert (BIG_WIDTH, BIG_HEIGHT) == (800, 400)
    assert big(800, 400)
    assert big(1600, 800)  # exactly 2:1
    assert not big(1601, 800)
    assert not big(1200, 400)  # 3:1 masthead shape: only the fallback may take it
    assert big(800, 1600)  # exactly 1:2
    assert not big(799, 400)
    assert not big(800, 399)
    assert not big(800, 267)  # too short
    assert not big(900, 1801)  # taller than 1:2
    assert not big(2400, 700)
    assert qualifies(1200, 400)  # still fine for the fallback


def test_first_big_picture_wins_over_a_later_bigger_one() -> None:
    """The Buffett case: the lead is smaller than a later picture."""
    lead = remote("https://l.test/lead.jpg", 900, 500)
    chosen = choose(
        [
            remote("https://l.test/pixel.gif", 1, 1),
            remote("https://l.test/mast.png", 600, 90),
            lead,
            remote("https://l.test/bigger.jpg", 1800, 1200),
        ]
    )
    assert chosen == [lead]


def test_first_big_picture_is_one_picture_even_when_big_ones_tie() -> None:
    pics = [remote(f"https://l.test/{n}.jpg", 1000, 600) for n in range(3)]
    assert choose(pics) == [pics[0]]


def test_a_wide_masthead_is_not_the_first_big_picture() -> None:
    masthead = remote("https://l.test/mast.png", 1200, 400)
    photo = remote("https://l.test/photo.jpg", 1200, 630)
    assert choose([masthead, photo]) == [photo]
    assert choose([masthead]) == [masthead]  # the fallback may still take it, as in spec 044


def test_big_picture_beats_an_earlier_fallback_picture() -> None:
    small_first = remote("https://l.test/first.jpg", 640, 480)
    later_big = remote("https://l.test/big.jpg", 810, 410)
    assert choose([small_first, small_first, later_big]) == [later_big]


def test_a_collage_never_forms_around_a_big_picture() -> None:
    pics = [remote(f"https://l.test/{n}.jpg", 640, 480) for n in range(3)]
    big_one = remote("https://l.test/big.jpg", 900, 500)
    assert choose([*pics, big_one]) == [big_one]


def test_nothing_reaches_the_fallback_floor() -> None:
    assert (
        choose([remote("https://l.test/icon.png", 299, 200), remote("https://l.test/b", 400, 120)])
        == []
    )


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
