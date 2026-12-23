from __future__ import annotations

import asyncio
import contextlib
import inspect
from collections.abc import Mapping
from pathlib import Path
from typing import Any, cast

import pytest
import yaml
from news_reader_newsletter_training import workflow
from news_reader_newsletter_training.job import Result, Stopped
from render.workflows.executor import TaskExecutor

ROOT = Path(__file__).parents[4]


def _task() -> Any:
    (name,) = workflow.app._registry.get_task_names()
    assert name == "train"
    return workflow.app._registry.get_task(name)


def test_a_failure_is_never_retried_and_a_full_run_has_time() -> None:
    options = _task().options
    assert options.retry.max_retries == 0
    assert options.timeout_seconds == 12 * 60 * 60


def test_a_start_without_a_choice_does_nothing() -> None:
    mode = inspect.signature(_task().func).parameters["mode"]
    assert mode.default is inspect.Parameter.empty


class FakeRender:
    def __init__(self) -> None:
        self.sent: list[Any] = []

    async def post_callback(self, request: Any) -> None:
        self.sent.append(request)


async def _start(inputs: list[str]) -> Any:
    server = FakeRender()
    executor = TaskExecutor(workflow.app._registry, cast(Any, server))
    with contextlib.suppress(Stopped, TypeError):
        await executor.execute("train", inputs)
    (sent,) = server.sent
    return sent


def test_the_inputs_typed_in_render_reach_the_job(monkeypatch: pytest.MonkeyPatch) -> None:
    asked: list[tuple[str, str]] = []

    def hosted(mode: str, run: str, env: Mapping[str, str]) -> Result:
        asked.append((mode, run))
        if mode == "full":
            raise Stopped("already made")
        return Result("retrain-1", False, "Not cleared.", 0.0)

    monkeypatch.setattr(workflow, "hosted", hosted)
    done = asyncio.run(_start(["retrain", "full-1"]))
    assert done.result == "run retrain-1: $0.00. Not cleared."
    assert asyncio.run(_start(["full"])).error == "already made"
    asyncio.run(_start([]))
    assert asked == [("retrain", "full-1"), ("full", "")]


def test_render_has_no_schedule_for_the_training_job() -> None:
    """Chris, Dec 22 2026: this job never starts by itself, not even once a year."""
    blueprint = yaml.safe_load((ROOT / "render.yaml").read_text())
    services = [
        s for p in blueprint["projects"] for e in p["environments"] for s in e.get("services", [])
    ]
    (job,) = [s for s in services if "newsletter-training" in s["buildCommand"]]
    assert job["type"] == "workflow" and "schedule" not in job
    assert job["startCommand"].endswith("-m news_reader_newsletter_training.workflow")
