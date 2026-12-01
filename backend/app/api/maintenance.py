from datetime import datetime, timezone
import math

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.dependencies.auth import get_current_user, require_roles
from app.models.enums import EquipmentCondition, EquipmentStatus, ReportSeverity, ReportStatus, UserRole
from app.models.models import Equipment, MaintenanceActivity, MaintenanceReport, User
from app.schemas.maintenance import (
    ActorMini,
    EquipmentMini,
    MaintenanceActivityOut,
    MaintenanceReportOut,
    PaginatedReports,
    ReportAssign,
    ReportNoteCreate,
    ReportStatusUpdate,
)
from app.services.upload_service import save_report_image


router = APIRouter(prefix="/api/maintenance", tags=["Maintenance"])


def _serialize_report(report: MaintenanceReport) -> MaintenanceReportOut:
    lab_name = report.equipment.laboratory.name if report.equipment and report.equipment.laboratory else None
    return MaintenanceReportOut(
        id=report.id,
        ticket_id=report.ticket_id,
        equipment_id=report.equipment_id,
        equipment=EquipmentMini(
            id=report.equipment.id,
            asset_id=report.equipment.asset_id,
            name=report.equipment.name,
            category=report.equipment.category,
            laboratory_id=report.equipment.laboratory_id,
            laboratory_name=lab_name,
            status=report.equipment.status,
        ),
        reported_by_id=report.reported_by_id,
        reporter=ActorMini.model_validate(report.reporter),
        assigned_to_id=report.assigned_to_id,
        assignee=ActorMini.model_validate(report.assignee) if report.assignee else None,
        title=report.title,
        description=report.description,
        severity=ReportSeverity(report.severity),
        status=ReportStatus(report.status),
        image_url=report.image_url,
        resolution_notes=report.resolution_notes,
        repair_cost=report.repair_cost,
        resolved_at=report.resolved_at,
        created_at=report.created_at,
        updated_at=report.updated_at,
        activities=[
            MaintenanceActivityOut(
                id=act.id,
                report_id=act.report_id,
                actor=ActorMini.model_validate(act.actor),
                action=act.action,
                from_status=act.from_status,
                to_status=act.to_status,
                comment=act.comment,
                created_at=act.created_at,
            )
            for act in report.activities
        ],
    )


def _load_report(report_id: int, db: Session) -> MaintenanceReport | None:
    stmt = (
        select(MaintenanceReport)
        .options(
            joinedload(MaintenanceReport.equipment).joinedload(Equipment.laboratory),
            joinedload(MaintenanceReport.reporter),
            joinedload(MaintenanceReport.assignee),
            joinedload(MaintenanceReport.activities).joinedload(MaintenanceActivity.actor),
        )
        .where(MaintenanceReport.id == report_id)
    )
    return db.scalar(stmt)


