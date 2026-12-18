"""Milestone 4 API integration tests: Authenticated, ownership-scoped /api/v1/journeys endpoints."""
from datetime import date, timedelta
import logging

from sqlalchemy import event

from app.models.journey import Journey
from app.services import auth_service
from app.services.time_authority import get_authoritative_today


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_all_journey_endpoints_require_authentication(anon_client):
    endpoints = [
        ("GET", "/api/v1/journeys/"),
        ("POST", "/api/v1/journeys/"),
        ("POST", "/api/v1/journeys/finalize-overdue"),
        ("PUT", "/api/v1/journeys/commitments/1/execution"),
        ("POST", "/api/v1/journeys/commitments/1/reschedule"),
        ("GET", "/api/v1/journeys/1"),
        ("PATCH", "/api/v1/journeys/1"),
        ("DELETE", "/api/v1/journeys/1"),
        ("POST", "/api/v1/journeys/1/restore"),
        ("DELETE", "/api/v1/journeys/1/permanent"),
        ("POST", "/api/v1/journeys/1/pause"),
        ("POST", "/api/v1/journeys/1/resume"),
        ("GET", "/api/v1/journeys/1/templates"),
        ("POST", "/api/v1/journeys/1/templates"),
        ("PATCH", "/api/v1/journeys/1/templates/1"),
        ("DELETE", "/api/v1/journeys/1/templates/1"),
        ("GET", "/api/v1/journeys/1/day"),
        ("POST", "/api/v1/journeys/1/day/materialize"),
        ("PATCH", "/api/v1/journeys/1/day/note"),
        ("POST", "/api/v1/journeys/1/day/finalize"),
        ("GET", "/api/v1/journeys/1/intelligence/weekly"),
        ("GET", "/api/v1/journeys/1/timeline"),
    ]

    for method, path in endpoints:
        r_no_auth = anon_client.request(method, path)
        assert r_no_auth.status_code == 401, f"{method} {path} missing auth -> {r_no_auth.status_code}"
        assert "bearer" in r_no_auth.headers.get("www-authenticate", "").lower()

        r_bad_auth = anon_client.request(method, path, headers=_auth("los_invalid_token"))
        assert r_bad_auth.status_code == 401, f"{method} {path} bad auth -> {r_bad_auth.status_code}"


