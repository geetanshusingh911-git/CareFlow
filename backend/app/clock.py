from datetime import datetime, timezone
from typing import Callable


class Clock:
    """Injectable clock for deterministic date/time testing."""

    def __init__(self, now_fn: Callable[[], datetime] | None = None) -> None:
        self._now_fn = now_fn or (lambda: datetime.now(timezone.utc))

    def now_utc(self) -> datetime:
        current = self._now_fn()
        if current.tzinfo is None:
            return current.replace(tzinfo=timezone.utc)
        return current.astimezone(timezone.utc)


def get_clock() -> Clock:
    """FastAPI dependency returning the default UTC clock."""
    return Clock()
