"""The alerts worker's own settings (research R10). Values are never logged; only names are."""

from __future__ import annotations

import json
from collections.abc import Mapping
from dataclasses import dataclass, field
from typing import Any

__all__ = ["AlertsSettings"]


@dataclass(frozen=True)
class AlertsSettings:
    """Web Push needs `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT`; Firebase needs
    `FCM_SERVICE_ACCOUNT_JSON`. A sender whose settings are missing or unreadable is off, and the
    reason names the variable."""

    vapid_private_key: str | None = field(repr=False, default=None)
    vapid_subject: str | None = None
    fcm_account: Mapping[str, Any] | None = field(repr=False, default=None)
    problems: tuple[str, ...] = ()

    @classmethod
    def from_env(cls, env: Mapping[str, str]) -> AlertsSettings:
        problems: list[str] = []
        key = env.get("VAPID_PRIVATE_KEY", "").strip() or None
        subject = env.get("VAPID_SUBJECT", "").strip() or None
        if key is None or subject is None:
            problems.append("Web Push is off: set VAPID_PRIVATE_KEY and VAPID_SUBJECT")
        elif not subject.startswith(("mailto:", "https://")):
            problems.append("Web Push is off: VAPID_SUBJECT must start with mailto: or https://")
            key = None
        account: Mapping[str, Any] | None = None
        raw = env.get("FCM_SERVICE_ACCOUNT_JSON", "").strip()
        if not raw:
            problems.append("Android alerts are off: set FCM_SERVICE_ACCOUNT_JSON")
        else:
            try:
                parsed = json.loads(raw)
            except ValueError:
                parsed = None
            if isinstance(parsed, dict) and parsed.get("project_id") and parsed.get("client_email"):
                account = parsed
            else:
                problems.append(
                    "Android alerts are off: FCM_SERVICE_ACCOUNT_JSON is not a service account key"
                )
        return cls(key, subject if key else None, account, tuple(problems))

    @property
    def web_push(self) -> bool:
        return self.vapid_private_key is not None

    @property
    def fcm(self) -> bool:
        return self.fcm_account is not None

    def secrets(self) -> list[str]:
        values = [self.vapid_private_key or ""]
        if self.fcm_account:
            values.append(str(self.fcm_account.get("private_key", "")))
        return [value for value in values if value]
