"""What a parser returns for one document."""

from __future__ import annotations

from dataclasses import dataclass, field

from news_reader_contracts.generated.raw_item_schema import RawItem


@dataclass(frozen=True)
class ParseResult:
    items: list[RawItem] = field(default_factory=list)
    skipped: int = 0
    partial: bool = False
