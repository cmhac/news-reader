from __future__ import annotations

import copy
import tomllib
from collections import Counter, defaultdict
from typing import Any

import pytest
from news_reader_newsletter_training import grid
from news_reader_newsletter_training.recipe import (
    PACKAGE,
    Recipe,
    RecipeError,
    load_prompts,
    parse_recipe,
)

DATA = tomllib.loads((PACKAGE / "recipe.toml").read_text())
TYPES = {
    "solo": 250, "publication": 250, "expert": 150, "institution": 100, "hobby": 100, "brand": 100,
    "roundup": 50, "store": 300, "product": 150, "account": 150, "fundraising": 150, "event": 100,
    "digest": 100, "discussion": 50,
}  # fmt: skip


def test_a_full_run_matches_the_spec_tables(recipe: Recipe) -> None:
    slots = grid.build(recipe, "full")
    train = [s for s in slots if s.split == "train"]
    test = [s for s in slots if s.split == "test"]
    assert (len(train), len(test)) == (2000, 200)
    assert len({s.id for s in slots}) == 2200
    for part, scale in ((train, 1), (test, 10)):
        assert Counter(s.label for s in part) == {
            "newsletter": 1000 // scale,
            "other": 1000 // scale,
        }
        assert Counter(s.type for s in part) == {k: v // scale for k, v in TYPES.items()}
        assert set(Counter((s.topic, s.label) for s in part).values()) == {50 // scale}
        assert Counter((s.label, s.difficulty) for s in part) == {
            (label, d): n // scale
            for label in ("newsletter", "other")
            for d, n in (("easy", 300), ("medium", 400), ("hard", 300))
        }
        edges = Counter(s.edge for s in part if s.edge)
        assert len(edges) == 12 and set(edges.values()) == {50 // scale}
    topics = defaultdict(set)
    for s in train:
        topics[s.edge].add(s.topic)
    assert all(len(t) == 20 for t in topics.values())


def test_email_counts_are_split_the_same_way_everywhere(recipe: Recipe) -> None:
    train = [s for s in grid.build(recipe, "full") if s.split == "train"]
    assert 5900 <= sum(s.emails for s in train) <= 6100
    groups = defaultdict(list)
    for s in train:
        groups[s.label, s.edge or s.difficulty].append(s.emails)
    for counts in groups.values():
        n = len(counts)
        shares = [
            sum(lo <= c <= hi for c in counts) for lo, hi in ((1, 1), (2, 3), (4, 6), (7, 10))
        ]
        assert shares == [n * 4 // 10, n * 3 // 10, n * 2 // 10, n // 10]


def test_pairs_share_a_topic_and_split_the_labels(recipe: Recipe) -> None:
    for mode, train_pairs, test_pairs in (("full", 50, 5), ("trial", 3, 0)):
        pairs = defaultdict(list)
        for s in grid.build(recipe, mode):
            if s.pair:
                pairs[s.pair].append(s)
        assert sum(p[0].split == "train" for p in pairs.values()) == train_pairs
        assert sum(p[0].split == "test" for p in pairs.values()) == test_pairs
        for a, b in pairs.values():
            assert a.topic == b.topic and {a.label, b.label} == {"newsletter", "other"}
            assert a.edge is None and b.edge is None and a.split == b.split


def test_every_stage_has_the_same_mix(recipe: Recipe) -> None:
    train = [s for s in grid.build(recipe, "full") if s.split == "train"]
    for blocks in recipe.stages:
        part = train[: blocks * 200]
        assert {s.block for s in part} == set(range(blocks))
        assert set(Counter(s.edge for s in part if s.edge).values()) == {blocks * 5}


def test_rules_cover_both_labels_alike(recipe: Recipe) -> None:
    rules = Counter((s.label, s.rule) for s in grid.build(recipe, "full") if s.split == "train")
    for rule, share in recipe.rules.items():
        assert rules["newsletter", rule] == rules["other", rule] == round(1000 * share)


def test_a_trial_is_a_small_balanced_block(recipe: Recipe) -> None:
    slots = grid.build(recipe, "trial")
    assert len(slots) == 120 and {s.split for s in slots} == {"train"}
    assert set(Counter((s.topic, s.label) for s in slots).values()) == {3}
    assert set(Counter(s.edge for s in slots if s.edge).values()) == {3}
    assert Counter(s.type for s in slots)["store"] == 18


def test_the_plan_never_changes(recipe: Recipe) -> None:
    assert grid.build(recipe, "full") == grid.build(recipe, "full")


def test_briefs(recipe: Recipe) -> None:
    slots = grid.build(recipe, "full")
    one = slots[0]
    assert grid.brief(recipe, one, 0) == grid.brief(recipe, one, 0) != grid.brief(recipe, one, 1)
    assert all(grid.brief(recipe, s, 0).local == "no-reply" for s in slots if s.edge == "no-reply")
    assert all(grid.brief(recipe, s, 0).words == (15, 60) for s in slots if s.edge == "short")
    a, b = [s for s in slots if s.pair == "train-0-pair-1"]
    x, y = grid.brief(recipe, a, 0), grid.brief(recipe, b, 0)
    assert (x.tone, x.format, x.place, x.start) == (y.tone, y.format, y.place, y.start)


def test_summary_counts(recipe: Recipe) -> None:
    s = grid.summary(grid.build(recipe, "full"))
    assert s["split"] == {"test": 200, "train": 2000}
    assert s["edge"]["train/short"] == 50 and s["pair"] == {"test": 10, "train": 100}


def _set(path: str, value: Any) -> dict[str, Any]:
    data = copy.deepcopy(DATA)
    target: Any = data
    *keys, last = path.split(".")
    for key in keys:
        target = target[int(key) if key.isdigit() and isinstance(target, list) else key]
    target[int(last) if last.isdigit() and isinstance(target, list) else last] = value
    return data


@pytest.mark.parametrize(
    ("path", "value", "message"),
    [
        ("topics.1.id", "national-world", "two topics share"),
        ("topics", DATA["topics"][:19], "divide evenly"),
        ("difficulty.easy", 31, "difficulty must add up"),
        ("types.0.per_block", 26, "types must add up"),
        ("edges", DATA["edges"][1:], "must fill the hard senders"),
        ("edges.0.types", ["roundup"] * 5, "too many roundup"),
        ("edges.2.types", ["brand"] * 6, "needs 5 types"),
        ("edges.2.types", ["brand"] * 4 + ["store"], "wrong type"),
        ("pairs.types", [["store", "store"]], "must be a newsletter type"),
        ("email_counts.0.share", 0.5, "email count shares"),
        ("rules.2", 0.5, "rule shares"),
        ("rules", {"3": 1.0}, "rules must be"),
        ("models.writer", "other-model", "needs a price"),
        ("blocks.stages", [2, 5], "last stage"),
    ],
)  # fmt: skip
def test_a_recipe_that_does_not_add_up_is_refused(path: str, value: Any, message: str) -> None:
    with pytest.raises(RecipeError, match=message):
        parse_recipe(_set(path, value), {})


def test_only_a_limit_keeps_the_same_run(recipe: Recipe) -> None:
    prompts = load_prompts()
    assert parse_recipe(_set("limits.dollars", 25.0), prompts).hash == recipe.hash
    assert parse_recipe(_set("seed", 1), prompts).hash != recipe.hash
    assert recipe.type("solo").label == "newsletter"
    assert recipe.topic("science").name == "Science"
    assert recipe.edge("short").types[0] == "publication"
