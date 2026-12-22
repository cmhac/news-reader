"""Sports level and region facets."""

from news_reader_topics.facets import facets, regions, sports_level
from topics_fakes import FOOTBALL, POLITICS, SPORT


def test_sports_level_reads_the_text() -> None:
    assert sports_level("Varsity boys basketball wins state") == "high-school"
    assert sports_level("Notre Dame ends bowl game drought") == "college"
    assert sports_level("Bears fire their coach after NFL loss") == "pro"
    assert sports_level("NFL scouts watch Ohio State") is None
    assert sports_level("A quiet weekend") is None


def test_regions_are_ranked_by_mentions() -> None:
    assert regions("Gaza talks in Cairo; Israel and Gaza leaders meet") == ["middle-east", "africa"]
    assert regions("Nothing abroad") == []


def test_facets_only_give_sports_level_under_sport() -> None:
    sport = [[SPORT, FOOTBALL]]
    assert facets("Bears beat the Packers in London", sport) == [
        "facet:sport-level:pro",
        "facet:region:europe",
    ]
    assert facets("Bears beat the Packers", [[POLITICS], []]) == []
    assert facets("A quiet game", sport) == []
