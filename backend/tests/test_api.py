def _login(client, email: str, password: str) -> str:
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return res.json()["access_token"]


def _auth_header(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_register_login_and_me(client):
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Rohan Verma",
            "email": "rohan@college.edu.in",
            "password": "Password123",
            "department": "CSE",
            "roll_or_employee_id": "23CSE101",
        },
    )
    assert reg.status_code == 201
    data = reg.json()
    assert data["user"]["role"] == "student"
    token = data["access_token"]

    # Duplicate email rejected
    dup = client.post(
        "/api/auth/register",
        json={
            "full_name": "Rohan Duplicate",
            "email": "rohan@college.edu.in",
            "password": "Password123",
        },
    )
    assert dup.status_code == 409

    # /me returns current user
    me = client.get("/api/auth/me", headers=_auth_header(token))
    assert me.status_code == 200
    assert me.json()["email"] == "rohan@college.edu.in"

    # Invalid login rejected
    bad = client.post(
        "/api/auth/login",
        json={"email": "rohan@college.edu.in", "password": "WrongPassword"},
    )
    assert bad.status_code == 401


def test_role_permissions_and_unauthorized_access(client, seeded_entities):
    # Unauthenticated request rejected
    unauth = client.get("/api/equipment")
    assert unauth.status_code == 401

    student_token = _login(client, "student@test.edu.in", "StudentPass123")
    staff_token = _login(client, "staff@test.edu.in", "StaffPass123")
    admin_token = _login(client, "admin@test.edu.in", "AdminPass123")

    # Student cannot create laboratory or view all users
    lab_payload = {
        "name": "AI Lab",
        "code": "CSE-301",
        "department": "CSE",
        "building": "Block A",
        "floor": "3rd Floor",
        "room_number": "A-301",
    }
    assert client.post("/api/laboratories", json=lab_payload, headers=_auth_header(student_token)).status_code == 403
    assert client.post("/api/laboratories", json=lab_payload, headers=_auth_header(staff_token)).status_code == 403
    assert client.get("/api/users", headers=_auth_header(student_token)).status_code == 403
    assert client.get("/api/users", headers=_auth_header(staff_token)).status_code == 403

    # Admin can create laboratory and list users
    lab_res = client.post("/api/laboratories", json=lab_payload, headers=_auth_header(admin_token))
    assert lab_res.status_code == 201
    assert client.get("/api/users", headers=_auth_header(admin_token)).status_code == 200


def test_equipment_crud_and_qr(client, seeded_entities):
    student_token = _login(client, "student@test.edu.in", "StudentPass123")
    staff_token = _login(client, "staff@test.edu.in", "StaffPass123")
    lab_id = seeded_entities["lab"].id

    # Student cannot create equipment
    create_payload = {
        "asset_id": "ASSET-9002",
        "name": "Function Generator",
        "category": "Signal Generator",
        "laboratory_id": lab_id,
        "location_detail": "Bench 4",
        "condition": "good",
        "status": "operational",
    }
    assert client.post("/api/equipment", json=create_payload, headers=_auth_header(student_token)).status_code == 403

    # Staff can create, update, and change status
    created = client.post("/api/equipment", json=create_payload, headers=_auth_header(staff_token))
    assert created.status_code == 201
    eq_id = created.json()["id"]

    updated = client.patch(
        f"/api/equipment/{eq_id}/status",
        json={"status": "under_maintenance", "condition": "fair"},
        headers=_auth_header(staff_token),
    )
    assert updated.status_code == 200
    assert updated.json()["status"] == "under_maintenance"

    # Public QR view returns equipment without exposing private user data
    pub = client.get("/api/equipment/public/ASSET-9002")
    assert pub.status_code == 200
    pub_json = pub.json()
    assert pub_json["asset_id"] == "ASSET-9002"
    assert "email" not in pub_json

    # QR PNG endpoint returns valid PNG
    qr = client.get("/api/equipment/ASSET-9002/qr?download=true")
    assert qr.status_code == 200
    assert qr.headers["content-type"] == "image/png"
    assert qr.content.startswith(b"\x89PNG")


def test_maintenance_workflow_and_student_restrictions(client, seeded_entities):
    student_token = _login(client, "student@test.edu.in", "StudentPass123")
    staff_token = _login(client, "staff@test.edu.in", "StaffPass123")
    eq_id = seeded_entities["equipment"].id
    staff_id = seeded_entities["staff"].id

    # Student submits fault report
    report_res = client.post(
        "/api/maintenance/reports",
        data={
            "equipment_id": str(eq_id),
            "title": "Display flicker on boot",
            "description": "Screen flickers continuously for 30 seconds after power on.",
            "severity": "high",
        },
        headers=_auth_header(student_token),
    )
    assert report_res.status_code == 201
    report = report_res.json()
    report_id = report["id"]
    assert report["ticket_id"].startswith("TKT-")
    assert report["status"] == "Reported"
    assert len(report["activities"]) == 1

    # Student CANNOT mark their own report as Resolved
    student_resolve = client.patch(
        f"/api/maintenance/reports/{report_id}/status",
        json={"status": "Resolved", "resolution_notes": "Fixed it myself"},
        headers=_auth_header(student_token),
    )
    assert student_resolve.status_code == 403

    # Staff assigns report
    assign_res = client.post(
        f"/api/maintenance/reports/{report_id}/assign",
        json={"assigned_to_id": staff_id, "comment": "Taking ownership"},
        headers=_auth_header(staff_token),
    )
    assert assign_res.status_code == 200
    assert assign_res.json()["status"] == "Assigned"
    assert assign_res.json()["assigned_to_id"] == staff_id

    # Staff moves report to In Progress -> equipment becomes under_maintenance
    in_prog = client.patch(
        f"/api/maintenance/reports/{report_id}/status",
        json={"status": "In Progress", "comment": "Inspecting display ribbon cable"},
        headers=_auth_header(staff_token),
    )
    assert in_prog.status_code == 200
    assert in_prog.json()["status"] == "In Progress"
    assert in_prog.json()["equipment"]["status"] == "under_maintenance"

    # Staff resolves report -> equipment returns to operational and resolved_at is populated
    resolved = client.patch(
        f"/api/maintenance/reports/{report_id}/status",
        json={
            "status": "Resolved",
            "comment": "Reseated display cable and verified.",
            "resolution_notes": "Display ribbon reseated; passed 2-hour soak test.",
        },
        headers=_auth_header(staff_token),
    )
    assert resolved.status_code == 200
    res_json = resolved.json()
    assert res_json["status"] == "Resolved"
    assert res_json["resolved_at"] is not None
    assert res_json["equipment"]["status"] == "operational"
    assert len(res_json["activities"]) == 4
