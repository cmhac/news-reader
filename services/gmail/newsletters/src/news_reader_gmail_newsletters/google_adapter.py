"""Adapts spec 015's token exchange (news_reader_google_access) to this worker's GoogleAccess."""

from __future__ import annotations

from typing import Any

from .gmail import GoogleUnavailable, GrantRevoked

__all__ = ["ExchangeAdapter"]


class ExchangeAdapter:
    """Maps the exchange package's errors onto this package's two, never repeating a message that
    could carry anything but fixed text."""

    def __init__(
        self,
        exchange: Any,
        revoked: type[Exception],
        unavailable: type[Exception],
        other: type[Exception],
    ) -> None:
        self._exchange = exchange
        self._revoked = revoked
        self._unavailable = unavailable
        self._other = other

    async def access_token(self, owner_id: str) -> str:
        try:
            token: str = await self._exchange.access_token(owner_id)
            return token
        except self._revoked:
            raise GrantRevoked("Google access was revoked or never connected") from None
        except self._unavailable:
            raise GoogleUnavailable("Google or the database is unavailable") from None
        except self._other:
            raise GoogleUnavailable("the Google token exchange failed") from None
