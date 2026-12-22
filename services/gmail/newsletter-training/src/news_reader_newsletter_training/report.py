"""The verdict, the private report, the public record and the page of emails to read.

A model may ship only when real senders say so (spec 117 FR-028). The private report may list the
tuning set's mistakes; the final set and the public record hold counts only (FR-003, FR-030).
"""

from __future__ import annotations

import html
import math
from collections import defaultdict
from collections.abc import Mapping, Sequence
from dataclasses import asdict, dataclass
from typing import Any

from news_reader_newsletter_model.evaluate import Bundle
from news_reader_newsletter_model.train import PARAMS, Sender, sender_scores

from .check import Giveaway
from .fit import Fitted, Tally, scorer, tally
from .recipe import Recipe
from .records import Record

__all__ = [
    "BAR_KEPT",
    "BAR_SCREENED",
    "Verdict",
    "markdown",
    "real_results",
    "release_record",
    "review_page",
    "verdict",
    "wilson",
]

BAR_KEPT, BAR_SCREENED, FEWEST = 0.95, 0.50, 50
LOST_SHARE = 0.2
REVIEW_EMAILS = 50


def wilson(k: int, n: int) -> tuple[float, float]:
    """The likely range of the true rate behind ``k`` of ``n`` (95% Wilson interval)."""
    if n == 0:
        return 0.0, 1.0
    z = 1.959964
    p, d = k / n, 1 + z * z / n
    middle = (p + z * z / (2 * n)) / d
    spread = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return max(0.0, middle - spread), min(1.0, middle + spread)


@dataclass(frozen=True)
class Verdict:
    cleared: bool
    why: str


def verdict(tuning: Tally | None, final: Tally | None) -> Verdict:
    """Judged on all of each sender's emails. Exact counts, never rounded percentages."""
    if tuning is None:
        return Verdict(False, "The real-mail test was skipped: there is no private test list.")
    if tuning.newsletters == 0:
        return Verdict(False, "The tuning set has no newsletters, so no real cut-off was chosen.")
    if final is None:
        return Verdict(
            False,
            f"The final test was not run: on the tuning set the model screened out "
            f"{tuning.screened} of {tuning.others} other senders, under half.",
        )
    if final.newsletters < FEWEST or final.others == 0:
        return Verdict(
            False,
            f"The final test has {final.newsletters} newsletters and {final.others} others. It "
            f"needs at least {FEWEST} newsletters, and some others, to clear a model.",
        )
    kept_ok = final.kept >= BAR_KEPT * final.newsletters
    screened_ok = final.screened >= BAR_SCREENED * final.others
    counts = (
        f"It kept {final.kept} of {final.newsletters} newsletters (needs 95%) and screened out "
        f"{final.screened} of {final.others} others (needs 50%)."
    )
    return Verdict(kept_ok and screened_ok, counts)


def _views(bundle: Bundle, senders: Sequence[Sender]) -> dict[str, Tally]:
    labels = [s.newsletter for s in senders]
    score, cutoff = scorer(bundle), bundle.cutoff
    one = [Sender(s.address, s.display_name, s.newsletter, s.emails[:1]) for s in senders]
    return {
        "all emails": tally(sender_scores(score, senders), labels, cutoff),
        "one email": tally(sender_scores(score, one), labels, cutoff),
        "no message body": tally(sender_scores(score, senders, blank_body=True), labels, cutoff),
        # Every sender on the list was flagged by the rules, so the rules suggest all of them.
        "fixed rules": tally([1.0] * len(labels), labels, 0.5),
    }


def real_results(bundle: Bundle, tests: Mapping[str, Sequence[Sender]]) -> dict[str, Any]:
    """Results on real senders. The final set is scored only when the tuning set looks good."""
    tuning = _views(bundle, tests["tuning"])
    scores = sender_scores(scorer(bundle), tests["tuning"])
    out: dict[str, Any] = {
        "tuning": tuning,
        "final": None,
        "tuning_mistakes": [
            {
                "sender": f"{s.display_name} <{s.address}>",
                "newsletter": s.newsletter,
                "score": round(v, 4),
            }
            for s, v in zip(tests["tuning"], scores, strict=True)
            if s.newsletter != (v >= bundle.cutoff)
        ],
    }
    first = tuning["all emails"]
    if first.newsletters and first.screened >= BAR_SCREENED * first.others:
        out["final"] = _views(bundle, tests["final"])
    return out


def release_record(
    facts: Mapping[str, Any], fitted: Fitted, real: Any, v: Verdict
) -> dict[str, Any]:
    """What git may hold: a fixed list of fields, with real senders as counts."""
    return {
        "format": "newsletter-release/1",
        **{
            k: facts[k]
            for k in (
                "run",
                "mode",
                "version",
                "dataset",
                "fingerprint",
                "recipe",
                "code",
                "models",
            )
        },
        "settings": {**PARAMS, "equal_senders": True},
        "cutoff": fitted.bundle.cutoff,
        "cutoff_from": fitted.cutoff_from,
        "synthetic": {
            "held_out": {k: asdict(t) for k, t in fitted.held_out.items()},
            "test": {k: asdict(t) for k, t in fitted.test.items()},
            "stages": fitted.stages,
        },
        "real": real
        and {
            part: real[part] and {k: asdict(t) for k, t in real[part].items()}
            for part in ("tuning", "final")
        },
        "times_final_set_scored": facts["times"],
        "cleared": v.cleared,
        "verdict": v.why,
    }


