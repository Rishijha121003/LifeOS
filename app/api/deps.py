"""FastAPI authentication dependencies and ownership enforcement helpers."""
from dataclasses import dataclass
from typing import Optional, Type, TypeVar

from fastapi import Depends, Header, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.user import User, UserAuthToken
from app.services.auth_service import authenticate_token


@dataclass(frozen=True)
class AuthContext:
    user: User
    token: UserAuthToken


def _unauthorized(detail: str = "Not authenticated") -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


def extract_bearer_token(authorization: Optional[str]) -> str:
    """Parse strict `Authorization: Bearer <token>` header without logging credentials."""
    if not authorization:
        raise _unauthorized("Missing Authorization header")
    parts = authorization.strip().split(" ", 1)
    if len(parts) != 2 or parts[0].lower() != "bearer" or not parts[1].strip():
        raise _unauthorized("Invalid Authorization header format")
    return parts[1].strip()


def get_auth_context(
    request: Request,
    authorization: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
) -> AuthContext:
    """
    Authenticate caller and bind `(user, token)`.
    GET/HEAD/OPTIONS requests set `touch_last_used=False` to guarantee zero DB writes on reads.
    """
    raw_token = extract_bearer_token(authorization)
    is_read_method = request.method.upper() in ("GET", "HEAD", "OPTIONS")
    result = authenticate_token(db, raw_token, touch_last_used=not is_read_method)
    if result is None:
        raise _unauthorized("Invalid, expired, or revoked authentication token")
    user, token_record = result
    return AuthContext(user=user, token=token_record)


def get_current_user(auth: AuthContext = Depends(get_auth_context)) -> User:
    """Return the authenticated active User."""
    return auth.user


ModelT = TypeVar("ModelT")


def require_resource_owner(owner_user_id: Optional[int], current_user: User) -> None:
    """
    Enforce resource ownership using 404 anti-enumeration for missing or cross-user IDs.
    """
    if owner_user_id is None or owner_user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Resource not found",
        )


def require_owned_resource(
    db: Session,
    model: Type[ModelT],
    resource_id: int,
    current_user: User,
    detail: str = "Resource not found",
) -> ModelT:
    """
    Fetch a root-owned record by `(id, owner_user_id)` and raise 404 if missing
    or owned by another user, preventing cross-user enumeration.
    """
    record = (
        db.query(model)
        .filter(
            getattr(model, "id") == resource_id,
            getattr(model, "owner_user_id") == current_user.id,
        )
        .first()
    )
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=detail)
    return record
