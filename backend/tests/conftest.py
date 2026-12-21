import os
import tempfile
from pathlib import Path

# Configure the test environment BEFORE importing the application modules.
_TEST_DB = Path(tempfile.gettempdir()) / "riverwatch_pytest.db"
if _TEST_DB.exists():
    _TEST_DB.unlink()

os.environ["RIVERWATCH_DATABASE_URL"] = f"sqlite:///{_TEST_DB.as_posix()}"
os.environ["RIVERWATCH_SIM_AUTOSTART"] = "false"
os.environ["RIVERWATCH_OFFLINE_AFTER_SECONDS"] = "900"
os.environ["RIVERWATCH_PERSISTENCE_BAD_READINGS"] = "3"
os.environ["RIVERWATCH_PERSISTENCE_GOOD_READINGS"] = "5"

import pytest
from fastapi.testclient import TestClient

from app.db.database import SessionLocal
from app.main import app
from app.services.ingestion import reset_data


@pytest.fixture()
def client():
    with TestClient(app) as test_client:
        with SessionLocal() as db:
            reset_data(db)
        yield test_client
