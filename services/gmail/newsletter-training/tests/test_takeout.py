from __future__ import annotations

import json
import mailbox
import socket
import stat
from collections.abc import Callable
from datetime import UTC, datetime
from email.message import EmailMessage, Message
from pathlib import Path

import pytest
from news_reader_newsletter_training import takeout, testlist
from news_reader_newsletter_training.cli import main
from news_reader_newsletter_training.takeout import TakeoutError, collect

SINCE = datetime(2026, 1, 1, tzinfo=UTC)


def mail(
    sender: str = "Ann <ann@letters.example>",
    subject: str = "Hello",
    text: str = "A story. View in browser",
    day: int = 1,
    labels: str = "Inbox,Unread",
    **headers: str,
) -> EmailMessage:
    m = EmailMessage()
    m["From"], m["Subject"], m["X-Gmail-Labels"] = sender, subject, labels
    m["Date"] = f"Mon, {day:02d} Jun 2026 10:00:00 +0000"
    for name, value in headers.items():
        m[name.replace("_", "-")] = value
    m.set_content(text)
    return m


@pytest.fixture(autouse=True)
def offline(monkeypatch: pytest.MonkeyPatch) -> None:
    def refuse(*args: object) -> None:
        raise AssertionError("the export script must never use the network")

    monkeypatch.setattr(socket.socket, "connect", refuse)


def test_the_apps_rules_choose_the_senders() -> None:
    scan = collect(
        [
            mail(),
            mail("Plain <p@friend.example>", text="See you at noon"),
            mail("Listed <l@list.example>", text="Notes", List_Id="<x.list.example>"),
            mail("Sub <a@substack.com>"),
            mail(labels="Spam"),
            mail(labels='"Trash",Newsletter'),
            mail("Ann <ann@letters.example>", labels="Sent"),
            mail("Labelled <x@shop.example>", text="Hi there", labels="Inbox,Newsletters"),
            mail("nobody"),
        ],
        SINCE,
    )
    assert {f.address for f in scan.senders.values()} == {"ann@letters.example", "l@list.example"}
    assert (scan.messages, scan.skipped, scan.unreadable, scan.unflagged) == (9, 3, 1, 2)
    assert len(scan.platform) == 1
    assert "2 senders to label" in takeout.describe(scan)


def test_html_and_long_subjects_are_read_as_the_app_reads_them() -> None:
    m = mail(subject="Café " * 30, text="")
    m.clear_content()
    m.set_content("<p>Big <b>story</b></p><style>x{}</style>\n<a>View online</a>", subtype="html")
    both = mail("Two <two@two.example>", text="Plain part. Read online")
    both.add_alternative("<p>HTML part</p>", subtype="html")
    scan = collect([m, both], SINCE)
    one, two = scan.senders.values()
    assert one.emails[0].body == "Big story View online" == one.emails[0].snippet
    assert one.emails[0].subject.startswith("Café Café") and "\n" not in one.emails[0].subject
    assert two.emails[0].body.startswith("Plain part")


def test_names_are_senders_and_only_the_newest_ten_stay() -> None:
    many = [
        mail(subject=f"Issue {d}", day=d, text="x" * 3000 + " view online") for d in range(1, 13)
    ]
    scan = collect([*many, mail("Bob <ann@letters.example>"), mail("BOB  <ann@letters.example>")], SINCE)  # fmt: skip
    ann, bob = scan.senders.values()
    assert ann.count == 12 and bob.count == 2
    assert [e.subject for e in ann.emails] == [f"Issue {d}" for d in range(12, 2, -1)]
    assert len(ann.emails[0].body) == 2000


def test_old_and_undated_mail_is_left_out() -> None:
    undated, zoneless = mail(), mail()
    del undated["Date"], zoneless["Date"]
    undated["Date"] = "someday"
    zoneless["Date"] = "Mon, 01 Jun 2026 10:00:00"
    assert collect([undated], SINCE).old == 1
    assert len(collect([zoneless], SINCE).senders) == 1


