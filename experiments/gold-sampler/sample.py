"""One-off, read-only sampler for the newsletter classifier experiment (Dec 17, 2026).

NOT APP CODE. Lives only on a throwaway branch and is never merged. It runs once as a temporary Render
cron job with the dev environment group, then the job is deleted.

For every row in newsletter_senders (both readers, every status) it reads up to 3 of the newest
emails from that sender in the reader's Gmail and prints them, encrypted, to the job log:

- Read-only: only GET calls to Gmail (messages.list, messages.get). Nothing is marked read,
  labelled, moved or deleted.
- Never Spam or Trash: the search excludes them and any message carrying SPAM or TRASH is dropped.
- Nothing is written to the database or to storage. The output is zlib-compressed, encrypted with
  SAMPLER_KEY (SHA-256 counter-mode keystream + HMAC-SHA256 tag) and printed as numbered chunks,
  so the log only ever holds ciphertext. Plain log lines carry counts, never mail content.
"""

from __future__ import annotations

import asyncio
import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import sys
import zlib
from email.utils import parseaddr
from typing import Any

import httpx
from lxml import html as lxml_html
from news_reader_google_access.exchange import GoogleAccessExchange

PACE = 0.4  # seconds between Gmail calls, well under the per-user quota
GMAIL = "https://gmail.googleapis.com/gmail/v1/users/me"
PER_SENDER = 3
CANDIDATES = 8
BODY_CHARS = 3000
CHUNK = 900
HEADERS = {
    "list-unsubscribe",
    "list-unsubscribe-post",
    "list-id",
    "list-post",
    "precedence",
    "auto-submitted",
    "x-mailer",
    "feedback-id",
    "x-campaign",
    "x-mc-user",
    "x-sg-eid",
    "x-ses-outgoing",
    "return-path",
    "reply-to",
    "content-type",
    "x-auto-response-suppress",
}


def log(message: str) -> None:
    print(f"gold-sampler: {message}", flush=True)


def keystream(key: bytes, nonce: bytes, length: int) -> bytes:
    out = bytearray()
    counter = 0
    while len(out) < length:
        out += hashlib.sha256(key + nonce + counter.to_bytes(8, "big")).digest()
        counter += 1
    return bytes(out[:length])


def encrypt(key: bytes, plain: bytes) -> bytes:
    nonce = secrets.token_bytes(16)
    enc_key = hashlib.sha256(b"enc" + key).digest()
    mac_key = hashlib.sha256(b"mac" + key).digest()
    body = bytes(a ^ b for a, b in zip(plain, keystream(enc_key, nonce, len(plain)), strict=True))
    tag = hmac.new(mac_key, nonce + body, hashlib.sha256).digest()
    return nonce + tag + body


def b64url(data: str) -> bytes:
    return base64.urlsafe_b64decode(data + "=" * (-len(data) % 4))


def walk(part: dict[str, Any], plain: list[str], htmls: list[str]) -> None:
    mime = part.get("mimeType", "")
    data = part.get("body", {}).get("data")
    if data and mime == "text/plain":
        plain.append(b64url(data).decode("utf-8", "replace"))
    elif data and mime == "text/html":
        htmls.append(b64url(data).decode("utf-8", "replace"))
    for child in part.get("parts", []) or []:
        walk(child, plain, htmls)


def html_text(raw: str) -> str:
    try:
        doc = lxml_html.fromstring(raw)
        for bad in doc.xpath("//style|//script|//head"):
            bad.drop_tree()
        text = doc.text_content()
    except Exception:  # noqa: BLE001 - malformed mail; fall back to a crude strip
        text = re.sub(r"<[^>]+>", " ", raw)
    return re.sub(r"\s+", " ", text).strip()


def norm(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "", name.lower().replace("’", "'"))


class Gmail:
    def __init__(self, client: httpx.AsyncClient, token: str) -> None:
        self.client = client
        self.headers = {"Authorization": f"Bearer {token}"}
        self.calls = 0
        self.backoffs = 0

    async def get(self, path: str, params: dict[str, str]) -> dict[str, Any] | None:
        for attempt in range(8):
            self.calls += 1
            await asyncio.sleep(PACE)
            response = await self.client.get(f"{GMAIL}{path}", params=params, headers=self.headers)
            if response.status_code in (403, 429, 500, 502, 503):
                reason = error_reason(response)
                retryable = response.status_code != 403 or "rate" in reason.lower()
                self.backoffs += 1
                log(f"gmail {response.status_code} {reason} (attempt {attempt + 1})")
                if not retryable:
                    response.raise_for_status()
                await asyncio.sleep(min(15 * (attempt + 1), 90))
                continue
            if response.status_code == 404:
                return None
            if response.status_code >= 400:
                log(f"gmail {response.status_code} {error_reason(response)}")
            response.raise_for_status()
            return dict(response.json())
        raise RuntimeError("gmail retries exhausted")


