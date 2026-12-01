from io import BytesIO
import math

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.dependencies.auth import get_current_user, require_roles
from app.models.enums import EquipmentCondition, EquipmentStatus, UserRole
from app.models.models import Equipment, Laboratory, MaintenanceReport, User
from app.schemas.equipment import (
    EquipmentCreate,
    EquipmentOut,
    EquipmentPublicHistoryItem,
    EquipmentPublicOut,
    EquipmentStatusUpdate,
    EquipmentUpdate,
    LaboratoryMini,
    PaginatedEquipment,
)
from app.services.qr_service import build_equipment_qr_url, generate_equipment_qr_png


router = APIRouter(prefix="/api/equipment", tags=["Equipment"])


def _serialize_equipment(eq: Equipment) -> EquipmentOut:
    return EquipmentOut(
        id=eq.id,
        asset_id=eq.asset_id,
        name=eq.name,
        category=eq.category,
        manufacturer=eq.manufacturer,
        model_number=eq.model_number,
        serial_number=eq.serial_number,
        laboratory_id=eq.laboratory_id,
        location_detail=eq.location_detail,
        condition=EquipmentCondition(eq.condition),
        status=EquipmentStatus(eq.status),
        specifications=eq.specifications,
        purchase_date=eq.purchase_date,
        warranty_expiry=eq.warranty_expiry,
        laboratory=LaboratoryMini.model_validate(eq.laboratory),
        qr_url=build_equipment_qr_url(eq.asset_id),
        created_at=eq.created_at,
        updated_at=eq.updated_at,
    )


def _find_equipment_by_identifier(identifier: str, db: Session) -> Equipment | None:
    stmt = select(Equipment).options(joinedload(Equipment.laboratory))
    if identifier.isdigit():
        eq = db.scalar(stmt.where(Equipment.id == int(identifier)))
        if eq:
            return eq
    return db.scalar(stmt.where(Equipment.asset_id == identifier.strip().upper()))


