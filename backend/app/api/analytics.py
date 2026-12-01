from collections import defaultdict

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.dependencies.auth import get_current_user, require_roles
from app.models.enums import EquipmentStatus, ReportStatus, UserRole
from app.models.models import Equipment, Laboratory, MaintenanceReport, User
from app.schemas.analytics import (
    AnalyticsOverview,
    CategoryCount,
    DashboardSummary,
    FailingAsset,
    LabDowntime,
    MonthlyStat,
    StatusCount,
)


router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


@router.get("/summary", response_model=DashboardSummary)
def get_dashboard_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return high-level KPI metrics tailored to the current user's role."""
    total_laboratories = db.scalar(select(func.count(Laboratory.id))) or 0
    total_equipment = db.scalar(select(func.count(Equipment.id))) or 0
    operational_equipment = (
        db.scalar(
            select(func.count(Equipment.id)).where(
                Equipment.status == EquipmentStatus.OPERATIONAL.value
            )
        )
        or 0
    )
    under_maintenance_equipment = (
        db.scalar(
            select(func.count(Equipment.id)).where(
                Equipment.status == EquipmentStatus.UNDER_MAINTENANCE.value
            )
        )
        or 0
    )
    faulty_equipment = (
        db.scalar(
            select(func.count(Equipment.id)).where(
                Equipment.status == EquipmentStatus.FAULTY.value
            )
        )
        or 0
    )

    open_statuses = [
        ReportStatus.REPORTED.value,
        ReportStatus.UNDER_REVIEW.value,
        ReportStatus.ASSIGNED.value,
    ]
    resolved_statuses = [ReportStatus.RESOLVED.value, ReportStatus.CLOSED.value]

    open_reports = (
        db.scalar(
            select(func.count(MaintenanceReport.id)).where(
                MaintenanceReport.status.in_(open_statuses)
            )
        )
        or 0
    )
    in_progress_reports = (
        db.scalar(
            select(func.count(MaintenanceReport.id)).where(
                MaintenanceReport.status == ReportStatus.IN_PROGRESS.value
            )
        )
        or 0
    )
    resolved_reports = (
        db.scalar(
            select(func.count(MaintenanceReport.id)).where(
                MaintenanceReport.status.in_(resolved_statuses)
            )
        )
        or 0
    )

    my_reports_count = (
        db.scalar(
            select(func.count(MaintenanceReport.id)).where(
                MaintenanceReport.reported_by_id == current_user.id
            )
        )
        or 0
    )
    assigned_to_me_count = (
        db.scalar(
            select(func.count(MaintenanceReport.id)).where(
                MaintenanceReport.assigned_to_id == current_user.id
            )
        )
        or 0
    )

    return DashboardSummary(
        total_laboratories=total_laboratories,
        total_equipment=total_equipment,
        operational_equipment=operational_equipment,
        under_maintenance_equipment=under_maintenance_equipment,
        faulty_equipment=faulty_equipment,
        open_reports=open_reports,
        in_progress_reports=in_progress_reports,
        resolved_reports=resolved_reports,
        my_reports_count=my_reports_count,
        assigned_to_me_count=assigned_to_me_count,
    )


@router.get("/overview", response_model=AnalyticsOverview)
def get_analytics_overview(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.STAFF, UserRole.ADMIN)),
):
    """Return aggregated maintenance analytics for charts and reporting (Staff & Admin)."""
    reports = list(
        db.scalars(
            select(MaintenanceReport).options(
                joinedload(MaintenanceReport.equipment).joinedload(Equipment.laboratory)
            )
        ).all()
    )

    category_counts: dict[str, int] = defaultdict(int)
    status_counts: dict[str, int] = defaultdict(int)
    monthly_map: dict[str, dict[str, int]] = defaultdict(lambda: {"reported": 0, "resolved": 0})
    asset_counts: dict[int, dict] = {}
    lab_stats: dict[str, dict] = defaultdict(
        lambda: {"hours": [], "open_issues": 0, "total_reports": 0}
    )

    for report in reports:
        eq = report.equipment
        lab_name = eq.laboratory.name if eq and eq.laboratory else "Unknown Lab"
        category = eq.category if eq else "Other"

        category_counts[category] += 1
        status_counts[report.status] += 1

        month_key = report.created_at.strftime("%Y-%m")
        monthly_map[month_key]["reported"] += 1
        if report.resolved_at is not None:
            resolved_month = report.resolved_at.strftime("%Y-%m")
            monthly_map[resolved_month]["resolved"] += 1

        if eq:
            if eq.id not in asset_counts:
                asset_counts[eq.id] = {
                    "asset_id": eq.asset_id,
                    "name": eq.name,
                    "category": eq.category,
                    "laboratory_name": lab_name,
                    "report_count": 0,
                    "status": eq.status,
                }
            asset_counts[eq.id]["report_count"] += 1

        lab_stats[lab_name]["total_reports"] += 1
        if report.status not in {ReportStatus.RESOLVED.value, ReportStatus.CLOSED.value}:
            lab_stats[lab_name]["open_issues"] += 1
        if report.resolved_at is not None:
            delta_hours = max(
                1.0, (report.resolved_at - report.created_at).total_seconds() / 3600.0
            )
            lab_stats[lab_name]["hours"].append(delta_hours)

    reports_by_category = [
        CategoryCount(category=k, count=v)
        for k, v in sorted(category_counts.items(), key=lambda item: item[1], reverse=True)
    ]

    reports_by_status = [
        StatusCount(status=s.value, count=status_counts.get(s.value, 0))
        for s in ReportStatus
    ]

    monthly_repair_stats = [
        MonthlyStat(month=m, reported=vals["reported"], resolved=vals["resolved"])
        for m, vals in sorted(monthly_map.items())
    ]

    most_failing_assets = [
        FailingAsset(**item)
        for item in sorted(asset_counts.values(), key=lambda x: x["report_count"], reverse=True)[:6]
    ]

    equipment_downtime = []
    for lab_name, stats in sorted(lab_stats.items()):
        hours = stats["hours"]
        avg_hours = round(sum(hours) / len(hours), 1) if hours else 0.0
        equipment_downtime.append(
            LabDowntime(
                laboratory_name=lab_name,
                avg_resolution_hours=avg_hours,
                open_issues=stats["open_issues"],
                total_reports=stats["total_reports"],
            )
        )

    return AnalyticsOverview(
        reports_by_category=reports_by_category,
        reports_by_status=reports_by_status,
        monthly_repair_stats=monthly_repair_stats,
        most_failing_assets=most_failing_assets,
        equipment_downtime=equipment_downtime,
    )
