from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class LaboratoryBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=150)
    code: str = Field(..., min_length=2, max_length=30)
    department: str = Field(..., min_length=2, max_length=120)
    building: str = Field(..., min_length=1, max_length=120)
    floor: str = Field(..., min_length=1, max_length=50)
    room_number: str = Field(..., min_length=1, max_length=50)
    in_charge_name: str | None = Field(default=None, max_length=120)
    description: str | None = Field(default=None, max_length=1000)


class LaboratoryCreate(LaboratoryBase):
    pass


class LaboratoryUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=150)
    code: str | None = Field(default=None, min_length=2, max_length=30)
    department: str | None = Field(default=None, min_length=2, max_length=120)
    building: str | None = Field(default=None, min_length=1, max_length=120)
    floor: str | None = Field(default=None, min_length=1, max_length=50)
    room_number: str | None = Field(default=None, min_length=1, max_length=50)
    in_charge_name: str | None = Field(default=None, max_length=120)
    description: str | None = Field(default=None, max_length=1000)


class LaboratoryOut(LaboratoryBase):
    id: int
    equipment_count: int = 0
    operational_count: int = 0
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
