# Research

## R1 What to cut

- **Decision**: only whole last lines that are a web address, judged before the lines are joined.
- **Rationale**: Politico's five newest previews on Dec 30 all had the headline, an empty line, then `politi.co/...`. An address on its own line can't be part of a headline.
- **Alternatives considered**: cutting an address at the end of the joined title (would turn "Why developers love Node.js/React" into "Why developers love"); a rule for Politico alone (the next outlet would need another).

## R2 Stored headlines

- **Decision**: a migration that cuts ` politi.co/...` from the end of news headlines.
- **Rationale**: the job reads only posts since its last pass, so stored headlines would keep the link. On dev, 119 of 119 Politico headlines ended in one, and no other outlet's headline ended in any address.
- **Alternatives considered**: a change by hand on dev (one more step for Chris); a database trigger (a second copy of the rule).
