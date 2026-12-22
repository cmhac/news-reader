"""Sports level and world region facets from an item's own text (port of the spike's rules)."""

from __future__ import annotations

import re

__all__ = ["REGIONS", "SPORT", "facets", "regions", "sports_level"]

SPORT = "15000000"

_HS = re.compile(
    r"\b(high school|prep (school|sports|football|basketball)|varsity|CIF\b|IHSA|"
    r"state title game|boys'? (basketball|soccer|football)|girls'? (basketball|soccer|volleyball))",
    re.IGNORECASE,
)
_COLLEGE = re.compile(
    r"\b(NCAA|college (football|basketball|baseball|sports|hockey)|Big Ten|Big 12|Big East|SEC\b|"
    r"ACC\b|Pac-12|Mountain West|Ivy League|bowl game|CFP\b|College Football Playoff|"
    r"March Madness|Final Four|Heisman|transfer portal|NIL\b|Notre Dame|Northwestern|Illinois|"
    r"Michigan|Ohio State|Wildcats|Hoosiers|Buckeyes|Fighting Illini|Hurricanes|Gators|Seminoles|"
    r"UCLA|USC\b|Trojans|Bruins|Wolverines|Huskies|Crimson Tide|Longhorns|Irish)\b",
    re.IGNORECASE,
)
_PRO = re.compile(
    r"\b(NFL|NBA|WNBA|MLB|NHL|MLS|NWSL|Super Bowl|World Series|Stanley Cup|Bears|Bulls|Cubs|"
    r"White Sox|Blackhawks|Lakers|Clippers|Dodgers|Rams|Chargers|Kings|Heat|Dolphins|Marlins|"
    r"Panthers|Commanders|Capitals|Wizards|Nationals|Ravens|Orioles|Yankees|Mets|Knicks|Nets|"
    r"Giants|Jets|Celtics|Patriots|Red Sox|Warriors|49ers|Cowboys|Packers|Chiefs|Eagles|Lightning|"
    r"Buccaneers|Rays|Magic|Sky|Fire|Galaxy|Inter Miami|Ovechkin|Caps)\b"
)
_REGION_WORDS = {
    "middle-east": r"Israel\w*|Gaza\w*|Palestin\w*|West Bank|Lebanon|Lebanese|Hezbollah|Beirut|"
    r"Syria\w*|Damascus|Iran\w*|Tehran|Iraq\w*|Baghdad|Saudi\w*|Riyadh|Yemen\w*|Houthi\w*|"
    r"Jordan(ian)?|Qatar\w*|Doha|Emirat\w*|UAE|Dubai|Abu Dhabi|Kuwait\w*|Oman\w*|Bahrain\w*|"
    r"Hamas|Netanyahu|Jerusalem|Tel Aviv",
    "europe": r"Europe\w*|EU\b|Brussels|Britain|British|U\.?K\.?\b|England|London|France|French|"
    r"Paris|Macron|Germany|German|Berlin|Italy|Italian|Rome|Spain|Spanish|Madrid|Poland|Polish|"
    r"Ukrain\w*|Kyiv|Russia\w*|Moscow|Putin|Kremlin|NATO|Netherlands|Dutch|Sweden|Swedish|Norway|"
    r"Greece|Greek|Ireland|Hungary|Orb[aá]n",
    "asia": r"China|Chinese|Beijing|Xi Jinping|Taiwan\w*|Japan\w*|Tokyo|Hiroshima|Korea\w*|Seoul|"
    r"Pyongyang|India\b|Indian\b|Modi|Delhi|Mumbai|Pakistan\w*|Bangladesh\w*|Vietnam\w*|Thai\w*|"
    r"Philippin\w*|Manila|Indonesia\w*|Malaysia\w*|Singapore\w*|Hong Kong|Afghan\w*|Myanmar|"
    r"Cambodia\w*",
    "latin-america": r"Mexic\w*|Brazil\w*|Argentin\w*|Venezuela\w*|Maduro|Colombia\w*|Cuba\w*|"
    r"Havana|Haiti\w*|Peru\w*|Chile\w*|Ecuador\w*|Guatemala\w*|Honduras|El Salvador|Salvadoran|"
    r"Nicaragua\w*|Panama\w*|Puerto Ric\w*|Caribbean|Latin America\w*|cartel\w*",
    "africa": r"Africa\w*|Nigeria\w*|Kenya\w*|Ethiopia\w*|Sudan\w*|Somalia\w*|Congo\w*|Egypt\w*|"
    r"Cairo|Libya\w*|Morocc\w*|Algeria\w*|Tunisia\w*|Ghana\w*|Rwanda\w*|Uganda\w*|Sahel|Mali\b|"
    r"Niger\b|Zimbabwe\w*",
    "canada": r"Canad\w*|Ottawa|Toronto|Montreal|Quebec|Vancouver|Carney|Trudeau",
    "oceania": r"Australia\w*|Sydney|Melbourne|New Zealand|Auckland",
}
REGIONS = {key: re.compile(r"\b(" + words + r")\b") for key, words in _REGION_WORDS.items()}


def sports_level(text: str) -> str | None:
    """`high-school`, `college` or `pro`, or None when unclear."""
    if _HS.search(text):
        return "high-school"
    college = bool(_COLLEGE.search(text))
    pro = bool(_PRO.search(text))
    if college and not pro:
        return "college"
    if pro and not college:
        return "pro"
    return None


def regions(text: str) -> list[str]:
    """Regions named in the text, most mentions first."""
    hits = {key: len(pattern.findall(text)) for key, pattern in REGIONS.items()}
    return [key for key, count in sorted(hits.items(), key=lambda kv: -kv[1]) if count]


def facets(text: str, paths: list[list[str]]) -> list[str]:
    """Facet codes for an item whose topic paths are `paths` (sports level only under Sport)."""
    out: list[str] = []
    if any(path and path[0] == SPORT for path in paths):
        level = sports_level(text)
        if level:
            out.append(f"facet:sport-level:{level}")
    found = regions(text)
    if found:
        out.append(f"facet:region:{found[0]}")
    return out
