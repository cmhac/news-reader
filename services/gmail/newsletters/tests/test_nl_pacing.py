"""The per-reader quota pacer (spec 022, research D2-D4)."""

from __future__ import annotations

import random

import pytest
from gmail_fakes import TickClock
from news_reader_gmail_newsletters.pacing import COSTS, Pacer, PacingDeadline


def test_costs_match_googles_quota_page() -> None:
    # Spec 022 reads; spec 040 adds the label and modify calls (quota page, Dec 11, 2026).
    assert COSTS == {
        "profile": 1,
        "history": 2,
        "list": 5,
        "message": 60,
        "message_labels": 20,  # spec 091: format=minimal (quota page, Dec 16, 2026)
        "attachment": 20,
        "labels": 1,
        "label_create": 5,
        "modify": 5,
        "batch_modify": 50,
    }


async def test_no_wait_under_budget() -> None:
    clock = TickClock()
    pacer = clock.pacer(budget=100)
    for _ in range(5):
        await pacer.charge(20)
    assert clock.sleeps == []
    assert pacer.units_spent == 100
    assert pacer.seconds_waited == 0


async def test_waits_only_until_the_oldest_entry_ages_out() -> None:
    clock = TickClock()
    pacer = clock.pacer(budget=100)
    await pacer.charge(60)
    clock.now += 10
    await pacer.charge(40)
    clock.now += 5
    await pacer.charge(30)  # needs the first 60 units to age out, 45 s from now
    assert clock.sleeps == [45]
    assert pacer.seconds_waited == 45
    assert pacer.units_spent == 130


async def test_never_more_than_the_budget_in_any_rolling_minute() -> None:
    clock = TickClock()
    pacer = clock.pacer(budget=5000, deadline=100_000)
    rng = random.Random(22)
    spent: list[tuple[float, int]] = []
    for _ in range(2000):
        cost = rng.choice(list(COSTS.values()))
        await pacer.charge(cost)
        spent.append((clock(), cost))
        clock.now += rng.choice([0, 0, 0.01, 0.5])
    for at, _ in spent:
        assert sum(u for t, u in spent if at - 60 < t <= at) <= 5000
    assert pacer.units_spent == sum(u for _, u in spent)


async def test_a_wait_past_the_deadline_raises_instead() -> None:
    clock = TickClock()
    pacer = clock.pacer(budget=100, deadline=30)
    await pacer.charge(100)
    with pytest.raises(PacingDeadline):
        await pacer.charge(1)
    assert clock.sleeps == []


async def test_pause_follows_the_deadline_rule() -> None:
    clock = TickClock()
    pacer = clock.pacer(deadline=90)
    await pacer.pause(60)
    assert pacer.seconds_waited == 60
    with pytest.raises(PacingDeadline):
        await pacer.pause(60)
    assert clock.sleeps == [60]


def test_defaults_use_the_real_clock() -> None:
    pacer = Pacer(5000, 0.0)
    assert pacer.budget == 5000 and pacer.units_spent == 0