def test_a_message_with_an_attached_message_is_read() -> None:
    outer = mail()
    outer.add_attachment(mail("Other <o@o.example>"))
    assert [f.address for f in collect([outer], SINCE).senders.values()] == ["ann@letters.example"]
    odd = Message()
    odd["From"] = "A <a@a.example>"
    odd["Date"] = "Mon, 01 Jun 2026 10:00:00 +0000"
    odd["List-Id"] = "<a>"
    assert len(collect([odd], SINCE).senders) == 1


def answers(*replies: str) -> Callable[[str], str]:
    left = list(replies)
    return lambda prompt: left.pop(0)


def test_labels_survive_a_stop(tmp_path: Path) -> None:
    scan = collect([mail(f"S{i} <s{i}@s{i}.example>") for i in range(4)], SINCE)
    out = tmp_path / "list.json"
    shown: list[str] = []
    takeout.label(scan, out, answers("n", "what", "o", "b", "s", "q"), shown.append)
    assert any("Please answer" in s for s in shown)
    done = takeout.label(scan, out, answers("b", "b", "b", "o", "o", "n", "n"), shown.append)
    assert sorted(done.values()) == ["n", "n", "o", "o"]
    assert takeout.label(scan, out, answers(), shown.append) == done
    counts = takeout.save(scan, done, out, "2026-12-23")
    assert counts == {"newsletters": 2, "others": 2, "skipped": 0}
    assert sum(len(v) for v in testlist.parse(out.read_bytes()).values()) == 4
    assert stat.S_IMODE(out.stat().st_mode) == 0o600


def test_enough_is_said_once(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(takeout, "PLANNED", {True: (1, 0), False: (0, 1)})
    scan = collect([mail(f"S{i} <s{i}@s{i}.example>") for i in range(4)], SINCE)
    shown: list[str] = []
    takeout.label(scan, tmp_path / "l.json", answers("n", "o", "s", "q"), shown.append)
    assert sum("enough" in s for s in shown) == 1


def test_hidden_codes_never_reach_the_terminal(tmp_path: Path) -> None:
    scan = collect([mail(subject="Hi", text="Evil \x1b[2J text \u202e view online")], SINCE)
    shown: list[str] = []
    takeout.label(scan, tmp_path / "l.json", answers("q"), shown.append)
    assert "\x1b" not in shown[0] and "\u202e" not in shown[0] and "Evil" in shown[0]


def export(path: Path, messages: list[EmailMessage]) -> Path:
    box = mailbox.mbox(path)
    for m in messages:
        box.add(m)
    box.close()
    return path


def test_the_command(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    now = f"{datetime.now(UTC):%a, %d %b %Y %H:%M:%S +0000}"
    m = mail()
    del m["Date"]
    m["Date"] = now
    box, out = export(tmp_path / "All.mbox", [m]), tmp_path / "private" / "test-list.json"
    assert main(["takeout", str(box), "--out", str(out), "--count-only"]) == 0
    assert "1 senders to label" in capsys.readouterr().out and not out.exists()
    monkeypatch.setattr("builtins.input", answers("n"))
    assert main(["takeout", str(box), "--out", str(out)]) == 0
    assert "1 newsletters, 0 others, 0 skipped" in capsys.readouterr().out
    assert json.loads(out.read_bytes())["senders"][0]["address"] == "ann@letters.example"
    assert main(["takeout", str(tmp_path / "none.mbox"), "--out", str(out)]) == 1


def test_it_refuses_to_write_in_a_repo(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    (tmp_path / ".git").mkdir()
    out = tmp_path / "deep" / "er" / "list.json"
    with pytest.raises(TakeoutError, match="inside the git repository"):
        takeout.refuse_repo(out)
    assert main(["takeout", "x.mbox", "--out", str(out)]) == 1
    assert "Choose another place" in capsys.readouterr().err
