from datetime import date, timedelta


def test_trackers_crud_and_logging_api(client):
    today = date.today()
    yesterday = today - timedelta(days=1)

    # 1. Create tracker
    create_res = client.post("/api/v1/trackers/", json={
        "name": "Water Intake",
        "category": "Health",
        "unit": "Liters (L)",
        "target_value": 3.0,
        "step_value": 0.5,
        "icon": "droplets",
        "color": "#3B82F6",
    })
    assert create_res.status_code == 201
    created = create_res.json()
    tid = created["id"]
    assert created["name"] == "Water Intake"
    assert created["today_total"] == 0.0

    # 2. Log entries on today and yesterday
    r1 = client.post(f"/api/v1/trackers/{tid}/log", json={"logged_date": today.isoformat(), "value": 1.5, "note": "Morning bottle"})
    assert r1.status_code == 201
    log_id = r1.json()["id"]

    r2 = client.post(f"/api/v1/trackers/{tid}/log", json={"logged_date": today.isoformat(), "value": 0.75})
    assert r2.status_code == 201

    r3 = client.post(f"/api/v1/trackers/{tid}/log", json={"logged_date": yesterday.isoformat(), "value": 2.5})
    assert r3.status_code == 201

    # 3. Verify aggregation
    list_res = client.get(f"/api/v1/trackers/?reference_date={today.isoformat()}")
    assert list_res.status_code == 200
    items = [t for t in list_res.json() if t["id"] == tid]
    assert len(items) == 1
    tr = items[0]
    assert tr["today_total"] == 2.25
    assert tr["target_percentage"] == 75.0
    assert len(tr["weekly_series"]) == 7
    assert tr["weekly_series"][-1]["total"] == 2.25
    assert tr["weekly_series"][-2]["total"] == 2.5

    # 4. Update tracker
    patch_res = client.patch(f"/api/v1/trackers/{tid}", json={"target_value": 2.5})
    assert patch_res.status_code == 200
    assert patch_res.json()["target_percentage"] == 90.0

    # 5. Delete a log
    del_log = client.delete(f"/api/v1/trackers/logs/{log_id}")
    assert del_log.status_code == 204

    # 6. Delete tracker (cascades logs)
    del_res = client.delete(f"/api/v1/trackers/{tid}")
    assert del_res.status_code == 204
    after = [t for t in client.get("/api/v1/trackers/").json() if t["id"] == tid]
    assert after == []


def test_tracker_activity_contribution_grid_independent_of_habits(client):
    # Ensure Trackers work with zero habits present
    assert client.get("/api/v1/habits/").json() == []

    ref = date(2026, 12, 12)
    create_res = client.post("/api/v1/trackers/", json={
        "name": "Daily DSA Practice",
        "category": "Study",
        "unit": "Hours",
        "target_value": 4.0,
        "step_value": 0.5,
        "icon": "clock",
        "color": "#7C3AED",
    })
    assert create_res.status_code == 201
    tid = create_res.json()["id"]

    # Intensity levels:
    # 0% -> 0
    # <=25% (1.0 / 4.0 = 0.25) -> 1
    # <=50% (2.0 / 4.0 = 0.50) -> 2
    # <100% (3.0 / 4.0 = 0.75) -> 3
    # >=100% (1.5 + 3.0 = 4.5 / 4.0) -> 4
    entries = [
        (ref - timedelta(days=4), 1.0),
        (ref - timedelta(days=3), 2.0),
        (ref - timedelta(days=2), 3.0),
        (ref, 1.5),
        (ref, 3.0),
    ]
    for d, val in entries:
        res = client.post(f"/api/v1/trackers/{tid}/log", json={"logged_date": d.isoformat(), "value": val})
        assert res.status_code == 201

    act_res = client.get(f"/api/v1/trackers/{tid}/activity?days=30&reference_date={ref.isoformat()}")
    assert act_res.status_code == 200
    body = act_res.json()
    assert body["tracker_id"] == tid
    assert body["tracker_name"] == "Daily DSA Practice"
    assert body["unit"] == "Hours"
    assert body["active_days"] == 4
    assert body["total_value"] == 10.5
    assert len(body["days"]) == 30

    by_date = {pt["date"]: pt for pt in body["days"]}
    assert by_date[(ref - timedelta(days=5)).isoformat()]["intensity_level"] == 0
    assert by_date[(ref - timedelta(days=5)).isoformat()]["log_count"] == 0
    assert by_date[(ref - timedelta(days=4)).isoformat()]["intensity_level"] == 1
    assert by_date[(ref - timedelta(days=3)).isoformat()]["intensity_level"] == 2
    assert by_date[(ref - timedelta(days=2)).isoformat()]["intensity_level"] == 3
    assert by_date[(ref - timedelta(days=1)).isoformat()]["intensity_level"] == 0
    assert by_date[ref.isoformat()]["total"] == 4.5
    assert by_date[ref.isoformat()]["intensity_level"] == 4
    assert by_date[ref.isoformat()]["log_count"] == 2

    # Range validation & 404 handling
    bad_days = client.get(f"/api/v1/trackers/{tid}/activity?days=7")
    assert bad_days.status_code == 422
    missing = client.get("/api/v1/trackers/999999/activity")
    assert missing.status_code == 404

    # Cleanup
    assert client.delete(f"/api/v1/trackers/{tid}").status_code == 204
