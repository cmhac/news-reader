import pytest
from source_admin import ops
from source_admin.catalogue import CatalogueError, MemoryCatalogue
from source_admin.ops import OpsError

from tests.fakes import FAN, TAMPA, WAPO, FakeDirectory, catalogue_with_wapo


def test_add_creates_the_source_and_the_account_and_names_the_proof() -> None:
    cat, directory = MemoryCatalogue(), FakeDirectory()
    result = ops.account_add(
        cat,
        directory,
        "@WashingtonPost.com",
        "wapo",
        name="The Washington Post",
        domain="washingtonpost.com",
        paywalled=True,
    )
    assert result.messages == [
        "proof: the handle is on the source's own domain",
        "created source wapo and added account washingtonpost.com to wapo",
    ]
    source = cat.get_source("wapo")
    assert source is not None
    assert (source.homepage_url, source.paywalled) == ("https://washingtonpost.com/", True)
    (account,) = cat.list_accounts()
    assert (account.did, account.handle, account.evidence.value, account.active) == (
        WAPO,
        "washingtonpost.com",
        "domain_handle",
        True,
    )
    assert account.checked_at.endswith("Z")
    assert account.source_id == source.id


def test_add_to_an_existing_source_with_a_verified_account() -> None:
    cat = MemoryCatalogue()
    ops.account_add(
        cat,
        FakeDirectory(),
        "tampabaytimes.bsky.social",
        "tampa-bay",
        name="Tampa Bay Times",
        domain="tampabay.com",
        homepage="https://www.tampabay.com/",
    )
    assert cat.list_accounts()[0].evidence.value == "bluesky_verified"
    directory = FakeDirectory()
    directory.handles["sports.tampabay.com"] = "did:plc:sports"
    result = ops.account_add(cat, directory, "sports.tampabay.com", "tampa-bay")
    assert result.messages[-1] == "added account sports.tampabay.com to tampa-bay"
    assert len(cat.list_accounts()) == 2
    assert len(cat.list_sources()) == 1


def test_an_account_with_no_proof_needs_confirmation() -> None:
    cat = catalogue_with_wapo()
    asked: list[str] = []

    def decline(question: str) -> bool:
        asked.append(question)
        return False

    with pytest.raises(OpsError, match="not confirmed; nothing was added"):
        ops.account_add(
            cat,
            FakeDirectory(),
            "wapofans.bsky.social",
            "wapo",
            confirm=decline,
        )
    assert "No proof that wapofans.bsky.social is the outlet's official account" in asked[0]
    assert len(cat.list_accounts()) == 1
    result = ops.account_add(
        cat, FakeDirectory(), "wapofans.bsky.social", "wapo", confirm=lambda _: True
    )
    assert "no proof found; stored as unverified" in result.messages
    stored = next(a for a in cat.list_accounts() if a.did == FAN)
    assert stored.evidence.value == "unverified"


def test_add_refusals_write_nothing() -> None:
    cat, directory = catalogue_with_wapo(), FakeDirectory()
    with pytest.raises(OpsError, match="already listed as washingtonpost.com"):
        ops.account_add(cat, directory, "washingtonpost.com", "wapo")
    with pytest.raises(OpsError, match="does not resolve to a Bluesky account; nothing was added"):
        ops.account_add(cat, directory, "nope.example.com", "wapo")
    with pytest.raises(OpsError, match="pass --name and --domain"):
        ops.account_add(cat, directory, "tampabaytimes.bsky.social", "tampa-bay")
    with pytest.raises(OpsError, match="source slug"):
        ops.account_add(
            cat,
            directory,
            "tampabaytimes.bsky.social",
            "Tampa Bay",
            name="T",
            domain="tampabay.com",
        )
    directory.down = True
    with pytest.raises(OpsError, match="could not ask Bluesky"):
        ops.account_add(cat, directory, "tampabaytimes.bsky.social", "wapo")
    assert [s.slug for s in cat.list_sources()] == ["wapo"]
    assert len(cat.list_accounts()) == 1


