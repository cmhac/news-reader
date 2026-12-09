"""Configuration from the environment. Errors name variables, never values."""

from __future__ import annotations

import os
from collections.abc import Mapping
from dataclasses import dataclass, field

from news_reader_worker_core.settings import SettingsError, WorkerSettings

__all__ = ["GoogleSettings", "SettingsError"]


@dataclass(frozen=True)
class GoogleSettings:
    supabase_url: str = field(repr=False)
    service_key: str = field(repr=False)
    client_id: str = field(repr=False)
    client_secret: str = field(repr=False)

    @classmethod
    def from_env(cls, env: Mapping[str, str] | None = None) -> GoogleSettings:
        source = os.environ if env is None else env
        missing: list[str] = []
        try:
            worker = WorkerSettings.from_env(source)
        except SettingsError as error:
            missing.extend(error.names)
            worker = None
        for name in ("GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"):
            if not source.get(name):
                missing.append(name)
        if missing or worker is None:
            raise SettingsError(sorted(set(missing)))
        return cls(
            supabase_url=worker.supabase_url,
            service_key=worker.service_key,
            client_id=source["GOOGLE_CLIENT_ID"],
            client_secret=source["GOOGLE_CLIENT_SECRET"],
        )

    def secrets(self) -> list[str]:
        return [self.service_key, self.client_id, self.client_secret]
