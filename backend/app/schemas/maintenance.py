from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import ReportSeverity, ReportStatus


class ActorMini(BaseModel):
    id: int
    full_name: str
    role: str

    model_config = ConfigDict(from_attributes=True)


class EquipmentMini(BaseModel):
    id: int
    asset_id: str
    name: str
    category: str
    laboratory_id: int
    laboratory_name: str | None = None
    status: str


class MaintenanceActivityOut(BaseModel):
    id: int
    report_id: int
    actor: ActorMini
    action: str
    from_status: str | None = None
    to_status: str | None = None
    comment: str | None = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ReportCreate(BaseModel):
    equipment_id: int
    title: str = Field(..., min_length=4, max_length=200)
    description: str = Field(..., min_length=10, max_length=3000)
    severity: ReportSeverity = ReportSeverity.MEDIUM


class ReportAssign(BaseModel):
    assigned_to_id: int
    comment: str | None = Field(default=None, max_length=1000)


class ReportStatusUpdate(BaseModel):
    status: ReportStatus
    comment: str | None = Field(default=None, max_length=1500)
    resolution_notes: str | None = Field(default=None, max_length=2000)
    repair_cost: str | None = Field(default=None, max_length=50)
    equipment_status: str | None = Field(default=None, max_length=30)
    equipment_condition: str | None = Field(default=None, max_length=30)


class ReportNoteCreate(BaseModel):
    comment: str = Field(..., min_length=2, max_length=1500)


class MaintenanceReportOut(BaseModel):
    id: int
    ticket_id: str
    equipment_id: int
    equipment: EquipmentMini
    reported_by_id: int
    reporter: ActorMini
    assigned_to_id: int | None = None
    assignee: ActorMini | None = None
    title: str
    description: str
    severity: ReportSeverity
    status: ReportStatus
    image_url: str | None = None
    resolution_notes: str | None = None
    repair_cost: str | None = None
    resolved_at: datetime | None = None
    created_at: datetime
    updated_at: datetime
    activities: list[MaintenanceActivityOut] = []


class PaginatedReports(BaseModel):
    items: list[MaintenanceReportOut]
    total: int
    page: int
    page_size: int
    total_pages: int