def test_journey_crud_spoofing_ignored_and_cross_user_returns_404(client, db_session):
    alice = auth_service.create_user(db_session, "api_alice", "Alice", "UTC")
    bob = auth_service.create_user(db_session, "api_bob", "Bob", "UTC")
    _, tok_a = auth_service.issue_token(db_session, alice)
    _, tok_b = auth_service.issue_token(db_session, bob)

    # Caller tries to spoof owner_user_id in payload -> ignored; owner is always authenticated Alice
    create_resp = client.post(
        "/api/v1/journeys/",
        json={
            "title": "Developer Journey",
            "category": "Learning",
            "target_active_days": 90,
            "owner_user_id": bob.id,
            "templates": [
                {
                    "title": "DSA Practice",
                    "category": "Learning",
                    "metric_type": "numeric",
                    "target_value": 2,
                    "unit": "questions",
                    "planned_duration_minutes": 45,
                }
            ],
        },
        headers=_auth(tok_a),
    )
    assert create_resp.status_code == 201
    detail = create_resp.json()
    jid = detail["overview"]["id"]
    tid = detail["templates"][0]["id"]
    assert detail["overview"]["target_active_days"] == 90
    assert detail["overview"]["journey_progress_pct"] == 0.0

    # Confirm DB owner is Alice, not spoofed Bob
    j_row = db_session.get(Journey, jid)
    assert j_row is not None and j_row.owner_user_id == alice.id

    # Materialize today so Alice also has a daily commitment ID
    mat_resp = client.post(f"/api/v1/journeys/{jid}/day/materialize", headers=_auth(tok_a))
    assert mat_resp.status_code == 200
    cid = mat_resp.json()["commitments"][0]["id"]

    # Bob sees empty journey list and gets 404 on every single Alice resource ID
    bob_list = client.get("/api/v1/journeys/", headers=_auth(tok_b))
    assert bob_list.status_code == 200
    assert bob_list.json() == []

    tomorrow = (get_authoritative_today(alice) + timedelta(days=1)).isoformat()
    cross_calls = [
        ("GET", f"/api/v1/journeys/{jid}", None),
        ("PATCH", f"/api/v1/journeys/{jid}", {"title": "Stolen"}),
        ("DELETE", f"/api/v1/journeys/{jid}", None),
        ("POST", f"/api/v1/journeys/{jid}/restore", {}),
        (
            "DELETE",
            f"/api/v1/journeys/{jid}/permanent",
            {"confirm_permanent": True, "confirm_title": "Developer Journey"},
        ),
        ("POST", f"/api/v1/journeys/{jid}/pause", {"reason": "Hijack"}),
        ("POST", f"/api/v1/journeys/{jid}/resume", None),
        ("GET", f"/api/v1/journeys/{jid}/templates", None),
        (
            "POST",
            f"/api/v1/journeys/{jid}/templates",
            {"title": "Injected", "category": "Learning"},
        ),
        ("PATCH", f"/api/v1/journeys/{jid}/templates/{tid}", {"title": "Hijacked"}),
        ("DELETE", f"/api/v1/journeys/{jid}/templates/{tid}", None),
        ("GET", f"/api/v1/journeys/{jid}/day", None),
        ("POST", f"/api/v1/journeys/{jid}/day/materialize", None),
        ("PATCH", f"/api/v1/journeys/{jid}/day/note", {"quick_note": "Hijack"}),
        ("POST", f"/api/v1/journeys/{jid}/day/finalize", None),
        ("GET", f"/api/v1/journeys/{jid}/intelligence/weekly", None),
        ("GET", f"/api/v1/journeys/{jid}/timeline", None),
        ("POST", f"/api/v1/journeys/finalize-overdue?journey_id={jid}", None),
        (
            "PUT",
            f"/api/v1/journeys/commitments/{cid}/execution",
            {"outcome": "completed"},
        ),
        (
            "POST",
            f"/api/v1/journeys/commitments/{cid}/reschedule",
            {"target_date": tomorrow},
        ),
    ]
    for method, path, body in cross_calls:
        resp = client.request(method, path, json=body, headers=_auth(tok_b))
        assert resp.status_code == 404, f"Cross-user {method} {path} returned {resp.status_code}"

    # Verify Alice's journey and commitment remained untouched
    check_a = client.get(f"/api/v1/journeys/{jid}/day", headers=_auth(tok_a))
    assert check_a.status_code == 200
    assert check_a.json()["journey_title"] == "Developer Journey"
    assert check_a.json()["commitments"][0]["outcome"] == "pending"


