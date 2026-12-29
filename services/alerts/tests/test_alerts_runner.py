"""One pass of the alerts worker (research R3, R4, R8)."""

from alerts_fakes import NOW, SECRET, VAPID, FakeAlertsStore, ScriptedSender, device, settings
from news_reader_alerts.message import trends_alert, unread_alert
from news_reader_alerts.runner import Report, run_pass
from news_reader_alerts.senders import Outcome, Result
from news_reader_alerts.store import Due


async def run(store: FakeAlertsStore, senders: dict[str, ScriptedSender], **kw: object) -> Report:
    return await run_pass(settings(), store, senders, now=lambda: NOW, **kw)  # type: ignore[arg-type]


def only_run(store: FakeAlertsStore) -> object:
    (only,) = store.runs.values()
    return only


async def test_a_due_reader_gets_one_alert_per_device_and_is_recorded_once() -> None:
    store = FakeAlertsStore(
        [Due("o1", 3, True)], [device(1), device(2, platform="android"), device(3, owner="o2")]
    )
    web, android = ScriptedSender(), ScriptedSender()
    report = await run(store, {"web": web, "android": android})
    assert web.calls == [("d1", unread_alert(3, True))]
    assert android.calls == [("d2", unread_alert(3, True))]
    assert store.target_calls == [["o1"], []]
    assert store.recorded == [("o1", 3, NOW)]
    assert (report.due, report.sent, report.recorded) == (1, 2, 1)
    run_row = only_run(store)
    assert run_row.status == "success"  # type: ignore[attr-defined]
    assert run_row.summary.items_seen == 1 and run_row.summary.items_written == 2  # type: ignore[attr-defined]
    assert run_row.summary.error_summary is None  # type: ignore[attr-defined]
    assert (
        report.render()
        == "alerts: 1 due, 1 recorded, 2 sent, 0 devices gone, 0 to retry, 0 skipped"
    )


async def test_a_gone_device_is_marked_and_a_failed_send_is_not_recorded() -> None:
    store = FakeAlertsStore([Due("o1", 2, False)], [device(1), device(2)])
    web = ScriptedSender(
        Result(Outcome.GONE, "web push 410"), Result(Outcome.RETRY, "web push 500")
    )
    report = await run(store, {"web": web})
    assert store.failed == [("d1", NOW)]
    assert store.recorded == []
    assert (report.gone, report.retry, report.recorded) == (1, 1, 0)
    assert only_run(store).summary.error_summary == "web: web push 500"  # type: ignore[attr-defined]


async def test_a_reader_with_only_the_desktop_app_is_recorded_without_sending() -> None:
    store = FakeAlertsStore([Due("o1", 5, True)], [])
    report = await run(store, {})
    assert store.recorded == [("o1", 5, NOW)]
    assert report.sent == 0 and report.recorded == 1


async def test_a_platform_without_a_sender_is_skipped_and_waits() -> None:
    store = FakeAlertsStore([Due("o1", 1, False)], [device(1, platform="android")])
    report = await run(store, {"web": ScriptedSender()}, notices=("Android alerts are off",))
    assert report.skipped == 1 and store.recorded == []
    assert only_run(store).summary.error_summary == "Android alerts are off"  # type: ignore[attr-defined]


async def test_no_one_due_is_a_quiet_success() -> None:
    store = FakeAlertsStore()
    report = await run(store, {})
    assert report.render().startswith("alerts: 0 due")
    assert store.target_calls == [[], []]


async def test_a_database_failure_aborts_with_one_error_and_a_failed_run() -> None:
    store = FakeAlertsStore([Due("o1", 1, False)])
    store.fail_on.add("due")
    report = await run(store, {})
    assert report.aborted == "StorageError"
    assert "aborted: StorageError" in report.render()
    assert len(store.errors) == 1
    run_row = only_run(store)
    assert run_row.status == "error"  # type: ignore[attr-defined]
    assert run_row.summary.error_summary == "aborted: StorageError"  # type: ignore[attr-defined]


async def test_secrets_never_reach_the_run_summary() -> None:
    store = FakeAlertsStore([Due("o1", 1, False)], [device(1)])
    web = ScriptedSender(Result(Outcome.RETRY, f"key {VAPID} and {SECRET}"))
    await run(store, {"web": web}, secrets=(VAPID,))
    text = only_run(store).summary.error_summary  # type: ignore[attr-defined]
    assert VAPID not in text and SECRET not in text and "[redacted]" in text


async def test_a_run_that_cannot_start_reports_without_finishing() -> None:
    store = FakeAlertsStore()
    store.fail_on.add("create_run")
    report = await run(store, {})
    assert report.aborted == "StorageError"
    assert store.runs == {}


async def test_a_run_that_cannot_finish_is_reported() -> None:
    store = FakeAlertsStore()
    store.fail_on.add("finish_run")
    report = await run(store, {})
    assert report.aborted == "StorageError"
    assert len(store.errors) == 1


async def test_a_finish_failure_keeps_the_first_abort_reason() -> None:
    store = FakeAlertsStore([Due("o1", 1, False)])
    store.fail_on.update({"targets", "finish_run"})
    report = await run(store, {})
    assert report.aborted == "StorageError"


async def test_administrators_are_told_once_that_trending_stories_stopped() -> None:
    store = FakeAlertsStore([], [device(1, owner="a1"), device(2, owner="a2")])
    store.admins = ["a1", "a2", "desktop-only"]
    web = ScriptedSender(Result(Outcome.SENT), Result(Outcome.RETRY, "web push 500"))
    report = await run(store, {"web": web})
    assert web.calls == [("d1", trends_alert()), ("d2", trends_alert())]
    assert store.recorded == [], "a reader's own alert is not used up"
    assert store.admins_told == [NOW]
    assert ", 2 administrators told about trending stories" in report.render()


async def test_an_outage_no_administrator_heard_of_is_sent_again() -> None:
    store = FakeAlertsStore([], [device(1, owner="a1")])
    store.admins = ["a1"]
    await run(store, {"web": ScriptedSender(Result(Outcome.RETRY, "web push 500"))})
    assert store.admins_told == []
