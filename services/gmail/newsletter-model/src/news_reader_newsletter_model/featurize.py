"""Features for the newsletter sender model (spec 095, research R2). Pure Python, no ML library.

One email from one sender becomes a sparse vector: 14 shape counts, then three TF-IDF blocks
(sender name, domain, email text). Training fits the blocks' vocabularies here too, so the
features the trees were trained on are exactly the ones the worker and the Edge Function build.
The TypeScript twin is ``packages/gmail-edge/src/classifier/featurize.ts``; both are checked
against ``tests/fixtures/parity.json``.

Text rules (kept identical in both languages):
- whitespace is Python's ``str.isspace`` set (``WHITESPACE`` below), spelled out for TypeScript;
- lengths count Unicode code points;
- a word character is a letter (L*), a number (N*) or ``_``.
"""

from __future__ import annotations

import math
import re
from collections import Counter
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from functools import cached_property
from itertools import pairwise

__all__ = [
    "BODY_MAX",
    "SHAPE_NAMES",
    "WHITESPACE",
    "Block",
    "Email",
    "Featurizer",
    "block_tokens",
    "char_wb_ngrams",
    "fit_block",
    "shape",
    "word_ngrams",
]

# Training text kept at most 2,000 characters of each email body (split-v2), so the run time
# does the same.
BODY_MAX = 2000

# Every character for which Python's str.isspace() is true.
WHITESPACE = (
    "\t\n\x0b\x0c\r\x1c\x1d\x1e\x1f \x85\xa0\u1680"
    + "".join(chr(c) for c in range(0x2000, 0x200B))
    + "\u2028\u2029\u202f\u205f\u3000"
)

_SPLIT = re.compile("[" + re.escape(WHITESPACE) + "]+")
_WORD = re.compile(r"[^\W]{2,}")
_NOT_WORD = re.compile(r"[\W]")
_DIGIT = re.compile(r"\d")
_NOREPLY = re.compile(r"no-?reply|donotreply")
_SUBDOMAIN = re.compile(r"^(email|e|mail|news|em|info|send|mg|m|t|link|notifications?)\.")

SHAPE_NAMES = (
    "lp_len",
    "lp_digits",
    "lp_noreply",
    "dom_depth",
    "dom_len",
    "dom_sub",
    "dom_substack",
    "name_len",
    "name_words",
    "name_eq_lp",
    "body_len",
    "body_links",
    "body_unsub",
    "has_text",
)


@dataclass(frozen=True)
class Email:
    """What the model sees: the sender, and one email's subject, snippet and plain text."""

    display_name: str
    address: str
    subject: str = ""
    snippet: str = ""
    body: str = ""

    @property
    def local_part(self) -> str:
        return self.address.rsplit("@", 1)[0].lower()

    @property
    def domain(self) -> str:
        return self.address.rsplit("@", 1)[-1].lower() if "@" in self.address else ""


def _words(text: str) -> list[str]:
    return [w for w in _SPLIT.split(text) if w]


def char_wb_ngrams(text: str, low: int, high: int) -> list[str]:
    """Character n-grams inside space-padded words (scikit-learn's ``char_wb`` rule)."""
    grams: list[str] = []
    for word in _words(text.lower()):
        padded = " " + word + " "
        size = len(padded)
        for n in range(low, high + 1):
            offset = 0
            grams.append(padded[offset : offset + n])
            while offset + n < size:
                offset += 1
                grams.append(padded[offset : offset + n])
            if offset == 0:  # a short word counts once
                break
    return grams


def word_ngrams(text: str) -> list[str]:
    """Unigrams then bigrams of runs of two or more word characters."""
    tokens = _WORD.findall(text.lower())
    return tokens + [f"{a} {b}" for a, b in pairwise(tokens)]


def _body(email: Email) -> str:
    return email.body[:BODY_MAX]


def block_tokens(email: Email) -> dict[str, list[str]]:
    """Tokens per block for one email."""
    text = " ".join((email.subject, email.snippet, _body(email)))
    return {
        "name": char_wb_ngrams(f"{email.display_name} {email.local_part}", 2, 4),
        "domain": char_wb_ngrams(email.domain, 3, 5),
        "text": word_ngrams(text),
    }


def shape(email: Email) -> list[float]:
    """The 14 shape counts, in ``SHAPE_NAMES`` order."""
    lp, dom, name, body = email.local_part, email.domain, email.display_name, _body(email)
    return [
        float(len(lp)),
        float(len(_DIGIT.findall(lp))),
        float(bool(_NOREPLY.search(lp))),
        float(dom.count(".")),
        float(len(dom)),
        float(bool(_SUBDOMAIN.match(dom))),
        float("substack" in dom),
        float(len(name)),
        float(len(_words(name))),
        float(_NOT_WORD.sub("", name.lower()) == _NOT_WORD.sub("", lp)),
        float(len(body)),
        float(body.count("http")),
        float("unsubscribe" in body.lower()),
        float(bool(email.subject or email.snippet or email.body)),
    ]


@dataclass(frozen=True)
class Block:
    """One TF-IDF block: its terms in feature order and their idf weights."""

    name: str
    terms: tuple[str, ...]
    idf: tuple[float, ...]

    @cached_property
    def index(self) -> dict[str, int]:
        """Term to place, built once: a training run asks for it on every email."""
        return {t: i for i, t in enumerate(self.terms)}


def fit_block(
    name: str, documents: Iterable[Sequence[str]], min_df: int = 2, max_terms: int | None = None
) -> Block:
    """Vocabulary and smoothed idf from token lists. Ties at ``max_terms`` break by term."""
    docs = [list(d) for d in documents]
    df: Counter[str] = Counter()
    total: Counter[str] = Counter()
    for tokens in docs:
        df.update(set(tokens))
        total.update(tokens)
    kept = [t for t, n in df.items() if n >= min_df]
    if max_terms is not None and len(kept) > max_terms:
        kept = sorted(kept, key=lambda t: (-total[t], t))[:max_terms]
    terms = tuple(sorted(kept))
    n = len(docs)
    idf = tuple(math.log((1 + n) / (1 + df[t])) + 1.0 for t in terms)
    return Block(name, terms, idf)


@dataclass(frozen=True)
class Featurizer:
    """Shape counts plus the three fitted blocks, in that feature order."""

    blocks: tuple[Block, ...]

    @property
    def width(self) -> int:
        return len(SHAPE_NAMES) + sum(len(b.terms) for b in self.blocks)

    def vector(self, email: Email) -> dict[int, float]:
        """Sparse features: index to value, zeros left out."""
        out = {i: v for i, v in enumerate(shape(email)) if v != 0.0}
        tokens = block_tokens(email)
        offset = len(SHAPE_NAMES)
        for block in self.blocks:
            index = block.index
            counts = Counter(t for t in tokens[block.name] if t in index)
            weights = {
                index[t]: (1.0 + math.log(c)) * block.idf[index[t]] for t, c in counts.items()
            }
            norm = math.sqrt(sum(w * w for w in weights.values()))
            for i, w in weights.items():
                out[offset + i] = w / norm
            offset += len(block.terms)
        return out
