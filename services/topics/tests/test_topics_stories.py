"""Story groups across outlets."""

from datetime import timedelta

import numpy as np
from news_reader_topics.stories import NewsVector, SectionVector, assign, match_sections
from topics_fakes import NOW

A = np.array([1, 0, 0, 0], np.float32)
B = np.array([0, 1, 0, 0], np.float32)


def nv(
    item: str, outlet: str | None, vector: np.ndarray, hours: float = 0, group: str | None = None
) -> NewsVector:
    return NewsVector(item, outlet, NOW - timedelta(hours=hours), vector, group)


def test_two_outlets_on_one_story_start_a_group() -> None:
    old = nv("old", "o1", A, hours=2)
    [change] = assign([nv("new", "o2", A)], [old], {}, 0.9)
    assert change.group_id == "new:1"
    assert set(change.added) == {"old", "new"}
    assert change.first_time == old.time


def test_an_item_joins_an_existing_group_and_moves_its_first_time() -> None:
    member = nv("m", "o1", A, hours=1, group="g1")
    [change] = assign([nv("n", "o2", A, hours=3)], [member], {"g1": NOW - timedelta(hours=1)}, 0.9)
    assert change.group_id == "g1"
    assert change.first_time == NOW - timedelta(hours=3)


def test_same_outlet_old_groups_far_items_and_other_stories_do_not_join() -> None:
    recent = [
        nv("same", "o1", A),
        nv("far", "o2", A, hours=60),
        nv("other", "o3", B),
        nv("full", "o4", A, group="g1"),
        nv("stale", "o5", A, group="g2"),
    ]
    first = {"g1": NOW, "g2": NOW - timedelta(hours=50)}
    member_of_g1_from_o1 = nv("x", "o1", B, group="g1")
    assert assign([nv("new", "o1", A)], [*recent, member_of_g1_from_o1], first, 0.9) == []


def test_new_items_can_group_with_each_other_and_the_best_match_wins() -> None:
    near = (A + 0.1 * B) / np.linalg.norm(A + 0.1 * B)
    changes = assign(
        [nv("n1", "o1", A, hours=1), nv("n2", "o2", A), nv("n3", "o3", near.astype(np.float32))],
        [],
        {},
        0.9,
    )
    [change] = changes
    assert set(change.added) == {"n1", "n2", "n3"}


def test_sections_match_the_best_group_within_the_window() -> None:
    grouped = [
        nv("g", "o1", A, group="g1"),
        nv("loose", "o2", A),
        nv("old", "o3", A, hours=72, group="g2"),
        nv("weaker", "o4", (A + B) / np.linalg.norm(A + B), group="g3"),
    ]
    sections = [
        SectionVector("letter", "owner", 0, NOW, A),
        SectionVector("letter", "owner", 1, NOW, B),
    ]
    [match] = match_sections(sections, grouped, 0.9)
    assert (match.group_id, match.section_index, match.owner_id) == ("g1", 0, "owner")
    assert match.similarity > 0.99
