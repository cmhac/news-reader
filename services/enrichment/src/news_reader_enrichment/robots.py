"""robots.txt rules, fetched once per origin per run and cached in memory."""

from __future__ import annotations

from urllib.parse import urlsplit
from urllib.robotparser import RobotFileParser

import httpx

from .fetch import read_capped
from .throttle import DomainThrottle


class RobotsCache:
    def __init__(
        self, client: httpx.AsyncClient, throttle: DomainThrottle, user_agent: str
    ) -> None:
        self._client = client
        self._throttle = throttle
        self._agent = user_agent.split("/")[0].split(" ")[0] or "*"
        self._rules: dict[str, RobotFileParser | None] = {}

    async def allowed(self, url: str) -> bool:
        """True when robots rules allow `url`. Raises TemporaryFetchError when robots.txt is unreachable."""
        parts = urlsplit(url)
        origin = f"{parts.scheme}://{parts.netloc.lower()}"
        if origin not in self._rules:
            await self._throttle.wait(parts.netloc.lower())
            page = await read_capped(self._client, f"{origin}/robots.txt", require_html=False)
            if page.status >= 400:
                self._rules[origin] = None  # no robots file: everything allowed
            else:
                parsed = RobotFileParser()
                parsed.parse(page.text.splitlines())
                self._rules[origin] = parsed
        rules = self._rules[origin]
        return True if rules is None else rules.can_fetch(self._agent, url)
