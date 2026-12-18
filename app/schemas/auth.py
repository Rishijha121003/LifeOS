"""Pydantic v2 schemas for user authentication, tokens, and timezone preferences."""
from datetime import date, datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.services.time_authority import validate_iana_timezone


class UserProfileResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    display_name: str
    timezone: str
    authoritative_today: date
    is_active: bool
    created_at: datetime


class TimezoneUpdateRequest(BaseModel):
    timezone: str = Field(..., min_length=1, max_length=64)

    @field_validator("timezone")
    @classmethod
    def check_iana_timezone(cls, value: str) -> str:
        return validate_iana_timezone(value)


class TokenIssueResponse(BaseModel):
    token: str
    token_id: int
    label: str
    created_at: datetime
    expires_at: Optional[datetime] = None


class TokenRotateRequest(BaseModel):
    label: Optional[str] = Field(default=None, min_length=1, max_length=80)
    expires_in_days: Optional[int] = Field(default=None, ge=1, le=3650)


class TokenRevokeRequest(BaseModel):
    revoke_all: bool = False


class TokenRevokeResponse(BaseModel):
    revoked_count: int


class LocalSessionResponse(BaseModel):
    token: str
    token_id: int
    expires_at: Optional[datetime] = None
    user: UserProfileResponse


class AccountDeactivateResponse(BaseModel):
    is_active: bool
    deactivated_at: datetime
    revoked_tokens_count: int


class AccountExportResponse(BaseModel):
    exported_at: datetime
    user: UserProfileResponse
    tasks: List[Dict[str, Any]]
    habits: List[Dict[str, Any]]
    goals: List[Dict[str, Any]]
    notes: List[Dict[str, Any]]
    trackers: List[Dict[str, Any]]
    daily_reviews: List[Dict[str, Any]]
    settings: List[Dict[str, Any]]
    journeys: List[Dict[str, Any]]
