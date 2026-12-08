"""Runs the shared fixtures through the generated models and records the verdicts."""

from __future__ import annotations

import importlib
import json
from pathlib import Path
from typing import Any

import pytest
from pydantic import TypeAdapter, ValidationError

ROOT = Path(__file__).resolve().parents[3]
FIXTURES = ROOT / "packages" / "contracts" / "fixtures"
SCHEMAS = ROOT / "packages" / "contracts" / "schemas"
MANIFEST: list[dict[str, str]] = json.loads((FIXTURES / "manifest.json").read_text())

verdicts: dict[str, bool] = {}


def model_for(schema: str) -> Any:
    """The generated type for a schema file: module and class name come from the schema itself."""
    title = json.loads((SCHEMAS / f"{schema}.schema.json").read_text())["title"]
    module = importlib.import_module(
        f"news_reader_contracts.generated.{schema.replace('-', '_')}_schema"
    )
    return getattr(module, title)


def is_valid(schema: str, text: str) -> bool:
    try:
        TypeAdapter(model_for(schema)).validate_json(text, strict=True)
    except ValidationError:
        return False
    return True


@pytest.mark.parametrize("entry", MANIFEST, ids=[e["file"] for e in MANIFEST])
def test_fixture(entry: dict[str, str]) -> None:
    text = (FIXTURES / entry["file"]).read_text()
    verdict = is_valid(entry["schema"], text)
    verdicts[entry["file"]] = verdict
    assert verdict is (entry["expect"] == "valid")


def test_writes_verdicts_for_the_cross_language_comparison() -> None:
    out = ROOT / ".contracts-results"
    out.mkdir(exist_ok=True)
    (out / "py.json").write_text(json.dumps(verdicts, indent=2, sort_keys=True) + "\n")
    assert len(verdicts) == len(MANIFEST)
