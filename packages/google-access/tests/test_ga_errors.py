from news_reader_google_access import (
    GoogleAccessError,
    GoogleUnavailable,
    GrantRevoked,
    NoStoredToken,
)


def test_hierarchy_and_retry_after() -> None:
    assert issubclass(NoStoredToken, GrantRevoked)
    assert issubclass(GrantRevoked, GoogleAccessError)
    assert GoogleUnavailable("x", 3.0).retry_after_seconds == 3.0
    assert GoogleUnavailable("x").retry_after_seconds is None
