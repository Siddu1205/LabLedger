from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import get_current_user, require_roles
from app.models.enums import EquipmentStatus, UserRole
from app.models.models import Equipment, Laboratory, User
from app.schemas.laboratory import LaboratoryCreate, LaboratoryOut, LaboratoryUpdate


router = APIRouter(prefix="/api/laboratories", tags=["Laboratories"])


def _serialize_lab(lab: Laboratory, db: Session) -> LaboratoryOut:
    total_count = db.scalar(
        select(func.count(Equipment.id)).where(Equipment.laboratory_id == lab.id)
    ) or 0
    operational_count = db.scalar(
        select(func.count(Equipment.id)).where(
            Equipment.laboratory_id == lab.id,
            Equipment.status == EquipmentStatus.OPERATIONAL.value,
        )
    ) or 0
    return LaboratoryOut(
        id=lab.id,
        name=lab.name,
        code=lab.code,
        department=lab.department,
        building=lab.building,
        floor=lab.floor,
        room_number=lab.room_number,
        in_charge_name=lab.in_charge_name,
        description=lab.description,
        equipment_count=total_count,
        operational_count=operational_count,
        created_at=lab.created_at,
        updated_at=lab.updated_at,
    )


@router.get("", response_model=list[LaboratoryOut])
def list_laboratories(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    """List all laboratories with equipment counts."""
    labs = list(db.scalars(select(Laboratory).order_by(Laboratory.name.asc())).all())
    return [_serialize_lab(lab, db) for lab in labs]


@router.get("/{lab_id}", response_model=LaboratoryOut)
def get_laboratory(
    lab_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    """Get details of a single laboratory."""
    lab = db.get(Laboratory, lab_id)
    if not lab:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Laboratory not found.")
    return _serialize_lab(lab, db)


@router.post("", response_model=LaboratoryOut, status_code=status.HTTP_201_CREATED)
def create_laboratory(
    payload: LaboratoryCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN)),
):
    """Create a new laboratory (Admin only)."""
    existing = db.scalar(
        select(Laboratory).where(
            (Laboratory.code == payload.code.strip().upper()) | (Laboratory.name == payload.name.strip())
        )
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A laboratory with this name or code already exists.",
        )

    lab = Laboratory(
        name=payload.name.strip(),
        code=payload.code.strip().upper(),
        department=payload.department.strip(),
        building=payload.building.strip(),
        floor=payload.floor.strip(),
        room_number=payload.room_number.strip(),
        in_charge_name=payload.in_charge_name.strip() if payload.in_charge_name else None,
        description=payload.description.strip() if payload.description else None,
    )
    db.add(lab)
    db.commit()
    db.refresh(lab)
    return _serialize_lab(lab, db)


@router.put("/{lab_id}", response_model=LaboratoryOut)
def update_laboratory(
    lab_id: int,
    payload: LaboratoryUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN)),
):
    """Update laboratory details (Admin only)."""
    lab = db.get(Laboratory, lab_id)
    if not lab:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Laboratory not found.")

    updates = payload.model_dump(exclude_unset=True)
    if "code" in updates and updates["code"]:
        updates["code"] = updates["code"].strip().upper()
    for field, value in updates.items():
        setattr(lab, field, value.strip() if isinstance(value, str) else value)

    db.commit()
    db.refresh(lab)
    return _serialize_lab(lab, db)


@router.delete("/{lab_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_laboratory(
    lab_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN)),
):
    """Delete a laboratory if it has no registered equipment (Admin only)."""
    lab = db.get(Laboratory, lab_id)
    if not lab:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Laboratory not found.")

    eq_count = db.scalar(select(func.count(Equipment.id)).where(Equipment.laboratory_id == lab_id)) or 0
    if eq_count > 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot delete a laboratory that still has registered equipment.",
        )

    db.delete(lab)
    db.commit()
