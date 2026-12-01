from pydantic import BaseModel


class DashboardSummary(BaseModel):
    total_laboratories: int
    total_equipment: int
    operational_equipment: int
    under_maintenance_equipment: int
    faulty_equipment: int
    open_reports: int
    in_progress_reports: int
    resolved_reports: int
    my_reports_count: int = 0
    assigned_to_me_count: int = 0


class CategoryCount(BaseModel):
    category: str
    count: int


class StatusCount(BaseModel):
    status: str
    count: int


class MonthlyStat(BaseModel):
    month: str
    reported: int
    resolved: int


class FailingAsset(BaseModel):
    asset_id: str
    name: str
    category: str
    laboratory_name: str
    report_count: int
    status: str


class LabDowntime(BaseModel):
    laboratory_name: str
    avg_resolution_hours: float
    open_issues: int
    total_reports: int


class AnalyticsOverview(BaseModel):
    reports_by_category: list[CategoryCount]
    reports_by_status: list[StatusCount]
    monthly_repair_stats: list[MonthlyStat]
    most_failing_assets: list[FailingAsset]
    equipment_downtime: list[LabDowntime]
