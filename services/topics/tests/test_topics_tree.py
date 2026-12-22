"""The topic tree."""

import json
from pathlib import Path

import pytest
from news_reader_topics.tree import TopicTree, TreeNode, default_tree_path
from topics_fakes import ELECTION, POLITICS, VOTE, tree


def test_paths_run_from_the_top_level_down() -> None:
    t = tree()
    assert t.path(VOTE) == [POLITICS, ELECTION, VOTE]
    assert t.path(POLITICS) == [POLITICS]
    assert t.name(VOTE) == f"name {VOTE}"
    assert VOTE in t and "nope" not in t
    assert t.version == "t1"


def test_an_unknown_parent_is_refused() -> None:
    with pytest.raises(ValueError, match="unknown parent"):
        TopicTree([TreeNode("a", "missing", 2, "a", "a")], "t")


def test_the_checked_in_tree_loads_with_the_project_changes() -> None:
    t = TopicTree.load()
    assert "x:things_to_do" in t
    assert t.path("20000011")[0] == "10000000"  # fashion moved under lifestyle and leisure
    assert len(t.topics) > 1000


def test_the_tree_path_can_be_configured(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    file = tmp_path / "tree.json"
    rows = [{"code": "a", "parent": None, "level": 1, "iptc_name": "A", "reader_name": "Aa"}]
    file.write_text(json.dumps({"tree_version": 3, "topics": rows}), encoding="utf-8")
    monkeypatch.setenv("TOPIC_TREE_PATH", str(file))
    assert default_tree_path() == file
    loaded = TopicTree.load()
    assert loaded.version == "3" and loaded.name("a") == "Aa"


def test_a_missing_tree_says_how_to_configure_it(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("TOPIC_TREE_PATH", raising=False)
    monkeypatch.setattr(Path, "exists", lambda self: False)
    with pytest.raises(FileNotFoundError, match="TOPIC_TREE_PATH"):
        default_tree_path()