def _rate(k: int, n: int) -> str:
    if n == 0:
        return "none"
    low, high = wilson(k, n)
    return f"{k} of {n} ({k / n:.1%}, likely {low:.0%} to {high:.0%})"


def _table(rows: Mapping[str, Tally]) -> list[str]:
    out = ["| Group | Newsletters kept | Others screened out |", "| --- | --- | --- |"]
    out += [
        f"| {name} | {_rate(t.kept, t.newsletters)} | {_rate(t.screened, t.others)} |"
        for name, t in rows.items()
    ]
    return [*out, ""]


def markdown(
    facts: Mapping[str, Any],
    fitted: Fitted,
    real: Any,
    v: Verdict,
    lost: Mapping[str, Mapping[str, int]],
    found: Sequence[Giveaway],
) -> str:
    """The private report."""
    title = "This model can ship" if v.cleared else "This model can't ship"
    lines = [
        f"# {title}",
        "",
        v.why,
        "",
        f"- Run {facts['run']} ({facts['mode']}), model version {facts['version']}",
        f"- Dataset {facts['dataset']}, fingerprint {facts['fingerprint']}",
        f"- {facts['senders']} made-up senders with {facts['emails']} emails",
        f"- Claude cost ${facts['cost']:.2f}",
        f"- Cut-off {fitted.bundle.cutoff:.4f}, chosen on the {fitted.cutoff_from}",
        f"- The final test set has been scored {facts['times']} times",
        "",
        "## Real senders",
        "",
    ]
    if real:
        for part in ("final", "tuning"):
            if real[part]:
                lines += [f"### {part.capitalize()} set", "", *_table(real[part])]
        lines += ["### Mistakes on the tuning set", ""]
        lines += [
            f"- {m['sender']}: {'missed newsletter' if m['newsletter'] else 'let through'}, "
            f"score {m['score']}"
            for m in real["tuning_mistakes"]
        ] or ["None."]
    else:
        lines += ["Skipped: there is no private test list."]
    lines += ["", "## Made-up senders", "", "These results don't count toward shipping.", ""]
    if fitted.test:
        lines += ["### Synthetic test set", "", *_table(fitted.test)]
    lines += ["### Held-out parts of the training set", "", *_table(fitted.held_out)]
    if fitted.stages:
        lines += ["### More data, better model?", "", "| Senders | Ranking score (1 is perfect) |"]
        lines += ["| --- | --- |"]
        lines += [f"| {s['senders']} | {s['auc']:.3f} |" for s in fitted.stages] + [""]
    lines += ["## Blind check", ""]
    flagged = [k for k, n in lost.items() if n["disagreed"] > LOST_SHARE * n["written"]]
    if flagged:
        lines += [f"Look at these: more than a fifth were thrown out. {', '.join(flagged)}.", ""]
    lines += ["| Kind | Written | Thrown out |", "| --- | --- | --- |"]
    lines += [f"| {k} | {n['written']} | {n['disagreed']} |" for k, n in lost.items()]
    lines += ["", "## Possible giveaways", ""]
    lines += [
        f'- "{g.term}": {g.senders} {g.label} senders, {g.other_side} on the other side'
        for g in found
    ] or ["None found."]
    return "\n".join(lines) + "\n"


_PAGE = """<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Made-up emails to review</title>
<style>
:root{{color-scheme:light dark}}
body{{font:16px/1.5 system-ui,sans-serif;max-width:42rem;margin:0 auto;padding:1rem}}
article{{border:1px solid #8886;border-radius:.6rem;padding:1rem;margin:1rem 0}}
h2{{font-size:1.1rem;margin:.2rem 0}} p{{margin:.3rem 0}}
.about{{font-size:.875rem;opacity:.8}} .label{{font-weight:600}}
.mail{{white-space:pre-wrap;overflow-wrap:anywhere;margin-top:.8rem}}
</style></head><body>
<h1>Made-up emails to review</h1>
<p>{count} emails from {senders} senders. Each shows the answer the training data gives it.</p>
{cards}
</body></html>
"""


def review_page(recipe: Recipe, records: Sequence[Record]) -> str:
    """About 50 emails, one per sender, going round every edge case and difficulty level."""
    piles: dict[str, list[Record]] = defaultdict(list)
    for r in records:
        piles[r.edge or f"{r.difficulty} {r.label}"].append(r)
    chosen: list[Record] = []
    turn = 0
    while len(chosen) < min(REVIEW_EMAILS, len(records)):
        chosen += [pile[turn] for _, pile in sorted(piles.items()) if turn < len(pile)]
        turn += 1
    chosen = chosen[:REVIEW_EMAILS]
    cards = []
    for i, r in enumerate(chosen, 1):
        mail = r.emails[0]
        kind = f"Hard: {recipe.edge(r.edge).name}" if r.edge else r.difficulty.capitalize()
        answer = "Newsletter" if r.label == "newsletter" else "Not a newsletter"
        about = f"{recipe.type(r.type).name} · {recipe.topic(r.topic).name} · {kind}"
        cards.append(
            f'<article><p class="label">{i}. {answer}</p><p class="about">{html.escape(about)}</p>'
            f"<h2>{html.escape(mail.subject)}</h2>"
            f'<p class="about">{html.escape(f"{r.display_name} <{r.address}>")}</p>'
            f'<div class="mail">{html.escape(mail.body)}</div></article>'
        )
    return _PAGE.format(count=len(chosen), senders=len(chosen), cards="\n".join(cards))