def test_templates_management_and_snapshot_preservation_via_api(client, db_session):
    user = auth_service.create_user(db_session, "api_tpl", "Tpl User", "UTC")
    _, tok = auth_service.issue_token(db_session, user)

    jid = client.post(
        "/api/v1/journeys/",
        json={
            "title": "Snapshot Journey",
            "templates": [
                {
                    "title": "Java Revision",
                    "category": "Learning",
                    "metric_type": "duration",
                    "target_value": 45,
                    "unit": "mins",
                    "planned_duration_minutes": 45,
                }
            ],
        },
        headers=_auth(tok),
    ).json()["overview"]["id"]

    # Materialize today & log 30 of 45
    day = client.post(f"/api/v1/journeys/{jid}/day/materialize", headers=_auth(tok)).json()
    cid = day["commitments"][0]["id"]
    client.put(
        f"/api/v1/journeys/commitments/{cid}/execution",
        json={"actual_value": 30, "actual_duration_minutes": 30},
        headers=_auth(tok),
    )

    # Create second template & update first template (future-only) & retire first template
    t2 = client.post(
        f"/api/v1/journeys/{jid}/templates",
        json={"title": "Running", "category": "Health", "metric_type": "binary", "apply_to_today": False},
        headers=_auth(tok),
    )
    assert t2.status_code == 201

    tpls = client.get(f"/api/v1/journeys/{jid}/templates", headers=_auth(tok)).json()
    assert len(tpls) == 2

    t1_id = tpls[0]["id"]
    upd = client.patch(
        f"/api/v1/journeys/{jid}/templates/{t1_id}",
        json={"title": "Advanced Java", "category": "Projects", "target_value": 90, "planned_duration_minutes": 90},
        headers=_auth(tok),
    )
    assert upd.status_code == 200
    assert upd.json()["title"] == "Advanced Java"

    ret = client.delete(f"/api/v1/journeys/{jid}/templates/{t1_id}", headers=_auth(tok))
    assert ret.status_code == 200
    assert ret.json()["active"] is False

    active_only = client.get(f"/api/v1/journeys/{jid}/templates", headers=_auth(tok)).json()
    with_retired = client.get(
        f"/api/v1/journeys/{jid}/templates?include_retired=true", headers=_auth(tok)
    ).json()
    assert len(active_only) == 1
    assert len(with_retired) == 2

    # Today's already-materialized snapshot keeps original planned target/title/category!
    day_after = client.get(f"/api/v1/journeys/{jid}/day", headers=_auth(tok)).json()
    assert len(day_after["commitments"]) == 1
    snap = day_after["commitments"][0]
    assert snap["title"] == "Java Revision"
    assert snap["category"] == "Learning"
    assert snap["planned_target_value"] == 45
    assert snap["planned_duration_minutes"] == 45


def test_materialization_execution_partial_duration_zero_and_idempotency(client, db_session):
    user = auth_service.create_user(db_session, "api_exec", "Exec User", "UTC")
    _, tok = auth_service.issue_token(db_session, user)

    jid = client.post(
        "/api/v1/journeys/",
        json={
            "title": "Execution API Test",
            "templates": [
                {"title": "DSA", "category": "Learning", "metric_type": "binary", "planned_duration_minutes": 60},
                {
                    "title": "Reading",
                    "category": "Personal Growth",
                    "metric_type": "numeric",
                    "target_value": 20,
                    "unit": "pages",
                    "planned_duration_minutes": 40,
                },
                {"title": "Workout", "category": "Health", "metric_type": "binary", "planned_duration_minutes": 30},
            ],
        },
        headers=_auth(tok),
    ).json()["overview"]["id"]

    # Idempotent repeated POST materialize
    m1 = client.post(f"/api/v1/journeys/{jid}/day/materialize", headers=_auth(tok))
    m2 = client.post(f"/api/v1/journeys/{jid}/day/materialize", headers=_auth(tok))
    assert m1.status_code == 200 and m2.status_code == 200
    assert [c["id"] for c in m1.json()["commitments"]] == [c["id"] for c in m2.json()["commitments"]]

    c1, c2, c3 = m1.json()["commitments"]

    # 1. Binary completed WITHOUT duration -> actual_duration_minutes stays NULL ("Time not logged")
    r1 = client.put(
        f"/api/v1/journeys/commitments/{c1['id']}/execution",
        json={"outcome": "completed"},
        headers=_auth(tok),
    )
    assert r1.status_code == 200
    d1 = r1.json()
    assert d1["commitments"][0]["actual_duration_minutes"] is None
    assert d1["time_realization_pct"] is None
    assert d1["timed_commitments_logged"] == 0
    assert "time_efficiency" not in d1 and "time_efficiency_pct" not in d1

    # 2. Explicit actual_duration_minutes = 0 is valid!
    r2 = client.put(
        f"/api/v1/journeys/commitments/{c2['id']}/execution",
        json={"actual_value": 10, "actual_duration_minutes": 0},
        headers=_auth(tok),
    )
    assert r2.status_code == 200
    d2 = r2.json()
    assert d2["commitments"][1]["outcome"] == "partial"
    assert d2["commitments"][1]["actual_duration_minutes"] == 0
    assert d2["timed_commitments_logged"] == 1
    assert d2["time_realization_pct"] == 0.0

    # 3. Skip c3 and validate execution score: (1.0 + 0.5 + 0.0) / 3 * 100 = 50.0%
    r3 = client.put(
        f"/api/v1/journeys/commitments/{c3['id']}/execution",
        json={"outcome": "skipped"},
        headers=_auth(tok),
    )
    assert r3.status_code == 200
    d3 = r3.json()
    assert d3["execution_score"] == 50.0
    assert d3["counts"]["skipped"] == 1
    assert d3["counts"]["missed"] == 0

    # Invalid negative duration -> 422
    bad_dur = client.put(
        f"/api/v1/journeys/commitments/{c1['id']}/execution",
        json={"actual_duration_minutes": -5},
        headers=_auth(tok),
    )
    assert bad_dur.status_code == 422


