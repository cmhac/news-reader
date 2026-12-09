from source_admin.seed import SEED_PATH, load_seed

EXPECTED = {
    "nyt", "athletic", "wsj", "wapo", "bloomberg", "atlantic", "vanity-fair", "foreign-policy",
    "houston-chronicle", "star-tribune", "la-times", "new-yorker", "business-insider", "wired",
    "seattle-times", "inquirer", "miami-herald", "chicago-tribune", "newsday", "boston-globe",
    "sf-chronicle", "dallas-morning-news", "ajc", "tampa-bay-times", "barrons",
}  # fmt: skip


def test_committed_seed_is_complete_and_reviewed() -> None:
    seed = load_seed(SEED_PATH)
    assert {s.slug for s in seed.sources} == EXPECTED
    assert all(s.paywalled for s in seed.sources)
    for s in seed.sources:
        kinds = [f.kind for f in s.feeds]
        assert "sitemap" not in kinds[1:], f"{s.slug}: sitemap must come first"
        for f in s.feeds:
            v = f.verification
            assert v.evidence
            if v.status == "verified":
                assert v.checked_on is not None
            else:
                assert f.notes or s.notes, f"{s.slug} {f.url}: unverified feed needs a note"
            assert f.poll_interval_seconds == 300


def test_known_caveats_are_recorded() -> None:
    by_slug = {s.slug: s for s in load_seed(SEED_PATH).sources}
    wapo = " ".join(f.url for f in by_slug["wapo"].feeds)
    assert "feeds.washingtonpost.com" in wapo and "/arcio/rss/" not in wapo
    assert "residential" in (by_slug["miami-herald"].notes or "")
    assert "no time of day" in (by_slug["newsday"].notes or "")
    assert "discontinued" in (by_slug["barrons"].notes or "")
    assert all(f.kind != "rss" for f in by_slug["barrons"].feeds)