@router.get("", response_model=PaginatedEquipment)
def list_equipment(
    search: str | None = Query(default=None, max_length=100),
    laboratory_id: int | None = None,
    category: str | None = None,
    status_filter: EquipmentStatus | None = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=100),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    """List and filter equipment with pagination."""
    stmt = select(Equipment).options(joinedload(Equipment.laboratory))
    count_stmt = select(func.count(Equipment.id))

    filters = []
    if search:
        term = f"%{search.strip()}%"
        filters.append(
            or_(
                Equipment.name.ilike(term),
                Equipment.asset_id.ilike(term),
                Equipment.category.ilike(term),
                Equipment.manufacturer.ilike(term),
                Equipment.model_number.ilike(term),
                Equipment.location_detail.ilike(term),
            )
        )
    if laboratory_id is not None:
        filters.append(Equipment.laboratory_id == laboratory_id)
    if category:
        filters.append(Equipment.category == category)
    if status_filter is not None:
        filters.append(Equipment.status == status_filter.value)

    if filters:
        stmt = stmt.where(*filters)
        count_stmt = count_stmt.where(*filters)

    total = db.scalar(count_stmt) or 0
    total_pages = max(1, math.ceil(total / page_size))

    items = list(
        db.scalars(
            stmt.order_by(Equipment.asset_id.asc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
    )

    return PaginatedEquipment(
        items=[_serialize_equipment(eq) for eq in items],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get("/categories", response_model=list[str])
def list_categories(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    """Return distinct equipment categories."""
    rows = db.scalars(select(Equipment.category).distinct().order_by(Equipment.category.asc())).all()
    return list(rows)


@router.get("/public/{asset_id}", response_model=EquipmentPublicOut)
def get_public_equipment_by_qr(asset_id: str, db: Session = Depends(get_db)):
    """Public QR scan endpoint returning equipment condition without exposing private user data."""
    eq = db.scalar(
        select(Equipment)
        .options(joinedload(Equipment.laboratory))
        .where(Equipment.asset_id == asset_id.strip().upper())
    )
    if not eq:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Equipment asset not found.")

    recent_reports = list(
        db.scalars(
            select(MaintenanceReport)
            .where(MaintenanceReport.equipment_id == eq.id)
            .order_by(MaintenanceReport.created_at.desc())
            .limit(5)
        ).all()
    )

    return EquipmentPublicOut(
        id=eq.id,
        asset_id=eq.asset_id,
        name=eq.name,
        category=eq.category,
        manufacturer=eq.manufacturer,
        model_number=eq.model_number,
        laboratory=LaboratoryMini.model_validate(eq.laboratory),
        location_detail=eq.location_detail,
        condition=EquipmentCondition(eq.condition),
        status=EquipmentStatus(eq.status),
        specifications=eq.specifications,
        qr_url=build_equipment_qr_url(eq.asset_id),
        recent_maintenance=[
            EquipmentPublicHistoryItem(
                ticket_id=r.ticket_id,
                title=r.title,
                severity=r.severity,
                status=r.status,
                created_at=r.created_at,
                resolved_at=r.resolved_at,
            )
            for r in recent_reports
        ],
    )


@router.get("/{identifier}/qr")
def get_equipment_qr(
    identifier: str,
    download: bool = False,
    db: Session = Depends(get_db),
):
    """Generate a PNG QR code image for an equipment asset."""
    eq = _find_equipment_by_identifier(identifier, db)
    if not eq:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Equipment not found.")

    png_bytes = generate_equipment_qr_png(eq.asset_id)
    headers = {}
    if download:
        headers["Content-Disposition"] = f'attachment; filename="{eq.asset_id}-qr.png"'

    return StreamingResponse(BytesIO(png_bytes), media_type="image/png", headers=headers)


@router.get("/{identifier}", response_model=EquipmentOut)
def get_equipment_detail(
    identifier: str,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    """Get detailed information for a specific equipment asset by ID or asset_id."""
    eq = _find_equipment_by_identifier(identifier, db)
    if not eq:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Equipment not found.")
    return _serialize_equipment(eq)


@router.post("", response_model=EquipmentOut, status_code=status.HTTP_201_CREATED)
def create_equipment(
    payload: EquipmentCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.STAFF, UserRole.ADMIN)),
):
    """Register a new laboratory equipment asset (Staff & Admin)."""
    normalized_asset_id = payload.asset_id.strip().upper()
    if db.scalar(select(Equipment).where(Equipment.asset_id == normalized_asset_id)):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Asset ID '{normalized_asset_id}' already exists.",
        )

    lab = db.get(Laboratory, payload.laboratory_id)
    if not lab:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Laboratory not found.")

    eq = Equipment(
        asset_id=normalized_asset_id,
        name=payload.name.strip(),
        category=payload.category.strip(),
        manufacturer=payload.manufacturer.strip() if payload.manufacturer else None,
        model_number=payload.model_number.strip() if payload.model_number else None,
        serial_number=payload.serial_number.strip() if payload.serial_number else None,
        laboratory_id=payload.laboratory_id,
        location_detail=payload.location_detail.strip(),
        condition=payload.condition.value,
        status=payload.status.value,
        specifications=payload.specifications.strip() if payload.specifications else None,
        purchase_date=payload.purchase_date,
        warranty_expiry=payload.warranty_expiry,
    )
    db.add(eq)
    db.commit()
    db.refresh(eq)
    eq = _find_equipment_by_identifier(str(eq.id), db)
    return _serialize_equipment(eq)


@router.put("/{equipment_id}", response_model=EquipmentOut)
def update_equipment(
    equipment_id: int,
    payload: EquipmentUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.STAFF, UserRole.ADMIN)),
):
    """Update equipment metadata (Staff & Admin)."""
    eq = db.get(Equipment, equipment_id)
    if not eq:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Equipment not found.")

    updates = payload.model_dump(exclude_unset=True)
    if "laboratory_id" in updates and updates["laboratory_id"] is not None:
        if not db.get(Laboratory, updates["laboratory_id"]):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Laboratory not found.")

    for field, value in updates.items():
        if hasattr(value, "value"):
            value = value.value
        elif isinstance(value, str):
            value = value.strip()
        setattr(eq, field, value)

    db.commit()
    eq = _find_equipment_by_identifier(str(equipment_id), db)
    return _serialize_equipment(eq)


@router.patch("/{equipment_id}/status", response_model=EquipmentOut)
def update_equipment_status(
    equipment_id: int,
    payload: EquipmentStatusUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.STAFF, UserRole.ADMIN)),
):
    """Update equipment operational availability and condition (Staff & Admin)."""
    eq = db.get(Equipment, equipment_id)
    if not eq:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Equipment not found.")

    eq.status = payload.status.value
    if payload.condition is not None:
        eq.condition = payload.condition.value
    db.commit()
    eq = _find_equipment_by_identifier(str(equipment_id), db)
    return _serialize_equipment(eq)


@router.delete("/{equipment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_equipment(
    equipment_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN)),
):
    """Delete an equipment record (Admin only)."""
    eq = db.get(Equipment, equipment_id)
    if not eq:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Equipment not found.")
    db.delete(eq)
    db.commit()
