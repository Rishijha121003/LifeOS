"""Authentication, timezone preference, token rotation/revocation, and dev-only local bootstrap endpoints."""
import ipaddress
from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.api.deps import AuthContext, get_auth_context, get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.auth import (
    AccountDeactivateResponse,
    AccountExportResponse,
    LocalSessionResponse,
    TimezoneUpdateRequest,
    TokenIssueResponse,
    TokenRevokeRequest,
    TokenRevokeResponse,
    TokenRotateRequest,
    UserProfileResponse,
)
from app.services.auth_service import (
    LOCAL_DEV_USERNAME,
    authenticate_token,
    deactivate_user_account,
    ensure_local_dev_user,
    export_user_account_data,
    is_dev_local_auth_enabled,
    issue_token,
    revoke_token,
    rotate_token,
    update_user_timezone,
)
from app.services.time_authority import get_authoritative_today


def _is_loopback_request(request: Request) -> bool:
    if request.client is None or not request.client.host:
        return False
    host = request.client.host.strip()
    if host.lower() == "localhost":
        return True
    try:
        ip = ipaddress.ip_address(host)
    except ValueError:
        return False
    if ip.is_loopback:
        return True
    if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped is not None:
        return ip.ipv4_mapped.is_loopback
    return False


def _build_profile_response(user: User) -> UserProfileResponse:
    return UserProfileResponse(
        id=user.id,
        username=user.username,
        display_name=user.display_name,
        timezone=user.timezone,
        authoritative_today=get_authoritative_today(user),
        is_active=user.is_active,
        created_at=user.created_at,
    )


def build_auth_router(include_dev_bootstrap: Optional[bool] = None) -> APIRouter:
    """
    Build the auth router.
    `POST /local-session` is mounted ONLY in development when ALLOW_DEV_LOCAL_AUTH=true.
    """
    router = APIRouter()

    @router.get("/me", response_model=UserProfileResponse)
    def get_me(current_user: User = Depends(get_current_user)):
        return _build_profile_response(current_user)

    @router.patch("/me/timezone", response_model=UserProfileResponse)
    def patch_timezone(
        payload: TimezoneUpdateRequest,
        current_user: User = Depends(get_current_user),
        db: Session = Depends(get_db),
    ):
        updated_user = update_user_timezone(db, current_user, payload.timezone)
        return _build_profile_response(updated_user)

    @router.post("/tokens/rotate", response_model=TokenIssueResponse)
    def post_rotate_token(
        payload: TokenRotateRequest = TokenRotateRequest(),
        auth: AuthContext = Depends(get_auth_context),
        db: Session = Depends(get_db),
    ):
        new_token, raw_token = rotate_token(
            db,
            auth.user,
            auth.token,
            label=payload.label,
            expires_in_days=payload.expires_in_days,
        )
        return TokenIssueResponse(
            token=raw_token,
            token_id=new_token.id,
            label=new_token.label,
            created_at=new_token.created_at,
            expires_at=new_token.expires_at,
        )

    @router.post("/tokens/revoke", response_model=TokenRevokeResponse)
    def post_revoke_token(
        payload: TokenRevokeRequest = TokenRevokeRequest(),
        auth: AuthContext = Depends(get_auth_context),
        db: Session = Depends(get_db),
    ):
        count = revoke_token(db, auth.user, auth.token, revoke_all=payload.revoke_all)
        return TokenRevokeResponse(revoked_count=count)

    @router.get("/me/export", response_model=AccountExportResponse)
    def get_account_export(
        current_user: User = Depends(get_current_user),
        db: Session = Depends(get_db),
    ):
        payload = export_user_account_data(db, current_user)
        return AccountExportResponse(
            user=_build_profile_response(current_user),
            **payload,
        )

    @router.post("/me/deactivate", response_model=AccountDeactivateResponse)
    def post_deactivate_account(
        current_user: User = Depends(get_current_user),
        db: Session = Depends(get_db),
    ):
        deactivated, revoked_count = deactivate_user_account(db, current_user)
        return AccountDeactivateResponse(
            is_active=deactivated.is_active,
            deactivated_at=deactivated.deactivated_at,
            revoked_tokens_count=revoked_count,
        )

    should_mount_dev = (
        include_dev_bootstrap
        if include_dev_bootstrap is not None
        else is_dev_local_auth_enabled()
    )
    if should_mount_dev:

        @router.post("/local-session", response_model=LocalSessionResponse)
        def post_local_session(
            request: Request,
            authorization: Optional[str] = Header(default=None),
            db: Session = Depends(get_db),
        ):
            if not is_dev_local_auth_enabled():
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")
            if not _is_loopback_request(request):
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Local session bootstrap is restricted to loopback clients.",
                )

            if authorization:
                parts = authorization.strip().split(" ", 1)
                if len(parts) == 2 and parts[0].lower() == "bearer" and parts[1].strip():
                    raw_existing = parts[1].strip()
                    auth_match = authenticate_token(db, raw_existing, touch_last_used=False)
                    if auth_match is not None:
                        auth_user, token_record = auth_match
                        if auth_user.username.lower() == LOCAL_DEV_USERNAME:
                            return LocalSessionResponse(
                                token=raw_existing,
                                token_id=token_record.id,
                                expires_at=token_record.expires_at,
                                user=_build_profile_response(auth_user),
                            )

            user = ensure_local_dev_user(db)
            token_record, raw_token = issue_token(db, user, label="local-dev")
            return LocalSessionResponse(
                token=raw_token,
                token_id=token_record.id,
                expires_at=token_record.expires_at,
                user=_build_profile_response(user),
            )

    return router
