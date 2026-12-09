"""Errors raised by the exchange. Messages are fixed text: they never carry a token or secret."""

from __future__ import annotations

__all__ = ["GoogleAccessError", "GoogleUnavailable", "GrantRevoked", "NoStoredToken"]


class GoogleAccessError(Exception):
    """The exchange could not produce an access token."""


class GrantRevoked(GoogleAccessError):
    """Google refused the stored credential as revoked or expired (invalid_grant)."""


class NoStoredToken(GrantRevoked):
    """Nothing is stored for this reader, so they must connect Gmail."""


class GoogleUnavailable(GoogleAccessError):
    """Google or the database could not be reached, or asked us to slow down."""

    def __init__(self, message: str, retry_after_seconds: float | None = None) -> None:
        super().__init__(message)
        self.retry_after_seconds = retry_after_seconds
