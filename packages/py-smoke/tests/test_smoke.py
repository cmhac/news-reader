from py_smoke import newest_first


def test_newest_first() -> None:
    assert newest_first([1, 3, 2]) == [3, 2, 1]


def test_newest_first_empty() -> None:
    assert newest_first([]) == []
