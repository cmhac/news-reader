from __future__ import annotations

import math

import pytest
from news_reader_newsletter_model.featurize import (
    BODY_MAX,
    SHAPE_NAMES,
    WHITESPACE,
    Email,
    Featurizer,
    block_tokens,
    char_wb_ngrams,
    fit_block,
    shape,
    word_ngrams,
)
from news_reader_newsletter_model.train import Sender, fit_featurizer
from sklearn.feature_extraction.text import TfidfVectorizer


def test_whitespace_is_pythons_isspace_set() -> None:
    expected = "".join(chr(c) for c in range(0x110000) if chr(c).isspace())
    assert WHITESPACE == expected


def test_char_wb_matches_scikit_learn_analyzer() -> None:
    texts = ["Hello  World", "a bc  déf", "x", "The Morning Ledger hello", "🌊 wave"]
    for low, high in ((2, 4), (3, 5)):
        analyzer = TfidfVectorizer(analyzer="char_wb", ngram_range=(low, high)).build_analyzer()
        for t in texts:
            assert char_wb_ngrams(t, low, high) == analyzer(t)


def test_word_ngrams_match_scikit_learn_analyzer() -> None:
    analyzer = TfidfVectorizer(ngram_range=(1, 2)).build_analyzer()
    for t in ["Issue #12: city budgets, explained", "a b cd", "Ünter den_Linden 2026", ""]:
        assert word_ngrams(t) == analyzer(t)


def test_email_parts() -> None:
    e = Email("N", "News.Letter@Mail.Example.COM")
    assert (e.local_part, e.domain) == ("news.letter", "mail.example.com")
    assert Email("N", "no-at-sign").domain == ""


def test_shape_counts() -> None:
    e = Email("Hello World", "no-reply42@email.substack.com", "s", "", "x" * (BODY_MAX + 10))
    values = dict(zip(SHAPE_NAMES, shape(e), strict=True))
    assert values["lp_len"] == 10
    assert values["lp_digits"] == 2
    assert values["lp_noreply"] == 1
    assert values["dom_depth"] == 2
    assert values["dom_sub"] == 1
    assert values["dom_substack"] == 1
    assert values["name_words"] == 2
    assert values["name_eq_lp"] == 0
    assert values["body_len"] == BODY_MAX
    assert values["has_text"] == 1
    bare = dict(zip(SHAPE_NAMES, shape(Email("abc", "abc@x.org")), strict=True))
    assert bare["name_eq_lp"] == 1
    assert bare["has_text"] == 0
    link = dict(zip(SHAPE_NAMES, shape(Email("", "a@b.c", body="http x UNSUBSCRIBE")), strict=True))
    assert (link["body_links"], link["body_unsub"]) == (1, 1)


def test_block_tokens_use_name_local_part_domain_and_text() -> None:
    t = block_tokens(Email("Ab", "cd@ef.org", "Subject here", "snip pet", "body"))
    assert " ab " in t["name"] and " cd " in t["name"]
    assert " ef" in t["domain"]
    assert "subject here" in t["text"]


def test_fit_block_matches_scikit_learn_idf() -> None:
    docs = ["red fish blue fish", "one fish two fish", "red one", "blue blue sky"]
    reference = TfidfVectorizer(min_df=2, sublinear_tf=True).fit(docs)
    block = fit_block("text", [word_ngrams(d) for d in docs])
    assert list(block.terms) == list(reference.get_feature_names_out())
    assert block.idf == pytest.approx(tuple(reference.idf_), abs=1e-12)


def test_fit_block_caps_terms_by_count_then_name() -> None:
    block = fit_block("text", [["a", "b", "c"], ["a", "b", "c"], ["a"]], max_terms=2)
    assert block.terms == ("a", "b")
    assert fit_block("text", [["a"], ["a"]], max_terms=5).terms == ("a",)


def test_vector_matches_scikit_learn_tfidf(senders: list[Sender]) -> None:
    featurizer = fit_featurizer(senders)
    emails = [e for s in senders for e in s.emails]
    texts = [f"{e.subject} {e.snippet} {e.body}" for e in emails]
    reference = TfidfVectorizer(
        ngram_range=(1, 2), min_df=2, sublinear_tf=True, max_features=3000
    ).fit(texts)
    text = featurizer.blocks[2]
    assert list(text.terms) == list(reference.get_feature_names_out())
    offset = len(SHAPE_NAMES) + len(featurizer.blocks[0].terms) + len(featurizer.blocks[1].terms)
    for e, t in zip(emails, texts, strict=True):
        ours = {k - offset: v for k, v in featurizer.vector(e).items() if k >= offset}
        row = reference.transform([t]).tocoo()
        theirs = dict(zip(row.col.tolist(), row.data.tolist(), strict=True))
        assert ours.keys() == theirs.keys()
        for k, v in ours.items():
            assert math.isclose(v, theirs[k], abs_tol=1e-12)


def test_vector_leaves_out_zeros_and_unknown_terms() -> None:
    featurizer = Featurizer((fit_block("name", []), fit_block("domain", []), fit_block("text", [])))
    v = featurizer.vector(Email("", "a@b"))
    assert featurizer.width == len(SHAPE_NAMES)
    assert all(value != 0.0 for value in v.values())
