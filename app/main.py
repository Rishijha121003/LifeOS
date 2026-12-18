import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.v1.endpoints import (
    analytics,
    capture,
    day_tools,
    goals,
    habits,
    health,
    home_money,
    journeys,
    notes,
    notes_extended,
    planning,
    reviews,
    tasks,
    trackers,
)
from app.api.v1.endpoints.auth import build_auth_router
from app.db.base import Base
from app.db.session import engine, get_app_env, should_auto_create_tables

_DEV_CORS_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]


def get_cors_origins() -> list[str]:
    """Return explicit CORS origins; never combine wildcard '*' with credentials."""
    raw = os.getenv("CORS_ALLOW_ORIGINS", "").strip()
    if raw:
        origins = [origin.strip().rstrip("/") for origin in raw.split(",") if origin.strip()]
        return [origin for origin in origins if origin != "*"]
    if get_app_env() != "production":
        return list(_DEV_CORS_ORIGINS)
    return []


def create_app() -> FastAPI:
    """Construct and configure the FastAPI application instance."""
    if should_auto_create_tables():
        Base.metadata.create_all(bind=engine)

    application = FastAPI(
        title="LifeOS API",
        description="Personal Operating System — V0.3 Task Management, Planning & Intelligence REST API",
        version="0.3.0",
        docs_url="/docs",
        redoc_url="/redoc",
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=get_cors_origins(),
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )

    application.include_router(build_auth_router(), prefix="/api/v1/auth", tags=["auth"])
    application.include_router(journeys.router, prefix="/api/v1/journeys", tags=["journeys"])
    application.include_router(tasks.router, prefix="/api/v1/tasks", tags=["tasks"])
    application.include_router(planning.router, prefix="/api/v1/planning", tags=["planning"])
    application.include_router(habits.router, prefix="/api/v1/habits", tags=["habits"])
    application.include_router(goals.router, prefix="/api/v1/goals", tags=["goals"])
    application.include_router(reviews.router, prefix="/api/v1/reviews", tags=["reviews"])
    application.include_router(analytics.router, prefix="/api/v1/analytics", tags=["analytics"])
    application.include_router(notes.router, prefix="/api/v1/notes", tags=["notes"])
    application.include_router(trackers.router, prefix="/api/v1/trackers", tags=["trackers"])
    application.include_router(day_tools.router, prefix="/api/v1/day", tags=["day"])
    application.include_router(health.router, prefix="/api/v1/health", tags=["health"])
    application.include_router(home_money.router, prefix="/api/v1/money", tags=["money"])
    application.include_router(notes_extended.router, prefix="/api/v1/notebook", tags=["notebook"])
    application.include_router(capture.router, prefix="/api/v1/capture", tags=["capture"])

    @application.get("/")
    def root():
        return {
            "project": "LifeOS API",
            "version": "0.1.0",
            "status": "online",
            "docs": "/docs",
        }

    return application


app = create_app()
