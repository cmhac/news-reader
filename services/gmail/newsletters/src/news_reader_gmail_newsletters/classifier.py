"""The newsletter sender model in the worker (spec 095 FR-001 to FR-010, research R9).

The model only decides about a sender the reader doesn't have yet, flagged by rules 2 to 5;
platform senders (rule 1) and every sender the reader already has follow today's path. The bundle
is read once per run from the private ``classifier-models`` bucket at the version pinned in
``news_reader_newsletter_model.version``. When it can't be loaded, or scoring one email fails,
that email follows today's rules (suggest on any rule match) and the run counts a fallback.
Nothing about a sender below the cut-off is stored or logged.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Literal

from news_reader_newsletter_model.evaluate import Bundle, BundleError, load_bundle
from news_reader_newsletter_model.featurize import Email
from news_reader_newsletter_model.version import VERSION, object_path

from .detect import Detection, html_to_text
from .message import ParsedMessage
from .store import GmailStore

__all__ = ["Classifier", "Decision", "email_of", "load_classifier"]

log = logging.getLogger(__name__)


@dataclass(frozen=True)
class Decision:
    """``rules``: today's path. ``model``: suggested by the model. ``drop``: below the cut-off."""

    outcome: Literal["rules", "model", "drop"]
    fallback: bool = False
    version: str | None = None
    score: float | None = None


RULES = Decision("rules")


def email_of(message: ParsedMessage) -> Email:
    """What the model reads from one email: sender, subject, snippet and plain text."""
    body = message.text or (html_to_text(message.html) if message.html else "")
    return Email(
        message.from_name or "", message.from_address, message.subject, message.snippet, body
    )


@dataclass(frozen=True)
class Classifier:
    """The run's model; ``bundle`` is None when it could not be loaded."""

    bundle: Bundle | None

    def decide(self, message: ParsedMessage, detection: Detection) -> Decision:
        if detection.rule == 1:
            return RULES
        if self.bundle is None:
            return Decision("rules", fallback=True)
        try:
            result = self.bundle.score(email_of(message))
        except Exception:  # noqa: BLE001 - one bad email falls back to the rules (FR-009)
            return Decision("rules", fallback=True)
        if not result.suggest:
            return Decision("drop")
        return Decision("model", version=self.bundle.version, score=result.score)


async def load_classifier(storage: GmailStore) -> Classifier:
    """Read the pinned bundle; on any failure the run uses the rules alone."""
    try:
        raw = await storage.model_bundle(object_path(VERSION))
        bundle = load_bundle(raw, VERSION) if raw is not None else None
    except BundleError as error:
        log.warning("newsletter model unusable (%s); this run uses the rules only", error)
        return Classifier(None)
    except Exception as error:  # noqa: BLE001 - never let the model stop a run
        log.warning(
            "newsletter model not loaded (%s); this run uses the rules only", type(error).__name__
        )
        return Classifier(None)
    if bundle is None:
        log.warning("newsletter model %s not found; this run uses the rules only", VERSION)
    return Classifier(bundle)
