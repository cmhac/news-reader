import pytest
from news_reader_gmail_newsletters.gmail import GoogleUnavailable, GrantRevoked
from news_reader_gmail_newsletters.google_adapter import ExchangeAdapter


class Other(Exception):
    pass


class Revoked(Other):
    pass


class Down(Other):
    pass


class Exchange:
    def __init__(self, outcome: object) -> None:
        self.outcome = outcome

    async def access_token(self, owner_id: str) -> str:
        if isinstance(self.outcome, Exception):
            raise self.outcome
        return str(self.outcome)


def adapter(outcome: object) -> ExchangeAdapter:
    return ExchangeAdapter(Exchange(outcome), Revoked, Down, Other)


async def test_passes_the_token_through() -> None:
    assert await adapter("tok").access_token("o") == "tok"


async def test_maps_each_error_with_fixed_text() -> None:
    with pytest.raises(GrantRevoked) as revoked:
        await adapter(Revoked("secret-refresh")).access_token("o")
    assert "secret" not in str(revoked.value)
    with pytest.raises(GoogleUnavailable):
        await adapter(Down("secret")).access_token("o")
    with pytest.raises(GoogleUnavailable) as other:
        await adapter(Other("secret")).access_token("o")
    assert "secret" not in str(other.value)