def test_reschedule_finalize_overdue_and_date_authority_via_api(client, db_session):
    user = auth_service.create_user(db_session, "api_resch", "Resch User", "UTC")
    _, tok = auth_service.issue_token(db_session, user)

    today = get_authoritative_today(user)
    past_start = (today - timedelta(days=2)).isoformat()
    yesterday = (today - timedelta(days=1)).isoformat()
    tomorrow = (today + timedelta(days=1)).isoformat()

    jid = client.post(
        "/api/v1/journeys/",
        json={
            "title": "Lifecycle Flow",
            "start_date": past_start,
            "templates": [
                {"title": "DSA", "category": "Learning"},
                {"title": "Project", "category": "Projects"},
            ],
        },
        headers=_auth(tok),
    ).json()["overview"]["id"]

    # Reject materializing past or future dates (422)
    assert (
        client.post(
            f"/api/v1/journeys/{jid}/day/materialize",
            json={"target_date": yesterday},
            headers=_auth(tok),
        ).status_code
        == 422
    )
    assert (
        client.post(
            f"/api/v1/journeys/{jid}/day/materialize",
            json={"target_date": tomorrow},
            headers=_auth(tok),
        ).status_code
        == 422
    )

    # Materialize today -> reschedule Project -> finalize today twice (idempotent)
    mat = client.post(f"/api/v1/journeys/{jid}/day/materialize", headers=_auth(tok)).json()
    dsa_id = mat["commitments"][0]["id"]
    proj_id = mat["commitments"][1]["id"]

    # Cannot reschedule into past -> 422
    assert (
        client.post(
            f"/api/v1/journeys/commitments/{proj_id}/reschedule",
            json={"target_date": yesterday},
            headers=_auth(tok),
        ).status_code
        == 422
    )

    resch = client.post(
        f"/api/v1/journeys/commitments/{proj_id}/reschedule",
        json={"target_date": tomorrow, "reason": "Move to tomorrow"},
        headers=_auth(tok),
    )
    assert resch.status_code == 200
    resch_data = resch.json()
    assert resch_data["destination_date"] == tomorrow
    assert resch_data["source_day"]["counts"]["rescheduled"] == 1
    assert resch_data["source_day"]["counts"]["missed"] == 0

    # Rescheduling same item again -> 409 Conflict
    assert (
        client.post(
            f"/api/v1/journeys/commitments/{proj_id}/reschedule",
            json={"target_date": tomorrow},
            headers=_auth(tok),
        ).status_code
        == 409
    )

    # Reject finalizing future date -> 422
    assert (
        client.post(
            f"/api/v1/journeys/{jid}/day/finalize",
            json={"target_date": tomorrow},
            headers=_auth(tok),
        ).status_code
        == 422
    )

    # Finalize today atomically -> DSA becomes missed, Project remains rescheduled; repeat is idempotent
    fin1 = client.post(f"/api/v1/journeys/{jid}/day/finalize", headers=_auth(tok))
    assert fin1.status_code == 200
    assert fin1.json()["marked_missed_count"] == 1
    assert fin1.json()["day"]["day_plan_status"] == "finalized"
    assert fin1.json()["day"]["counts"]["missed"] == 1
    assert fin1.json()["day"]["counts"]["rescheduled"] == 1

    fin2 = client.post(f"/api/v1/journeys/{jid}/day/finalize", headers=_auth(tok))
    assert fin2.status_code == 200
    assert fin2.json()["marked_missed_count"] == 0

    # Unmaterialized yesterday remains No Record even after explicit POST /finalize-overdue
    overdue = client.post(
        f"/api/v1/journeys/finalize-overdue?journey_id={jid}", headers=_auth(tok)
    )
    assert overdue.status_code == 200
    assert overdue.json()["finalized_plans_count"] == 0
    yest_view = client.get(
        f"/api/v1/journeys/{jid}/day?target_date={yesterday}", headers=_auth(tok)
    ).json()
    assert yest_view["day_state"] == "no_record"