def _generate_ticket_id(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    count = db.scalar(select(func.count(MaintenanceReport.id))) or 0
    seq = count + 1
    while True:
        candidate = f"TKT-{year}-{seq:04d}"
        exists = db.scalar(select(MaintenanceReport.id).where(MaintenanceReport.ticket_id == candidate))
        if not exists:
            return candidate
        seq += 1


@router.get("/reports", response_model=PaginatedReports)
def list_reports(
    status_filter: ReportStatus | None = Query(default=None, alias="status"),
    severity: ReportSeverity | None = None,
    equipment_id: int | None = None,
    mine_only: bool = False,
    assigned_to_me: bool = False,
    search: str | None = Query(default=None, max_length=100),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """List maintenance reports. Students are scoped to their own reports unless viewing equipment history."""
    stmt = select(MaintenanceReport).options(
        joinedload(MaintenanceReport.equipment).joinedload(Equipment.laboratory),
        joinedload(MaintenanceReport.reporter),
        joinedload(MaintenanceReport.assignee),
        joinedload(MaintenanceReport.activities).joinedload(MaintenanceActivity.actor),
    )
    count_stmt = select(func.count(MaintenanceReport.id))

    filters = []
    if current_user.role == UserRole.STUDENT.value or mine_only:
        filters.append(MaintenanceReport.reported_by_id == current_user.id)
    if assigned_to_me:
        filters.append(MaintenanceReport.assigned_to_id == current_user.id)
    if status_filter is not None:
        filters.append(MaintenanceReport.status == status_filter.value)
    if severity is not None:
        filters.append(MaintenanceReport.severity == severity.value)
    if equipment_id is not None:
        filters.append(MaintenanceReport.equipment_id == equipment_id)
    if search:
        term = f"%{search.strip()}%"
        filters.append(
            or_(
                MaintenanceReport.ticket_id.ilike(term),
                MaintenanceReport.title.ilike(term),
                MaintenanceReport.description.ilike(term),
            )
        )

    if filters:
        stmt = stmt.where(*filters)
        count_stmt = count_stmt.where(*filters)

    total = db.scalar(count_stmt) or 0
    total_pages = max(1, math.ceil(total / page_size))

    reports = list(
        db.scalars(
            stmt.order_by(MaintenanceReport.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .unique()
        .all()
    )

    return PaginatedReports(
        items=[_serialize_report(r) for r in reports],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get("/equipment/{equipment_id}/history", response_model=list[MaintenanceReportOut])
def get_equipment_maintenance_history(
    equipment_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    """Return full maintenance history for a given equipment asset."""
    if not db.get(Equipment, equipment_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Equipment not found.")

    stmt = (
        select(MaintenanceReport)
        .options(
            joinedload(MaintenanceReport.equipment).joinedload(Equipment.laboratory),
            joinedload(MaintenanceReport.reporter),
            joinedload(MaintenanceReport.assignee),
            joinedload(MaintenanceReport.activities).joinedload(MaintenanceActivity.actor),
        )
        .where(MaintenanceReport.equipment_id == equipment_id)
        .order_by(MaintenanceReport.created_at.desc())
    )
    reports = list(db.scalars(stmt).unique().all())
    return [_serialize_report(r) for r in reports]


@router.get("/reports/{report_id}", response_model=MaintenanceReportOut)
def get_report_detail(
    report_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get a single maintenance report with its full activity timeline."""
    report = _load_report(report_id, db)
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Maintenance report not found.")

    if current_user.role == UserRole.STUDENT.value and report.reported_by_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Students can only view full details of their own reports.",
        )
    return _serialize_report(report)


@router.post("/reports", response_model=MaintenanceReportOut, status_code=status.HTTP_201_CREATED)
async def create_report(
    equipment_id: int = Form(...),
    title: str = Form(..., min_length=4, max_length=200),
    description: str = Form(..., min_length=10, max_length=3000),
    severity: ReportSeverity = Form(ReportSeverity.MEDIUM),
    image: UploadFile | None = File(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Submit a new fault/maintenance report with optional supporting photograph."""
    equipment = db.get(Equipment, equipment_id)
    if not equipment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Equipment not found.")

    image_url = None
    if image is not None and image.filename:
        image_url = await save_report_image(image)

    ticket_id = _generate_ticket_id(db)
    report = MaintenanceReport(
        ticket_id=ticket_id,
        equipment_id=equipment_id,
        reported_by_id=current_user.id,
        title=title.strip(),
        description=description.strip(),
        severity=severity.value,
        status=ReportStatus.REPORTED.value,
        image_url=image_url,
    )
    db.add(report)
    db.flush()

    if severity == ReportSeverity.CRITICAL and equipment.status == EquipmentStatus.OPERATIONAL.value:
        equipment.status = EquipmentStatus.FAULTY.value

    activity = MaintenanceActivity(
        report_id=report.id,
        actor_id=current_user.id,
        action="Report Submitted",
        from_status=None,
        to_status=ReportStatus.REPORTED.value,
        comment=f"Reported with {severity.value} severity.",
    )
    db.add(activity)
    db.commit()

    loaded = _load_report(report.id, db)
    return _serialize_report(loaded)


@router.post("/reports/{report_id}/assign", response_model=MaintenanceReportOut)
def assign_report(
    report_id: int,
    payload: ReportAssign,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.STAFF, UserRole.ADMIN)),
):
    """Assign a maintenance report to a lab staff member or admin."""
    report = db.get(MaintenanceReport, report_id)
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Maintenance report not found.")

    assignee = db.get(User, payload.assigned_to_id)
    if not assignee or not assignee.is_active:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assignee user not found or inactive.")
    if assignee.role not in {UserRole.STAFF.value, UserRole.ADMIN.value}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Reports can only be assigned to Lab Staff or Administrators.",
        )

    previous_status = report.status
    report.assigned_to_id = assignee.id
    if report.status in {ReportStatus.REPORTED.value, ReportStatus.UNDER_REVIEW.value}:
        report.status = ReportStatus.ASSIGNED.value

    activity = MaintenanceActivity(
        report_id=report.id,
        actor_id=current_user.id,
        action="Report Assigned",
        from_status=previous_status,
        to_status=report.status,
        comment=payload.comment.strip() if payload.comment else f"Assigned to {assignee.full_name}.",
    )
    db.add(activity)
    db.commit()

    return _serialize_report(_load_report(report.id, db))


@router.patch("/reports/{report_id}/status", response_model=MaintenanceReportOut)
def update_report_status(
    report_id: int,
    payload: ReportStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.STAFF, UserRole.ADMIN)),
):
    """Update maintenance report status and optionally update equipment status (Staff & Admin only)."""
    report = db.get(MaintenanceReport, report_id)
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Maintenance report not found.")

    previous_status = report.status
    new_status = payload.status.value

    report.status = new_status
    if payload.resolution_notes is not None:
        report.resolution_notes = payload.resolution_notes.strip()
    if payload.repair_cost is not None:
        report.repair_cost = payload.repair_cost.strip()

    if new_status in {ReportStatus.RESOLVED.value, ReportStatus.CLOSED.value} and report.resolved_at is None:
        report.resolved_at = datetime.now(timezone.utc)

    equipment = db.get(Equipment, report.equipment_id)
    if equipment:
        if payload.equipment_status:
            try:
                equipment.status = EquipmentStatus(payload.equipment_status).value
            except ValueError as exc:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Invalid equipment status value.",
                ) from exc
        elif new_status == ReportStatus.IN_PROGRESS.value:
            equipment.status = EquipmentStatus.UNDER_MAINTENANCE.value
        elif new_status in {ReportStatus.RESOLVED.value, ReportStatus.CLOSED.value}:
            equipment.status = EquipmentStatus.OPERATIONAL.value

        if payload.equipment_condition:
            try:
                equipment.condition = EquipmentCondition(payload.equipment_condition).value
            except ValueError as exc:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Invalid equipment condition value.",
                ) from exc

    activity = MaintenanceActivity(
        report_id=report.id,
        actor_id=current_user.id,
        action="Status Updated",
        from_status=previous_status,
        to_status=new_status,
        comment=payload.comment.strip() if payload.comment else f"Status changed to {new_status}.",
    )
    db.add(activity)
    db.commit()

    return _serialize_report(_load_report(report.id, db))


@router.post("/reports/{report_id}/notes", response_model=MaintenanceReportOut)
def add_report_note(
    report_id: int,
    payload: ReportNoteCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Add a comment or maintenance note to a report."""
    report = db.get(MaintenanceReport, report_id)
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Maintenance report not found.")

    if current_user.role == UserRole.STUDENT.value and report.reported_by_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Students can only comment on their own reports.",
        )

    activity = MaintenanceActivity(
        report_id=report.id,
        actor_id=current_user.id,
        action="Note Added",
        from_status=report.status,
        to_status=report.status,
        comment=payload.comment.strip(),
    )
    db.add(activity)
    db.commit()

    return _serialize_report(_load_report(report.id, db))
