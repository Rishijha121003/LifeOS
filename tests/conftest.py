import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import app.models  # Register all ORM models with Base.metadata
from app.main import app
from app.db.base import Base
from app.db.session import get_db
from app.models.setting import Setting
from app.services.auth_service import ensure_local_dev_user, issue_token

SQLALCHEMY_TEST_DATABASE_URL = "sqlite:///:memory:"

engine = create_engine(
    SQLALCHEMY_TEST_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)


@event.listens_for(engine, "connect")
def _enable_sqlite_foreign_keys(dbapi_connection, _connection_record):
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db

_default_test_token: str = ""


@pytest.fixture
def db_session():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture(autouse=True)
def setup_database():
    global _default_test_token
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    owner = ensure_local_dev_user(db)
    _, _default_test_token = issue_token(db, owner, label="pytest-default")
    if (
        not db.query(Setting)
        .filter(Setting.owner_user_id == owner.id, Setting.key == "day_end_time")
        .first()
    ):
        db.add(Setting(owner_user_id=owner.id, key="day_end_time", value="23:00"))
        db.commit()
    db.close()
    yield
    Base.metadata.drop_all(bind=engine)


@pytest.fixture
def client():
    tc = TestClient(app)
    tc.headers.update({"Authorization": f"Bearer {_default_test_token}"})
    return tc


@pytest.fixture
def anon_client():
    return TestClient(app)