def test_pause_resume_archive_restore_permanent_delete_and_complete(client, db_session):
    user = auth_service.create_user(db_session, "api_life", "Life User", "UTC")
    _, tok = auth_service.issue_token(db_session, user)

    today = get_authoritative_today(user)
    end_date = (today + timedelta(days=29)).isoformat()

    jid = client.post(
        "/api/v1/journeys/",
        json={
            "title": "30-Day Fitness",
            "category": "Health",
            "target_active_days": 30,
            "target_end_date": end_date,
        },
        headers=_auth(tok),
    ).json()["overview"]["id"]

    # Pause -> 409 on double pause or materialize while paused
    p1 = client.post(f"/api/v1/journeys/{jid}/pause", json={"reason": "Rest"}, headers=_auth(tok))
    assert p1.status_code == 200
    assert p1.json()["overview"]["status"] == "paused"
    assert (
        client.post(f"/api/v1/journeys/{jid}/pause", headers=_auth(tok)).status_code == 409
    )
    assert (
        client.post(f"/api/v1/journeys/{jid}/day/materialize", headers=_auth(tok)).status_code == 409
    )

    # Resume -> 409 on double resume
    r1 = client.post(f"/api/v1/journeys/{jid}/resume", headers=_auth(tok))
    assert r1.status_code == 200
    assert r1.json()["overview"]["status"] == "active"
    assert (
        client.post(f"/api/v1/journeys/{jid}/resume", headers=_auth(tok)).status_code == 409
    )

    # Extend & complete via PATCH
    upd = client.patch(
        f"/api/v1/journeys/{jid}",
        json={"target_active_days": 45, "target_end_date": (today + timedelta(days=44)).isoformat()},
        headers=_auth(tok),
    )
    assert upd.status_code == 200
    assert upd.json()["overview"]["target_active_days"] == 45

    comp = client.patch(
        f"/api/v1/journeys/{jid}", json={"status": "completed"}, headers=_auth(tok)
    )
    assert comp.status_code == 200
    assert comp.json()["overview"]["status"] == "completed"

    # Default DELETE archives & hides from default list while keeping detail accessible
    arch = client.delete(f"/api/v1/journeys/{jid}", headers=_auth(tok))
    assert arch.status_code == 200
    assert arch.json()["overview"]["status"] == "archived"
    assert client.get("/api/v1/journeys/", headers=_auth(tok)).json() == []
    assert len(client.get("/api/v1/journeys/?include_archived=true", headers=_auth(tok)).json()) == 1

    # Restore works cleanly
    rest = client.post(
        f"/api/v1/journeys/{jid}/restore",
        json={"restore_status": "active"},
        headers=_auth(tok),
    )
    assert rest.status_code == 200
    assert rest.json()["overview"]["status"] == "active"

    # Permanent delete rejects unconfirmed / wrong title (422) and deletes with exact confirmation
    assert (
        client.request(
            "DELETE",
            f"/api/v1/journeys/{jid}/permanent",
            json={"confirm_permanent": False, "confirm_title": "30-Day Fitness"},
            headers=_auth(tok),
        ).status_code
        == 422
    )
    assert (
        client.request(
            "DELETE",
            f"/api/v1/journeys/{jid}/permanent",
            json={"confirm_permanent": True, "confirm_title": "Wrong"},
            headers=_auth(tok),
        ).status_code
        == 422
    )
    perm = client.request(
        "DELETE",
        f"/api/v1/journeys/{jid}/permanent",
        json={"confirm_permanent": True, "confirm_title": "30-Day Fitness"},
        headers=_auth(tok),
    )
    assert perm.status_code == 200
    assert perm.json() == {"deleted": True, "journey_id": jid}
    assert client.get(f"/api/v1/journeys/{jid}", headers=_auth(tok)).status_code == 404


