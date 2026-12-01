from datetime import datetime, timezone
from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.enums import (
    EquipmentCondition,
    EquipmentStatus,
    ReportSeverity,
    ReportStatus,
    UserRole,
)


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(30), default=UserRole.STUDENT.value, nullable=False, index=True)
    department: Mapped[str | None] = mapped_column(String(120), nullable=True)
    roll_or_employee_id: Mapped[str | None] = mapped_column(String(60), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    reported_issues: Mapped[list["MaintenanceReport"]] = relationship(
        "MaintenanceReport",
        back_populates="reporter",
        foreign_keys="MaintenanceReport.reported_by_id",
    )
    assigned_reports: Mapped[list["MaintenanceReport"]] = relationship(
        "MaintenanceReport",
        back_populates="assignee",
        foreign_keys="MaintenanceReport.assigned_to_id",
    )
    activities: Mapped[list["MaintenanceActivity"]] = relationship(
        "MaintenanceActivity",
        back_populates="actor",
    )


class Laboratory(Base):
    __tablename__ = "laboratories"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(150), unique=True, nullable=False)
    code: Mapped[str] = mapped_column(String(30), unique=True, index=True, nullable=False)
    department: Mapped[str] = mapped_column(String(120), nullable=False)
    building: Mapped[str] = mapped_column(String(120), nullable=False)
    floor: Mapped[str] = mapped_column(String(50), nullable=False)
    room_number: Mapped[str] = mapped_column(String(50), nullable=False)
    in_charge_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    equipment_items: Mapped[list["Equipment"]] = relationship(
        "Equipment",
        back_populates="laboratory",
        cascade="all, delete-orphan",
    )


class Equipment(Base):
    __tablename__ = "equipment"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    asset_id: Mapped[str] = mapped_column(String(50), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(160), nullable=False, index=True)
    category: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    manufacturer: Mapped[str | None] = mapped_column(String(120), nullable=True)
    model_number: Mapped[str | None] = mapped_column(String(100), nullable=True)
    serial_number: Mapped[str | None] = mapped_column(String(100), nullable=True)
    laboratory_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("laboratories.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    location_detail: Mapped[str] = mapped_column(String(150), nullable=False)
    condition: Mapped[str] = mapped_column(
        String(30), default=EquipmentCondition.GOOD.value, nullable=False
    )
    status: Mapped[str] = mapped_column(
        String(30), default=EquipmentStatus.OPERATIONAL.value, nullable=False, index=True
    )
    specifications: Mapped[str | None] = mapped_column(Text, nullable=True)
    purchase_date: Mapped[str | None] = mapped_column(String(30), nullable=True)
    warranty_expiry: Mapped[str | None] = mapped_column(String(30), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    laboratory: Mapped["Laboratory"] = relationship("Laboratory", back_populates="equipment_items")
    maintenance_reports: Mapped[list["MaintenanceReport"]] = relationship(
        "MaintenanceReport",
        back_populates="equipment",
        cascade="all, delete-orphan",
    )


class MaintenanceReport(Base):
    __tablename__ = "maintenance_reports"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    ticket_id: Mapped[str] = mapped_column(String(40), unique=True, index=True, nullable=False)
    equipment_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("equipment.id", ondelete="CASCADE"), nullable=False, index=True
    )
    reported_by_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    assigned_to_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    severity: Mapped[str] = mapped_column(
        String(20), default=ReportSeverity.MEDIUM.value, nullable=False, index=True
    )
    status: Mapped[str] = mapped_column(
        String(30), default=ReportStatus.REPORTED.value, nullable=False, index=True
    )
    image_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    resolution_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    repair_cost: Mapped[str | None] = mapped_column(String(50), nullable=True)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False, index=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    equipment: Mapped["Equipment"] = relationship("Equipment", back_populates="maintenance_reports")
    reporter: Mapped["User"] = relationship(
        "User", back_populates="reported_issues", foreign_keys=[reported_by_id]
    )
    assignee: Mapped["User | None"] = relationship(
        "User", back_populates="assigned_reports", foreign_keys=[assigned_to_id]
    )
    activities: Mapped[list["MaintenanceActivity"]] = relationship(
        "MaintenanceActivity",
        back_populates="report",
        cascade="all, delete-orphan",
        order_by="MaintenanceActivity.created_at.asc()",
    )


class MaintenanceActivity(Base):
    __tablename__ = "maintenance_activities"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    report_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("maintenance_reports.id", ondelete="CASCADE"), nullable=False, index=True
    )
    actor_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    action: Mapped[str] = mapped_column(String(80), nullable=False)
    from_status: Mapped[str | None] = mapped_column(String(30), nullable=True)
    to_status: Mapped[str | None] = mapped_column(String(30), nullable=True)
    comment: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    report: Mapped["MaintenanceReport"] = relationship("MaintenanceReport", back_populates="activities")
    actor: Mapped["User"] = relationship("User", back_populates="activities")