def test_a_new_source_is_removed_again_when_the_account_cannot_be_stored() -> None:
    cat = MemoryCatalogue()
    cat.fail_account_insert = True
    with pytest.raises(OpsError, match="could not store the account"):
        ops.account_add(
            cat,
            FakeDirectory(),
            "tampabaytimes.bsky.social",
            "tampa-bay",
            name="Tampa Bay Times",
            domain="tampabay.com",
            homepage="https://tampabay.example.org/",
        )
    assert cat.list_sources() == []
    # an existing source is kept when one more account cannot be stored
    cat = catalogue_with_wapo()
    cat.fail_account_insert = True
    with pytest.raises(OpsError, match="could not store the account"):
        ops.account_add(cat, FakeDirectory(), "tampabaytimes.bsky.social", "wapo")
    assert [s.slug for s in cat.list_sources()] == ["wapo"]


def test_homepage_off_the_domain_is_warned_about() -> None:
    result = ops.account_add(
        MemoryCatalogue(),
        FakeDirectory(),
        "washingtonpost.com",
        "wapo",
        name="The Washington Post",
        domain="washingtonpost.com",
        homepage="https://wapo.example.org/",
    )
    assert result.messages[0] == (
        "warning: homepage host wapo.example.org is not washingtonpost.com or under it"
    )


def test_list_shows_reading_health() -> None:
    cat = catalogue_with_wapo()
    account = cat.list_accounts()[0]
    cat.set_reading_state(
        account.id or "", last_success_at="2026-12-09T21:00:00Z", consecutive_failures=2
    )
    (row,) = ops.account_list(cat)
    assert row == {
        "handle": "washingtonpost.com",
        "source": "wapo",
        "active": True,
        "evidence": "domain_handle",
        "checked": account.checked_at[:10],
        "last_success_at": "2026-12-09T21:00:00Z",
        "last_item_at": None,
        "consecutive_failures": 2,
        "handle_mismatch_since": None,
    }
    assert ops.account_list(cat, "wapo") == [row]
    with pytest.raises(OpsError, match="no source with slug 'nope'"):
        ops.account_list(cat, "nope")


def test_pause_resume_and_remove_an_account() -> None:
    cat = catalogue_with_wapo()
    cat.items[cat.list_sources()[0].id or ""] = 12
    assert ops.account_set_active(cat, "WashingtonPost.com", False).messages == [
        "paused account washingtonpost.com"
    ]
    assert cat.list_accounts()[0].active is False
    assert ops.account_set_active(cat, "washingtonpost.com", True).messages == [
        "resumed account washingtonpost.com"
    ]
    assert cat.list_accounts()[0].active is True
    assert ops.account_remove(cat, "washingtonpost.com").messages == [
        "removed account washingtonpost.com; its items and post records stay"
    ]
    assert cat.list_accounts() == []
    assert cat.count_items(cat.list_sources()[0].id or "") == 12  # items are kept
    with pytest.raises(OpsError, match="no account with handle 'washingtonpost.com'"):
        ops.account_remove(cat, "washingtonpost.com")


