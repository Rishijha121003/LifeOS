from datetime import date, datetime, timezone

from app.services import auth_service


def test_day_focus_sessions_and_reminders_end_to_end(client):
    task_res = client.post("/api/v1/tasks/", json={"title": "Deep Work"})
    assert task_res.status_code == 201
    task_id = task_res.json()["id"]

    fs = client.post(
        "/api/v1/day/focus-sessions",
        json={"title": "Deep Work Sprint", "task_id": task_id, "duration_minutes": 25},
    )
    assert fs.status_code == 201
    fs_id = fs.json()["id"]
    assert fs.json()["status"] == "running"

    fs_done = client.patch(
        f"/api/v1/day/focus-sessions/{fs_id}",
        json={"status": "completed", "elapsed_seconds": 1500},
    )
    assert fs_done.status_code == 200
    assert fs_done.json()["status"] == "completed"

    rem = client.post(
        "/api/v1/day/reminders",
        json={
            "title": "Submit PR",
            "linked_task_id": task_id,
            "remind_at": datetime(2026, 12, 18, 9, 0, tzinfo=timezone.utc).isoformat(),
        },
    )
    assert rem.status_code == 201
    rem_id = rem.json()["id"]

    rem_done = client.patch(f"/api/v1/day/reminders/{rem_id}", json={"status": "completed"})
    assert rem_done.status_code == 200
    assert rem_done.json()["status"] == "completed"
    assert client.delete(f"/api/v1/day/reminders/{rem_id}").status_code == 204


def test_health_routines_workouts_and_checkins(client):
    r = client.post(
        "/api/v1/health/routines",
        json={"title": "Morning Stretch", "routine_type": "morning", "items": ["Water", "Mobility"]},
    )
    assert r.status_code == 201
    rid = r.json()["id"]

    today_str = date.today().isoformat()
    logged = client.post(
        f"/api/v1/health/routines/{rid}/log",
        json={"log_date": today_str, "completed_items": ["Water", "Mobility"], "completed": True},
    )
    assert logged.status_code == 200
    assert logged.json()["today_completed"] is True

    w = client.post(
        "/api/v1/health/workouts",
        json={
            "workout_date": today_str,
            "title": "Upper Body",
            "workout_type": "strength",
            "duration_minutes": 45,
            "intensity": "high",
            "exercises": [{"name": "Pushups", "sets": 3, "reps": "15"}],
        },
    )
    assert w.status_code == 201
    assert len(w.json()["exercises"]) == 1

    chk = client.put(
        "/api/v1/health/checkins",
        json={"checkin_date": today_str, "energy_level": 4, "mood": "great", "sleep_hours": 7.5},
    )
    assert chk.status_code == 200
    assert chk.json()["energy_level"] == 4


def test_home_money_accounts_budgets_meals_and_groceries(client):
    acc = client.post(
        "/api/v1/money/accounts",
        json={"name": "HDFC Savings", "account_type": "bank", "balance": 10000.0},
    )
    assert acc.status_code == 201
    acc_id = acc.json()["id"]
    assert acc.json()["currency"] == "INR"

    budget = client.put(
        "/api/v1/money/budgets",
        json={"category": "Food", "month_key": "2026-12", "limit_amount": 5000.0},
    )
    assert budget.status_code == 200

    tx = client.post(
        "/api/v1/money/transactions",
        json={
            "account_id": acc_id,
            "tx_type": "expense",
            "amount": 450.0,
            "category": "Food",
            "description": "Lunch",
            "tx_date": "2026-12-17",
        },
    )
    assert tx.status_code == 201

    budgets = client.get("/api/v1/money/budgets?month_key=2026-12").json()
    assert budgets[0]["spent_amount"] == 450.0
    assert budgets[0]["remaining_amount"] == 4550.0

    sg = client.post(
        "/api/v1/money/savings-goals",
        json={"title": "Emergency Fund", "target_amount": 50000.0, "current_amount": 10000.0},
    )
    assert sg.status_code == 201

    meal = client.post(
        "/api/v1/money/meals",
        json={
            "meal_date": "2026-12-18",
            "meal_slot": "dinner",
            "title": "Paneer Bhurji",
            "ingredients": ["Paneer", "Onion", "Tomato"],
        },
    )
    assert meal.status_code == 201
    compiled = client.post(f"/api/v1/money/meals/{meal.json()['id']}/compile-groceries")
    assert compiled.status_code == 200
    assert len(compiled.json()) == 3


def test_notebook_vision_board_and_capture_assistant(client):
    entry = client.post(
        "/api/v1/notebook/entries",
        json={"title": "System Design Notes", "content": "CAP theorem", "entry_type": "note"},
    )
    assert entry.status_code == 201

    vis = client.post(
        "/api/v1/notebook/vision-board",
        json={"title": "Backend Engineer Role", "category": "Career", "accent_color": "lavender"},
    )
    assert vis.status_code == 201

    # Capture Assistant parse + confirm for expense, idea, and task
    parsed_exp = client.post("/api/v1/capture/parse", json={"text": "spent ₹250 on lunch"})
    assert parsed_exp.status_code == 200
    assert parsed_exp.json()["kind"] == "expense"
    assert parsed_exp.json()["payload"]["amount"] == 250.0

    conf_exp = client.post(
        "/api/v1/capture/confirm",
        json={"kind": "expense", "payload": parsed_exp.json()["payload"]},
    )
    assert conf_exp.status_code == 201

    parsed_idea = client.post("/api/v1/capture/parse", json={"text": "idea: build spaced repetition"})
    assert parsed_idea.status_code == 200
    assert parsed_idea.json()["kind"] == "idea"
    assert (
        client.post(
            "/api/v1/capture/confirm",
            json={"kind": "idea", "payload": parsed_idea.json()["payload"]},
        ).status_code
        == 201
    )


def test_new_endpoints_enforce_auth_and_cross_user_isolation(anon_client, db_session):
    for ep in (
        "/api/v1/day/focus-sessions",
        "/api/v1/day/reminders",
        "/api/v1/health/routines",
        "/api/v1/money/accounts",
        "/api/v1/notebook/entries",
    ):
        assert anon_client.get(ep).status_code == 401

    u1 = auth_service.create_user(db_session, "u1_iso", "U1", "UTC")
    u2 = auth_service.create_user(db_session, "u2_iso", "U2", "UTC")
    _, t1 = auth_service.issue_token(db_session, u1)
    _, t2 = auth_service.issue_token(db_session, u2)
    h1 = {"Authorization": f"Bearer {t1}"}
    h2 = {"Authorization": f"Bearer {t2}"}

    r = anon_client.post(
        "/api/v1/health/routines",
        json={"title": "U1 Routine", "routine_type": "morning", "items": ["Stretch"]},
        headers=h1,
    )
    assert r.status_code == 201
    rid = r.json()["id"]
    assert anon_client.delete(f"/api/v1/health/routines/{rid}", headers=h2).status_code == 404
