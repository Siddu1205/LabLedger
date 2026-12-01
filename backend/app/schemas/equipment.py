from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import EquipmentCondition, EquipmentStatus


class LaboratoryMini(BaseModel):
    id: int
    name: str
    code: str
    department: str
    building: str
    floor: str
    room_number: str

    model_config = ConfigDict(from_attributes=True)


class EquipmentBase(BaseModel):
    asset_id: str = Field(..., min_length=3, max_length=50)
    name: str = Field(..., min_length=2, max_length=160)
    category: str = Field(..., min_length=2, max_length=80)
    manufacturer: str | None = Field(default=None, max_length=120)
    model_number: str | None = Field(default=None, max_length=100)
    serial_number: str | None = Field(default=None, max_length=100)
    laboratory_id: int
    location_detail: str = Field(..., min_length=2, max_length=150)
    condition: EquipmentCondition = EquipmentCondition.GOOD
    status: EquipmentStatus = EquipmentStatus.OPERATIONAL
    specifications: str | None = Field(default=None, max_length=2000)
    purchase_date: str | None = Field(default=None, max_length=30)
    warranty_expiry: str | None = Field(default=None, max_length=30)


class EquipmentCreate(EquipmentBase):
    pass


class EquipmentUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=160)
    category: str | None = Field(default=None, min_length=2, max_length=80)
    manufacturer: str | None = Field(default=None, max_length=120)
    model_number: str | None = Field(default=None, max_length=100)
    serial_number: str | None = Field(default=None, max_length=100)
    laboratory_id: int | None = None
    location_detail: str | None = Field(default=None, min_length=2, max_length=150)
    condition: EquipmentCondition | None = None
    status: EquipmentStatus | None = None
    specifications: str | None = Field(default=None, max_length=2000)
    purchase_date: str | None = Field(default=None, max_length=30)
    warranty_expiry: str | None = Field(default=None, max_length=30)


class EquipmentStatusUpdate(BaseModel):
    status: EquipmentStatus
    condition: EquipmentCondition | None = None


class EquipmentOut(EquipmentBase):
    id: int
    laboratory: LaboratoryMini
    qr_url: str
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class EquipmentPublicHistoryItem(BaseModel):
    ticket_id: str
    title: str
    severity: str
    status: str
    created_at: datetime
    resolved_at: datetime | None = None


class EquipmentPublicOut(BaseModel):
    """Sanitized equipment view for QR code scans without exposing private user data."""

    id: int
    asset_id: str
    name: str
    category: str
    manufacturer: str | None = None
    model_number: str | None = None
    laboratory: LaboratoryMini
    location_detail: str
    condition: EquipmentCondition
    status: EquipmentStatus
    specifications: str | None = None
    qr_url: str
    recent_maintenance: list[EquipmentPublicHistoryItem] = []


class PaginatedEquipment(BaseModel):
    items: list[EquipmentOut]
    total: int
    page: int
    page_size: int
    total_pages: int
