from datetime import date, datetime, timezone

from app.models.habit import Habit
from app.models.task import Task
from app.models.user import User
from app.services import auth_service, habit_service, time_authority
from app.services.daily_review_service import get_detailed_daily_task_stats


def test_timezone_boundary_affects_tasks_habits_reviews_and_analytics(
    monkeypatch, anon_client, db_session
):
    # 2026-12-17 20:00 UTC == 2026-12-18 01:30 Asia/Kolkata
    fixed_utc = datetime(2026, 12, 17, 20, 0, tzinfo=timezone.utc)
    monkeypatch.setattr(time_authority, "get_utc_now", lambda now_utc=None: fixed_utc)

    user = auth_service.create_user(db_session, "tz_user", "TZ User", "UTC")
    _, raw_token = auth_service.issue_token(db_session, user)
    headers = {"Authorization": f"Bearer {raw_token}"}

    # Task due on 2026-12-18 (tomorrow in UTC, today in Asia/Kolkata)
    db_session.add(
        Task(
            owner_user_id=user.id,
            title="IST Today Task",
            due_date=date(2026, 12, 18),
        )
    )
    habit = habit_service.create_habit(
        db_session,
        payload=type("H", (), {
            "title": "Hydrate",
            "description": None,
            "frequency_type": "daily",
            "target_days_per_week": 7,
            "priority": "medium",
        })(),
        owner_user_id=user.id,
    )
    habit_service.log_habit_completion(db_session, habit.id, date(2026, 12, 16))
    db_session.commit()

    # In UTC (today=2026-12-17): 2026-12-18 task is NOT today; 2026-12-16 habit log keeps streak=1
    utc_today_tasks = anon_client.get("/api/v1/tasks/?view=today", headers=headers).json()
    assert len(utc_today_tasks) == 0
    utc_habits = anon_client.get("/api/v1/habits/", headers=headers).json()
    assert utc_habits[0]["current_streak"] == 1
    utc_review = anon_client.get("/api/v1/reviews/summary", headers=headers).json()
    assert utc_review["review_date"] == "2026-12-17"

    # Switch user timezone to Asia/Kolkata (today=2026-12-18)
    tz_resp = anon_client.patch(
        "/api/v1/auth/me/timezone",
        json={"timezone": "Asia/Kolkata"},
        headers=headers,
    )
    assert tz_resp.status_code == 200

    ist_today_tasks = anon_client.get("/api/v1/tasks/?view=today", headers=headers).json()
    assert len(ist_today_tasks) == 1
    assert ist_today_tasks[0]["title"] == "IST Today Task"
    ist_habits = anon_client.get("/api/v1/habits/", headers=headers).json()
    assert ist_habits[0]["current_streak"] == 0
    ist_review = anon_client.get("/api/v1/reviews/summary", headers=headers).json()
    assert ist_review["review_date"] == "2026-12-18"
    ist_analytics = anon_client.get("/api/v1/analytics/summary", headers=headers).json()
    assert ist_analytics["workload_vs_capacity"]["estimated_workload_minutes_today"] == 30


def test_daily_review_stats_excludes_unrelated_old_tasks(db_session):
    user = User(username="review_scope", display_name="Review Scope", timezone="UTC")
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)

    db_session.add(
        Task(
            owner_user_id=user.id,
            title="Old Completed",
            due_date=date(2026, 1, 1),
            completed=True,
            updated_at=datetime(2026, 1, 1, 12, 0, tzinfo=timezone.utc),
        )
    )
    db_session.add(
        Task(
            owner_user_id=user.id,
            title="Target Day Task",
            due_date=date(2026, 12, 17),
            completed=False,
        )
    )
    db_session.commit()

    stats = get_detailed_daily_task_stats(db_session, date(2026, 12, 17), owner_user_id=user.id)
    assert stats["planned_count"] == 1
    assert stats["incomplete_count"] == 1
    assert stats["completed_count"] == 0
