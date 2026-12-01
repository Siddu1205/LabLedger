import os
import sys
from pathlib import Path

os.environ["LABLEDGER_SKIP_SEED"] = "1"

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.database import Base, get_db
from app.core.security import hash_password
from app.models.enums import EquipmentCondition, EquipmentStatus, UserRole
from app.models.models import Equipment, Laboratory, User
from main import app


@pytest.fixture()
def db_session():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()
        Base.metadata.drop_all(bind=engine)


@pytest.fixture()
def client(db_session):
    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture()
def seeded_entities(db_session):
    admin = User(
        full_name="Test Admin",
        email="admin@test.edu.in",
        password_hash=hash_password("AdminPass123"),
        role=UserRole.ADMIN.value,
        department="Admin",
    )
    staff = User(
        full_name="Test Staff",
        email="staff@test.edu.in",
        password_hash=hash_password("StaffPass123"),
        role=UserRole.STAFF.value,
        department="ECE",
    )
    student = User(
        full_name="Test Student",
        email="student@test.edu.in",
        password_hash=hash_password("StudentPass123"),
        role=UserRole.STUDENT.value,
        department="CSE",
        roll_or_employee_id="22CSE001",
    )
    db_session.add_all([admin, staff, student])
    db_session.flush()

    lab = Laboratory(
        name="VLSI Lab",
        code="ECE-101",
        department="ECE",
        building="Block B",
        floor="1st Floor",
        room_number="B-101",
    )
    db_session.add(lab)
    db_session.flush()

    eq = Equipment(
        asset_id="ASSET-9001",
        name="Digital Oscilloscope",
        category="Oscilloscope",
        manufacturer="Tektronix",
        model_number="TBS1052C",
        laboratory_id=lab.id,
        location_detail="Bench 1",
        condition=EquipmentCondition.GOOD.value,
        status=EquipmentStatus.OPERATIONAL.value,
    )
    db_session.add(eq)
    db_session.commit()

    return {"admin": admin, "staff": staff, "student": student, "lab": lab, "equipment": eq}
