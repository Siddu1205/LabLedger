from datetime import datetime, timedelta, timezone
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.enums import (
    EquipmentCondition,
    EquipmentStatus,
    ReportSeverity,
    ReportStatus,
    UserRole,
)
from app.models.models import (
    Equipment,
    Laboratory,
    MaintenanceActivity,
    MaintenanceReport,
    User,
)


def seed_demo_data(db: Session) -> None:
    """Populate realistic demo data for Indian engineering college labs if DB is empty."""
    existing_users = db.scalar(select(func.count(User.id))) or 0
    if existing_users > 0:
        return

    now = datetime.now(timezone.utc)

    # 1. Users (Demo accounts - no real personal information)
    admin = User(
        full_name="Dr. Rajesh Kulkarni",
        email="admin@labledger.edu.in",
        password_hash=hash_password("Admin@123"),
        role=UserRole.ADMIN.value,
        department="Central Instrumentation & Labs",
        roll_or_employee_id="EMP-ADMIN-01",
    )
    staff_ece = User(
        full_name="Suresh Nair",
        email="staff@labledger.edu.in",
        password_hash=hash_password("Staff@123"),
        role=UserRole.STAFF.value,
        department="Electronics & Communication Engineering",
        roll_or_employee_id="EMP-LAB-104",
    )
    staff_mech = User(
        full_name="Ananya Deshmukh",
        email="staff.mech@labledger.edu.in",
        password_hash=hash_password("Staff@123"),
        role=UserRole.STAFF.value,
        department="Mechanical Engineering",
        roll_or_employee_id="EMP-LAB-208",
    )
    student_1 = User(
        full_name="Aarav Sharma",
        email="student@labledger.edu.in",
        password_hash=hash_password("Student@123"),
        role=UserRole.STUDENT.value,
        department="Computer Science & Engineering",
        roll_or_employee_id="22CSE1042",
    )
    student_2 = User(
        full_name="Priya Iyer",
        email="priya.student@labledger.edu.in",
        password_hash=hash_password("Student@123"),
        role=UserRole.STUDENT.value,
        department="Electronics & Communication Engineering",
        roll_or_employee_id="23ECE0819",
    )
    db.add_all([admin, staff_ece, staff_mech, student_1, student_2])
    db.flush()

    # 2. Laboratories (3 realistic engineering college labs)
    cse_lab = Laboratory(
        name="Advanced Computing & Systems Lab",
        code="CSE-LAB-01",
        department="Computer Science & Engineering",
        building="Academic Block A",
        floor="2nd Floor",
        room_number="A-204",
        in_charge_name="Prof. Vikram Menon",
        description="High-performance workstations, Linux clusters, and networking racks for systems courses.",
    )
    ece_lab = Laboratory(
        name="Embedded Systems & VLSI Lab",
        code="ECE-LAB-02",
        department="Electronics & Communication Engineering",
        building="Electronics Wing B",
        floor="1st Floor",
        room_number="B-108",
        in_charge_name="Suresh Nair",
        description="Digital storage oscilloscopes, FPGA boards, signal generators, and SMD soldering stations.",
    )
    mech_lab = Laboratory(
        name="Thermal & Mechatronics Lab",
        code="MECH-LAB-03",
        department="Mechanical Engineering",
        building="Workshop Block C",
        floor="Ground Floor",
        room_number="C-002",
        in_charge_name="Ananya Deshmukh",
        description="CNC trainers, 3D additive manufacturing printers, and thermal analysis rigs.",
    )
    db.add_all([cse_lab, ece_lab, mech_lab])
    db.flush()

    # 3. Equipment (22 assets across categories and statuses)
    equipment_specs = [
        ("ASSET-1001", "Tektronix TBS1052C Digital Oscilloscope", "Oscilloscope", "Tektronix", "TBS1052C", "TEK-88210", ece_lab.id, "Bench 01, North Row", EquipmentCondition.GOOD.value, EquipmentStatus.OPERATIONAL.value, "50 MHz, 2-Channel, 1 GS/s Digital Storage Oscilloscope"),
        ("ASSET-1002", "Tektronix TBS1052C Digital Oscilloscope", "Oscilloscope", "Tektronix", "TBS1052C", "TEK-88211", ece_lab.id, "Bench 02, North Row", EquipmentCondition.POOR.value, EquipmentStatus.UNDER_MAINTENANCE.value, "50 MHz, 2-Channel, 1 GS/s Digital Storage Oscilloscope"),
        ("ASSET-1003", "Keysight 33500B Function Generator", "Signal Generator", "Keysight", "33500B", "KEY-44102", ece_lab.id, "Bench 03, North Row", EquipmentCondition.EXCELLENT.value, EquipmentStatus.OPERATIONAL.value, "20 MHz Waveform & Function Generator"),
        ("ASSET-1004", "Rigol DP832 Programmable DC Power Supply", "Power Supply", "Rigol", "DP832", "RIG-10932", ece_lab.id, "Bench 04, North Row", EquipmentCondition.GOOD.value, EquipmentStatus.OPERATIONAL.value, "Triple Output 30V/3A Programmable Linear DC Supply"),
        ("ASSET-1005", "Rigol DP832 Programmable DC Power Supply", "Power Supply", "Rigol", "DP832", "RIG-10933", ece_lab.id, "Bench 05, South Row", EquipmentCondition.DAMAGED.value, EquipmentStatus.FAULTY.value, "Triple Output 30V/3A Programmable Linear DC Supply"),
        ("ASSET-1006", "Xilinx Basys 3 Artix-7 FPGA Trainer Kit", "Microcontroller Kit", "Digilent", "Basys 3", "DIG-55190", ece_lab.id, "Cabinet C2, Slot 01", EquipmentCondition.GOOD.value, EquipmentStatus.OPERATIONAL.value, "Artix-7 FPGA Trainer Board for Digital Logic & VLSI"),
        ("ASSET-1007", "Hakko FX-888D Digital Soldering Station", "Soldering Station", "Hakko", "FX-888D", "HAK-33012", ece_lab.id, "Rework Island 01", EquipmentCondition.FAIR.value, EquipmentStatus.UNDER_MAINTENANCE.value, "70W Digital Temperature-Controlled Soldering Station"),
        ("ASSET-1008", "Fluke 87V Industrial Multimeter", "Test Instrument", "Fluke", "87V", "FLK-99104", ece_lab.id, "Instrument Locker 02", EquipmentCondition.EXCELLENT.value, EquipmentStatus.OPERATIONAL.value, "True-RMS Digital Multimeter with Temperature Probe"),
        ("ASSET-1009", "Dell Precision 3660 Tower Workstation", "Workstation", "Dell", "Precision 3660", "DEL-77001", cse_lab.id, "Desk A-01", EquipmentCondition.EXCELLENT.value, EquipmentStatus.OPERATIONAL.value, "Intel i7-13700, 32GB RAM, NVIDIA RTX A2000, Ubuntu 24.04"),
        ("ASSET-1010", "Dell Precision 3660 Tower Workstation", "Workstation", "Dell", "Precision 3660", "DEL-77002", cse_lab.id, "Desk A-02", EquipmentCondition.GOOD.value, EquipmentStatus.OPERATIONAL.value, "Intel i7-13700, 32GB RAM, NVIDIA RTX A2000, Ubuntu 24.04"),
        ("ASSET-1011", "Dell Precision 3660 Tower Workstation", "Workstation", "Dell", "Precision 3660", "DEL-77003", cse_lab.id, "Desk A-03", EquipmentCondition.POOR.value, EquipmentStatus.FAULTY.value, "Intel i7-13700, 32GB RAM, NVIDIA RTX A2000, Ubuntu 24.04"),
        ("ASSET-1012", "HP Z2 G9 Small Form Workstation", "Workstation", "HP", "Z2 G9", "HPZ-66120", cse_lab.id, "Desk B-01", EquipmentCondition.GOOD.value, EquipmentStatus.OPERATIONAL.value, "Intel i7-12700, 16GB RAM, 1TB NVMe SSD"),
        ("ASSET-1013", "Cisco Catalyst 2960-X 24-Port Switch", "Network Switch", "Cisco", "WS-C2960X", "CSC-22019", cse_lab.id, "Server Rack R1, U4", EquipmentCondition.EXCELLENT.value, EquipmentStatus.OPERATIONAL.value, "24x Gigabit Ethernet Managed L2/L3 Switch"),
        ("ASSET-1014", "Dell PowerEdge R750 Rack Server", "Server Rack", "Dell", "R750", "DPE-40012", cse_lab.id, "Server Rack R1, U10", EquipmentCondition.GOOD.value, EquipmentStatus.OPERATIONAL.value, "Dual Xeon Silver, 128GB ECC RAM, Virtualization Host"),
        ("ASSET-1015", "Epson EB-X51 XGA Lab Projector", "Projector", "Epson", "EB-X51", "EPS-11290", cse_lab.id, "Ceiling Mount Center", EquipmentCondition.FAIR.value, EquipmentStatus.UNDER_MAINTENANCE.value, "3800 Lumens 3LCD Classroom & Lab Projector"),
        ("ASSET-1016", "APC Smart-UPS 3000VA Rack Mount", "Power Backup", "APC", "SMT3000RM", "APC-50811", cse_lab.id, "Server Rack R1, U1", EquipmentCondition.GOOD.value, EquipmentStatus.OPERATIONAL.value, "3000VA / 2700W Sinewave Online UPS"),
        ("ASSET-1017", "Prusa i3 MK3S+ 3D Printer", "3D Printer", "Prusa Research", "MK3S+", "PRU-90121", mech_lab.id, "Additive Bay 01", EquipmentCondition.GOOD.value, EquipmentStatus.OPERATIONAL.value, "FDM 3D Printer, 250x210x210 mm build volume"),
        ("ASSET-1018", "Ultimaker S3 Dual Extrusion 3D Printer", "3D Printer", "Ultimaker", "S3", "ULT-90122", mech_lab.id, "Additive Bay 02", EquipmentCondition.POOR.value, EquipmentStatus.FAULTY.value, "Dual-extrusion composite-ready 3D printer"),
        ("ASSET-1019", "MTAB Denford CNC Lathe Trainer", "CNC Trainer", "MTAB", "Turn-200", "MTB-30114", mech_lab.id, "Machining Zone 01", EquipmentCondition.GOOD.value, EquipmentStatus.OPERATIONAL.value, "2-Axis Benchtop CNC Turning Center with Fanuc Emulation"),
        ("ASSET-1020", "Instron 3369 Universal Testing Machine", "Testing Rig", "Instron", "3369", "INS-71200", mech_lab.id, "Materials Bay 03", EquipmentCondition.EXCELLENT.value, EquipmentStatus.OPERATIONAL.value, "50 kN Dual-Column Tensile & Compression Tester"),
        ("ASSET-1021", "Fluke TiS20+ Thermal Imaging Camera", "Thermal Analyzer", "Fluke", "TiS20+", "FLK-88320", mech_lab.id, "Thermal Locker 01", EquipmentCondition.GOOD.value, EquipmentStatus.OPERATIONAL.value, "Infrared Thermal Camera (-20°C to 150°C)"),
        ("ASSET-1022", "Kirloskar 4-Stroke Diesel Engine Test Rig", "Testing Rig", "Kirloskar", "TV1-DI", "KIR-11805", mech_lab.id, "IC Engine Bay 02", EquipmentCondition.FAIR.value, EquipmentStatus.OPERATIONAL.value, "Single-cylinder water-cooled computerized engine test rig"),
    ]

    equipment_objs = []
    for item in equipment_specs:
        eq = Equipment(
            asset_id=item[0],
            name=item[1],
            category=item[2],
            manufacturer=item[3],
            model_number=item[4],
            serial_number=item[5],
            laboratory_id=item[6],
            location_detail=item[7],
            condition=item[8],
            status=item[9],
            specifications=item[10],
            purchase_date="2024-07-15",
            warranty_expiry="2027-07-15",
        )
        equipment_objs.append(eq)
    db.add_all(equipment_objs)
    db.flush()

    eq_by_asset = {eq.asset_id: eq for eq in equipment_objs}

    # 4. Maintenance Reports & Activity Histories
    reports_data = [
        {
            "ticket_id": "TKT-2026-0001",
            "asset": "ASSET-1002",
            "reporter": student_2,
            "assignee": staff_ece,
            "title": "Channel 2 vertical gain drifting during lab session",
            "description": "Channel 2 shows a +0.4V DC offset and unstable trigger even after running auto-calibration with probe compensation.",
            "severity": ReportSeverity.HIGH.value,
            "status": ReportStatus.IN_PROGRESS.value,
            "created_days_ago": 4,
            "resolved_days_ago": None,
            "resolution_notes": None,
            "activities": [
                ("Report Submitted", None, ReportStatus.REPORTED.value, "Reported during Embedded Systems Lab batch B2.", student_2, 4),
                ("Status Updated", ReportStatus.REPORTED.value, ReportStatus.UNDER_REVIEW.value, "Verified offset on bench test.", staff_ece, 3),
                ("Report Assigned", ReportStatus.UNDER_REVIEW.value, ReportStatus.ASSIGNED.value, "Assigned to Suresh Nair for calibration check.", admin, 3),
                ("Status Updated", ReportStatus.ASSIGNED.value, ReportStatus.IN_PROGRESS.value, "Opened BNC input stage; awaiting replacement attenuator.", staff_ece, 2),
            ],
        },
        {
            "ticket_id": "TKT-2026-0002",
            "asset": "ASSET-1005",
            "reporter": student_2,
            "assignee": staff_ece,
            "title": "Output Channel 1 tripping over-current protection at 0.2A",
            "description": "Power supply immediately enters CC protection mode even with a 100-ohm resistive load connected.",
            "severity": ReportSeverity.CRITICAL.value,
            "status": ReportStatus.ASSIGNED.value,
            "created_days_ago": 2,
            "resolved_days_ago": None,
            "resolution_notes": None,
            "activities": [
                ("Report Submitted", None, ReportStatus.REPORTED.value, "Marked critical as bench 5 cannot power FPGA boards.", student_2, 2),
                ("Report Assigned", ReportStatus.REPORTED.value, ReportStatus.ASSIGNED.value, "Assigned to Suresh Nair for power stage inspection.", admin, 1),
            ],
        },
        {
            "ticket_id": "TKT-2026-0003",
            "asset": "ASSET-1011",
            "reporter": student_1,
            "assignee": None,
            "title": "Workstation fails to POST with 3 short beep codes",
            "description": "System powers on, fans spin at full speed, and emits 3 short memory beep codes with no display output.",
            "severity": ReportSeverity.HIGH.value,
            "status": ReportStatus.REPORTED.value,
            "created_days_ago": 1,
            "resolved_days_ago": None,
            "resolution_notes": None,
            "activities": [
                ("Report Submitted", None, ReportStatus.REPORTED.value, "Observed during OS lab practicals.", student_1, 1),
            ],
        },
        {
            "ticket_id": "TKT-2026-0004",
            "asset": "ASSET-1015",
            "reporter": student_1,
            "assignee": staff_ece,
            "title": "Projector lamp warning blinking amber and auto-shutoff",
            "description": "After 15 minutes of lecture projection, the lamp indicator blinks amber and the projector powers off.",
            "severity": ReportSeverity.MEDIUM.value,
            "status": ReportStatus.UNDER_REVIEW.value,
            "created_days_ago": 5,
            "resolved_days_ago": None,
            "resolution_notes": None,
            "activities": [
                ("Report Submitted", None, ReportStatus.REPORTED.value, "Reported after morning algorithms tutorial.", student_1, 5),
                ("Status Updated", ReportStatus.REPORTED.value, ReportStatus.UNDER_REVIEW.value, "Checking lamp hours and dust filter blockage.", staff_ece, 4),
            ],
        },
        {
            "ticket_id": "TKT-2026-0005",
            "asset": "ASSET-1018",
            "reporter": student_1,
            "assignee": staff_mech,
            "title": "Extruder nozzle #2 jammed with carbon-fiber PLA",
            "description": "Print core AA 0.4 shows feeder grinding and zero filament extrusion during prototype printing.",
            "severity": ReportSeverity.HIGH.value,
            "status": ReportStatus.IN_PROGRESS.value,
            "created_days_ago": 3,
            "resolved_days_ago": None,
            "resolution_notes": None,
            "activities": [
                ("Report Submitted", None, ReportStatus.REPORTED.value, "Submitted by robotics club project team.", student_1, 3),
                ("Report Assigned", ReportStatus.REPORTED.value, ReportStatus.ASSIGNED.value, "Assigned to Ananya Deshmukh.", admin, 2),
                ("Status Updated", ReportStatus.ASSIGNED.value, ReportStatus.IN_PROGRESS.value, "Performing hot-pull cleaning and replacing PTFE coupler.", staff_mech, 1),
            ],
        },
        {
            "ticket_id": "TKT-2026-0006",
            "asset": "ASSET-1007",
            "reporter": student_2,
            "assignee": staff_ece,
            "title": "Soldering iron tip not reaching set temperature",
            "description": "Display reads 350°C but solder does not melt cleanly; heater element resistance may be degraded.",
            "severity": ReportSeverity.MEDIUM.value,
            "status": ReportStatus.IN_PROGRESS.value,
            "created_days_ago": 6,
            "resolved_days_ago": None,
            "resolution_notes": None,
            "activities": [
                ("Report Submitted", None, ReportStatus.REPORTED.value, "Reported during PCB assembly session.", student_2, 6),
                ("Report Assigned", ReportStatus.REPORTED.value, ReportStatus.ASSIGNED.value, "Assigned to Suresh Nair.", admin, 5),
                ("Status Updated", ReportStatus.ASSIGNED.value, ReportStatus.IN_PROGRESS.value, "Ordered replacement A1321 ceramic heater cartridge.", staff_ece, 4),
            ],
        },
        {
            "ticket_id": "TKT-2026-0007",
            "asset": "ASSET-1001",
            "reporter": student_2,
            "assignee": staff_ece,
            "title": "BNC probe ground clip broken on Channel 1",
            "description": "Alligator ground lead detached from the 10x passive probe collar.",
            "severity": ReportSeverity.LOW.value,
            "status": ReportStatus.RESOLVED.value,
            "created_days_ago": 24,
            "resolved_days_ago": 22,
            "resolution_notes": "Replaced 10x probe ground lead assembly and verified square wave compensation.",
            "activities": [
                ("Report Submitted", None, ReportStatus.REPORTED.value, "Reported during Analog Circuits lab.", student_2, 24),
                ("Report Assigned", ReportStatus.REPORTED.value, ReportStatus.ASSIGNED.value, "Assigned to Suresh Nair.", admin, 23),
                ("Status Updated", ReportStatus.ASSIGNED.value, ReportStatus.RESOLVED.value, "Installed spare Tektronix ground lead.", staff_ece, 22),
            ],
        },
        {
            "ticket_id": "TKT-2026-0008",
            "asset": "ASSET-1017",
            "reporter": student_1,
            "assignee": staff_mech,
            "title": "PEI print bed adhesion loss on corner",
            "description": "First layer warping on front-left quadrant of PEI spring steel sheet.",
            "severity": ReportSeverity.LOW.value,
            "status": ReportStatus.CLOSED.value,
            "created_days_ago": 45,
            "resolved_days_ago": 43,
            "resolution_notes": "Cleaned PEI sheet with IPA, recalibrated Z-offset (-1.12mm), and verified test print.",
            "activities": [
                ("Report Submitted", None, ReportStatus.REPORTED.value, "Reported by CAD/CAM batch.", student_1, 45),
                ("Report Assigned", ReportStatus.REPORTED.value, ReportStatus.ASSIGNED.value, "Assigned to Ananya Deshmukh.", admin, 44),
                ("Status Updated", ReportStatus.ASSIGNED.value, ReportStatus.RESOLVED.value, "Bed leveled and Z-offset calibrated.", staff_mech, 43),
                ("Status Updated", ReportStatus.RESOLVED.value, ReportStatus.CLOSED.value, "Verified stable over 5 subsequent print jobs.", admin, 41),
            ],
        },
    ]

    for rdata in reports_data:
        eq = eq_by_asset[rdata["asset"]]
        created_at = now - timedelta(days=rdata["created_days_ago"])
        resolved_at = (
            now - timedelta(days=rdata["resolved_days_ago"])
            if rdata["resolved_days_ago"] is not None
            else None
        )
        report = MaintenanceReport(
            ticket_id=rdata["ticket_id"],
            equipment_id=eq.id,
            reported_by_id=rdata["reporter"].id,
            assigned_to_id=rdata["assignee"].id if rdata["assignee"] else None,
            title=rdata["title"],
            description=rdata["description"],
            severity=rdata["severity"],
            status=rdata["status"],
            resolution_notes=rdata["resolution_notes"],
            resolved_at=resolved_at,
            created_at=created_at,
            updated_at=resolved_at or created_at,
        )
        db.add(report)
        db.flush()

        for action, from_s, to_s, comment, actor, days_ago in rdata["activities"]:
            db.add(
                MaintenanceActivity(
                    report_id=report.id,
                    actor_id=actor.id,
                    action=action,
                    from_status=from_s,
                    to_status=to_s,
                    comment=comment,
                    created_at=now - timedelta(days=days_ago),
                )
            )

    db.commit()
