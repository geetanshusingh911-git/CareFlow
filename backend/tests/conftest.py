from collections.abc import Generator
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from app.clock import Clock, get_clock
from app.database import _enable_sqlite_foreign_keys, get_db
from app.main import app


class MutableClock(Clock):
    """Controllable UTC clock for deterministic time-based tests."""

    def __init__(self, initial: datetime) -> None:
        self._current = initial.astimezone(timezone.utc)
        super().__init__(now_fn=lambda: self._current)

    def advance(self, **kwargs) -> datetime:
        self._current = self._current + timedelta(**kwargs)
        return self._current

    def set_time(self, dt: datetime) -> datetime:
        self._current = dt.astimezone(timezone.utc)
        return self._current


@pytest.fixture()
def test_clock() -> MutableClock:
    # 2026-12-15 09:00:00+05:30 == 2026-12-15 03:30:00Z
    return MutableClock(datetime(2026, 12, 15, 3, 30, 0, tzinfo=timezone.utc))


@pytest.fixture()
def db_session_factory(tmp_path: Path):
    db_file = tmp_path / "test_hospital.db"
    db_url = f"sqlite:///{db_file.as_posix()}"

    backend_dir = Path(__file__).resolve().parents[1]
    alembic_cfg = Config(str(backend_dir / "alembic.ini"))
    alembic_cfg.set_main_option("script_location", str(backend_dir / "alembic"))
    alembic_cfg.set_main_option("sqlalchemy.url", db_url)
    command.upgrade(alembic_cfg, "head")

    engine = create_engine(db_url, connect_args={"check_same_thread": False}, future=True)
    event.listen(engine, "connect", _enable_sqlite_foreign_keys)
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, class_=Session)

    try:
        yield TestingSessionLocal
    finally:
        engine.dispose()


@pytest.fixture()
def client(db_session_factory, test_clock: MutableClock) -> Generator[TestClient, None, None]:
    def override_get_db() -> Generator[Session, None, None]:
        db = db_session_factory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_clock] = lambda: test_clock
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()
