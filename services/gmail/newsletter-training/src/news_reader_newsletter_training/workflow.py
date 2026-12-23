"""The hosted job: a Render Workflow with one task, started by hand in Render's dashboard.

A workflow has no schedule, so it only runs when someone presses Run Task and types the inputs:
``["trial"]``, ``["full"]`` or ``["retrain", "<run>"]`` (contracts/cli-and-job.md).
"""

from __future__ import annotations

import os

from render import Retry, TaskContext, Workflows

from .cli import hosted, summary

__all__ = ["app", "train"]

app = Workflows()


# Render retries a failed task three times unless told not to. A failure here waits for a person.
@app.task(
    name="train",
    retry=Retry(max_retries=0, wait_duration_ms=1000),
    timeout_seconds=12 * 60 * 60,
)
def train(ctx: TaskContext, mode: str, run: str = "") -> str:
    """``mode`` has no default, so a start without a choice fails and costs nothing."""
    text = summary(hosted(mode, run, os.environ))
    print(text, flush=True)
    return text


if __name__ == "__main__":  # pragma: no cover
    app.start()