def error_reason(response: httpx.Response) -> str:
    """Google's machine-readable error reason only (never message content)."""
    try:
        errors = response.json().get("error", {}).get("errors", [])
        return str(errors[0].get("reason", "")) if errors else ""
    except Exception:  # noqa: BLE001
        return ""


async def sample_sender(gmail: Gmail, sender: dict[str, Any], shared: bool) -> list[dict[str, Any]]:
    query = f"from:{sender['address']} -in:spam -in:trash"
    listing = await gmail.get("/messages", {"q": query, "maxResults": str(CANDIDATES)})
    ids = [m["id"] for m in (listing or {}).get("messages", [])]
    want = norm(sender.get("display_name") or "")
    picked: list[dict[str, Any]] = []
    for message_id in ids:
        if len(picked) >= PER_SENDER:
            break
        msg = await gmail.get(f"/messages/{message_id}", {"format": "full"})
        if msg is None:
            continue
        labels = msg.get("labelIds", []) or []
        if "SPAM" in labels or "TRASH" in labels:
            continue
        payload = msg.get("payload", {})
        heads = {h["name"].lower(): h["value"] for h in payload.get("headers", [])}
        from_name, from_addr = parseaddr(heads.get("from", ""))
        if from_addr.lower() != sender["address"].lower():
            continue
        name_match = norm(from_name) == want
        if shared and want and not name_match:
            continue
        plain: list[str] = []
        htmls: list[str] = []
        walk(payload, plain, htmls)
        picked.append(
            {
                "subject": heads.get("subject", ""),
                "from_name": from_name,
                "date": heads.get("date", ""),
                "internal_date": msg.get("internalDate"),
                "label_ids": labels,
                "snippet": msg.get("snippet", ""),
                "headers": {k: v[:500] for k, v in heads.items() if k in HEADERS},
                "has_html": bool(htmls),
                "has_plain": bool(plain),
                "size_estimate": msg.get("sizeEstimate"),
                "plain_text": re.sub(r"\s+", " ", "\n".join(plain)).strip()[:BODY_CHARS],
                "html_text": html_text(htmls[0])[:BODY_CHARS] if htmls else "",
                "name_match": name_match,
            }
        )
    return picked


async def main() -> int:
    key_hex = os.environ.get("SAMPLER_KEY", "")
    if len(key_hex) != 64:
        log("SAMPLER_KEY must be 64 hex characters; nothing read")
        return 2
    key = bytes.fromhex(key_hex)
    base = os.environ["SUPABASE_URL"].rstrip("/")
    service = os.environ["SUPABASE_SECRET_KEY"]
    db_headers = {"apikey": service, "Authorization": f"Bearer {service}"}
    exchange = GoogleAccessExchange.from_env()
    results: list[dict[str, Any]] = []
    async with httpx.AsyncClient(timeout=30) as client:
        response = await client.get(
            f"{base}/rest/v1/newsletter_senders",
            params={"select": "id,owner_id,address,display_name,status"},
            headers=db_headers,
        )
        response.raise_for_status()
        senders = list(response.json())
        log(f"{len(senders)} sender rows")
        per_owner: dict[str, list[dict[str, Any]]] = {}
        for row in senders:
            per_owner.setdefault(row["owner_id"], []).append(row)
        for owner, rows in per_owner.items():
            counts: dict[str, int] = {}
            for row in rows:
                counts[row["address"].lower()] = counts.get(row["address"].lower(), 0) + 1
            try:
                gmail = Gmail(client, await exchange.access_token(owner))
            except Exception as error:  # noqa: BLE001 - report the kind, never the token
                log(f"owner {owner[:8]}: token exchange failed ({type(error).__name__})")
                continue
            got = 0
            for i, row in enumerate(rows, 1):
                try:
                    msgs = await sample_sender(gmail, row, counts[row["address"].lower()] > 1)
                except Exception as error:  # noqa: BLE001
                    log(f"owner {owner[:8]} row {i}: failed ({type(error).__name__})")
                    msgs = []
                got += bool(msgs)
                results.append({"sender_id": row["id"], "messages": msgs})
                if i % 25 == 0:
                    log(
                        f"owner {owner[:8]}: {i}/{len(rows)} senders, {got} with mail, {gmail.calls} calls"
                    )
            log(
                f"owner {owner[:8]}: done, {got}/{len(rows)} senders with mail, {gmail.calls} calls"
            )
    await exchange.close()
    blob = base64.b64encode(encrypt(key, zlib.compress(json.dumps(results).encode(), 9))).decode()
    chunks = [blob[i : i + CHUNK] for i in range(0, len(blob), CHUNK)]
    digest = hashlib.sha256(blob.encode()).hexdigest()[:16]
    log(f"output {len(blob)} chars in {len(chunks)} chunks, sha {digest}")
    for n, chunk in enumerate(chunks):
        print(f"GOLDSAMPLE {n:05d}/{len(chunks):05d} {chunk}", flush=True)
    log("finished")
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