def test_http_get_endpoints_are_strictly_read_only_and_reports_work(
    client, db_session, caplog
):
    caplog.set_level(logging.DEBUG)
    user = auth_service.create_user(db_session, "api_ro", "RO User", "UTC")
    _, tok = auth_service.issue_token(db_session, user)

    today = get_authoritative_today(user)
    yesterday = (today - timedelta(days=1)).isoformat()

    jid = client.post(
        "/api/v1/journeys/",
        json={
            "title": "Intelligence Journey",
            "start_date": yesterday,
            "templates": [
                {
                    "title": "DSA",
                    "category": "Learning",
                    "planned_duration_minutes": 60,
                    "planned_time_block": "morning",
                },
                {
                    "title": "Backend API",
                    "category": "Projects",
                    "planned_duration_minutes": 60,
                    "planned_time_block": "afternoon",
                },
                {
                    "title": "Reading",
                    "category": "Personal Growth",
                    "planned_duration_minutes": 30,
                    "planned_time_block": "evening",
                },
            ],
        },
        headers=_auth(tok),
    ).json()["overview"]["id"]

    mat = client.post(f"/api/v1/journeys/{jid}/day/materialize", headers=_auth(tok)).json()
    for c in mat["commitments"][:2]:
        client.put(
            f"/api/v1/journeys/commitments/{c['id']}/execution",
            json={"outcome": "completed", "actual_duration_minutes": 50},
            headers=_auth(tok),
        )
    client.patch(
        f"/api/v1/journeys/{jid}/day/note",
        json={"biggest_win": "Completed DSA & API sprint"},
        headers=_auth(tok),
    )

    writes: list[str] = []

    def _capture(_c, _cur, stmt, _p, _ctx, _many):
        verb = stmt.lstrip().split(" ", 1)[0].upper()
        if verb in ("INSERT", "UPDATE", "DELETE", "REPLACE"):
            writes.append(stmt)

    eng = db_session.get_bind()
    event.listen(eng, "before_cursor_execute", _capture)
    try:
        r_list = client.get("/api/v1/journeys/", headers=_auth(tok))
        r_detail = client.get(f"/api/v1/journeys/{jid}", headers=_auth(tok))
        r_tpl = client.get(f"/api/v1/journeys/{jid}/templates", headers=_auth(tok))
        r_today = client.get(f"/api/v1/journeys/{jid}/day", headers=_auth(tok))
        r_yest = client.get(
            f"/api/v1/journeys/{jid}/day?target_date={yesterday}", headers=_auth(tok)
        )
        r_week = client.get(f"/api/v1/journeys/{jid}/intelligence/weekly", headers=_auth(tok))
        r_tl = client.get(f"/api/v1/journeys/{jid}/timeline", headers=_auth(tok))
    finally:
        event.remove(eng, "before_cursor_execute", _capture)

    assert writes == []
    assert all(
        r.status_code == 200
        for r in (r_list, r_detail, r_tpl, r_today, r_yest, r_week, r_tl)
    )

    assert r_yest.json()["day_state"] == "no_record"
    today_body = r_today.json()
    assert today_body["execution_score"] == 66.7
    assert today_body["report_summary"]["biggest_win"] == "Completed DSA & API sprint"
    assert len(today_body["category_comparison"]) == 3
    assert today_body["time_realization_pct"] == 83.3  # 100m actual / 120m planned_for_logged

    week_body = r_week.json()
    assert week_body["scored_days_count"] == 1
    assert week_body["weekly_avg_execution_score"] == 66.7
    assert week_body["time_block_insights"] is not None

    tl_body = r_tl.json()
    assert tl_body["earliest_date"] == yesterday
    assert any(n["date"] == yesterday and n["day_state"] == "no_record" for n in tl_body["nodes"])

    # Ensure raw token never leaked into any response body or logs
    for r in (r_list, r_detail, r_tpl, r_today, r_yest, r_week, r_tl):
        assert tok not in r.text
    assert tok not in caplog.text