def test_check_reports_and_fix_repairs() -> None:
    cat, directory = catalogue_with_wapo(), FakeDirectory()
    assert ops.account_check(cat, directory).messages == ["ok       washingtonpost.com"]
    account = cat.list_accounts()[0]

    # the ingest pass flagged it, and the handle is right again
    cat.update_account(account.id or "", {"handle_mismatch_since": "2026-12-09T10:00:00Z"})
    result = ops.account_check(cat, directory, "washingtonpost.com")
    assert (result.problems, result.messages) == (
        1,
        ["problem  washingtonpost.com: resolves correctly again; run with --fix to resume it"],
    )
    fixed = ops.account_check(cat, directory, fix=True)
    assert fixed.problems == 0
    assert fixed.messages[0].startswith("fixed    washingtonpost.com: the mismatch is cleared")
    assert cat.list_accounts()[0].handle_mismatch_since is None

    # the handle now points at someone else and the account has no other handle
    directory.handles["washingtonpost.com"] = FAN
    assert ops.account_check(cat, directory).messages == [
        "problem  washingtonpost.com: now points at a different account"
    ]
    del directory.handles["washingtonpost.com"]
    assert ops.account_check(cat, directory).messages == [
        "problem  washingtonpost.com: no longer resolves"
    ]
    assert ops.account_check(cat, directory, fix=True).messages == [
        "problem  washingtonpost.com: no longer resolves; remove it or add the right account"
    ]

    # the account moved to a new handle that still has proof
    directory.handles["news.washingtonpost.com"] = WAPO
    moved = ops.account_check(cat, directory, fix=True)
    assert moved.messages == [
        "fixed    washingtonpost.com: the account now uses news.washingtonpost.com; stored"
    ]
    assert cat.list_accounts()[0].handle == "news.washingtonpost.com"

    # ... or to one that has none
    del directory.handles["news.washingtonpost.com"]
    directory.handles["wp-new.bsky.social"] = WAPO
    directory.verified.discard(WAPO)
    assert ops.account_check(cat, directory, fix=True).messages == [
        "problem  news.washingtonpost.com: the account now uses wp-new.bsky.social, which has no proof"
    ]
    directory.down = True
    down = ops.account_check(cat, directory)
    assert (down.problems, down.messages[0]) == (
        1,
        "problem  news.washingtonpost.com: could not ask Bluesky: timed out",
    )


def test_sources_list_inspect_edit_pause_remove() -> None:
    cat = catalogue_with_wapo()
    assert ops.list_sources(cat) == [
        {
            "slug": "wapo",
            "name": "The Washington Post",
            "domain": "washingtonpost.com",
            "paywalled": True,
            "active": True,
            "accounts": 1,
        }
    ]
    assert ops.list_sources(cat, inactive=True) == []
    info = ops.inspect_source(cat, "wapo")
    assert info["homepage_url"] == "https://washingtonpost.com/"
    assert [a["handle"] for a in info["accounts"]] == ["washingtonpost.com"]

    edited = ops.edit_source(cat, "wapo", name="WaPo", domain="wapo.example.org")
    assert edited.messages[0].startswith(
        "warning: domain changed from washingtonpost.com to wapo.example.org"
    )
    assert "warning: homepage host washingtonpost.com is not wapo.example.org" in edited.messages[1]
    assert edited.messages[-1] == "updated source wapo"
    with pytest.raises(OpsError, match="nothing to change"):
        ops.edit_source(cat, "wapo")
    with pytest.raises(OpsError, match="source homepage_url"):
        ops.edit_source(cat, "wapo", homepage="not a link")

    assert ops.set_active(cat, "wapo", False).messages == ["paused source wapo"]
    assert ops.list_sources(cat, inactive=True)[0]["active"] is False
    assert ops.set_active(cat, "wapo", True).messages == ["resumed source wapo"]

    cat.items[cat.list_sources()[0].id or ""] = 40
    with pytest.raises(OpsError, match=r"deletes its 1 account\(s\) and 40 stored item\(s\)"):
        ops.remove_source(cat, "wapo", None)
    assert ops.remove_source(cat, "wapo", "wapo").messages == [
        "removed source wapo: 1 account(s) and 40 item(s) deleted"
    ]
    assert (cat.list_sources(), cat.list_accounts()) == ([], [])


def test_catalogue_fake_rules() -> None:
    cat = catalogue_with_wapo()
    account = cat.list_accounts()[0]
    with pytest.raises(CatalogueError, match="does not write consecutive_failures, read_through"):
        cat.update_account(account.id or "", {"read_through": None, "consecutive_failures": 0})
    for call in (cat.delete_account, cat.delete_source):
        with pytest.raises(CatalogueError, match="unknown"):
            call("missing")
    with pytest.raises(CatalogueError, match="unknown account"):
        cat.update_account("missing", {"active": False})
    with pytest.raises(CatalogueError, match="409"):
        cat.insert_account(account)  # the same DID twice
    assert TAMPA not in {a.did for a in cat.list_accounts()}
