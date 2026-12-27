"""What an answer means for the next question (spec 123 FR-005, FR-006, research R3)."""

from datetime import timedelta

from bsky_fakes import NOW
from news_reader_news_bluesky.services import OutletLink, Services
from news_reader_news_bluesky.shortlinks import Outcome

A, B, C, D = (f"https://sho.test/{n}" for n in "abcd")


def test_an_address_nobody_asked_about_may_be_asked() -> None:
    services = Services()
    assert services.may_ask("s1", "sho.test", A, NOW)
    assert services.checking("s1") == []
    assert not services.confirmed("s1", "sho.test")


def test_a_page_sets_the_address_aside_at_once() -> None:
    services = Services()
    row = services.unconfirmed("s1", "sho.test", A, Outcome.page, NOW)
    assert (row.state, row.links) == ("set_aside", (A,))
    assert not services.may_ask("s1", "sho.test", B, NOW)
    assert services.may_ask("s2", "sho.test", B, NOW)  # for that outlet only


def test_three_links_that_lead_elsewhere_set_it_aside() -> None:
    services = Services()
    assert services.unconfirmed("s1", "sho.test", A, Outcome.led, NOW).state == "checking"
    assert not services.may_ask("s1", "sho.test", A, NOW)  # each link once
    assert services.may_ask("s1", "sho.test", B, NOW)
    services.unconfirmed("s1", "sho.test", B, Outcome.led, NOW)
    assert not services.may_ask("s1", "sho.test", C, NOW + timedelta(hours=5))
    later = NOW + timedelta(hours=6)
    assert services.may_ask("s1", "sho.test", C, later)
    row = services.unconfirmed("s1", "sho.test", C, Outcome.led, later)
    assert (row.state, row.links, row.asked_at) == ("set_aside", (A, B, C), later)
    assert not services.may_ask("s1", "sho.test", D, later + timedelta(days=30))


def test_a_failure_waits_for_the_next_pass() -> None:
    services = Services()
    row = services.unconfirmed("s1", "sho.test", A, Outcome.failed, NOW)
    assert not services.may_ask("s1", "sho.test", B, NOW)
    assert Services([], [row]).may_ask("s1", "sho.test", B, NOW + timedelta(minutes=10))


def test_a_confirmed_service_is_known_to_everyone() -> None:
    services = Services()
    services.unconfirmed("s1", "sho.test", A, Outcome.led, NOW)
    services.confirm("s1", "sho.test", B, NOW)
    assert services.learned == {"sho.test"}
    assert services.confirmed("s1", "sho.test")
    assert not services.confirmed("s2", "sho.test")
    assert not services.may_ask("s1", "sho.test", C, NOW)


def test_a_requested_check_is_answered() -> None:
    asked = OutletLink("s1", "sho.test", check_requested_at=NOW)
    services = Services([], [asked, OutletLink("s1", "old.test", "set_aside", (A,))])
    assert services.requested() == [asked]
    assert services.checking("s1") == [asked]
    row = services.answered(asked)
    assert (row.state, row.check_requested_at) == ("checking", None)
    assert services.requested() == []
    again = Services([], [asked]).unconfirmed("s1", "sho.test", A, Outcome.led, NOW)
    assert again.check_requested_at is None
