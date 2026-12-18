"""
Production operator CLI for user and initial Bearer token provisioning.

Usage examples (requires explicit APP_ENV=production and DATABASE_URL):
  APP_ENV=production DATABASE_URL="postgresql://..." python -m app.cli.auth provision-user \\
      --username rishi --display-name "Rishi" --timezone Asia/Kolkata --expires-in-days 90

  APP_ENV=production DATABASE_URL="postgresql://..." python -m app.cli.auth issue-token \\
      --username rishi --label laptop --expires-in-days 30

  APP_ENV=production DATABASE_URL="postgresql://..." python -m app.cli.auth revoke-all-tokens \\
      --username rishi
"""
import argparse
import os
import sys
from typing import Optional, Sequence, TextIO

from sqlalchemy.orm import sessionmaker

from app.db.session import create_app_engine
from app.services import auth_service


class CliConfigError(RuntimeError):
    """Raised when required production environment configuration is missing or invalid."""


def _require_production_session_factory():
    env = os.getenv("APP_ENV", "").strip().lower()
    if env != "production":
        raise CliConfigError(
            "APP_ENV must be explicitly set to 'production' to run operator provisioning CLI."
        )
    database_url = os.getenv("DATABASE_URL", "").strip()
    if not database_url:
        raise CliConfigError(
            "DATABASE_URL must be explicitly configured when running operator provisioning CLI."
        )
    try:
        engine, _ = create_app_engine(
            database_url=database_url,
            app_env="production",
            allow_sqlite_fallback=False,
        )
    except Exception as err:
        raise CliConfigError(str(err)) from err

    return engine, sessionmaker(autocommit=False, autoflush=False, bind=engine)


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m app.cli.auth",
        description=(
            "LifeOS production operator CLI for provisioning users and managing Bearer API tokens. "
            "Requires APP_ENV=production and DATABASE_URL."
        ),
    )
    subparsers = parser.add_subparsers(dest="command", required=True)

    p_prov = subparsers.add_parser(
        "provision-user",
        help="Create a production user and print their initial Bearer token once.",
    )
    p_prov.add_argument("--username", required=True, help="Unique username (2-100 chars: A-Za-z0-9._-)")
    p_prov.add_argument("--display-name", required=True, help="Display name for the user")
    p_prov.add_argument(
        "--timezone",
        default=None,
        help="Optional IANA timezone (defaults to LIFEOS_DEFAULT_TIMEZONE, then UTC)",
    )
    p_prov.add_argument("--label", default="initial-prod", help="Token label (default: initial-prod)")
    p_prov.add_argument(
        "--expires-in-days",
        type=int,
        default=None,
        help="Optional token lifetime in days (positive integer)",
    )

    p_issue = subparsers.add_parser(
        "issue-token",
        help="Issue an additional Bearer token for an existing active user and print it once.",
    )
    p_issue.add_argument("--username", required=True, help="Existing username")
    p_issue.add_argument("--label", default="operator-issued", help="Token label")
    p_issue.add_argument(
        "--expires-in-days",
        type=int,
        default=None,
        help="Optional token lifetime in days (positive integer)",
    )

    p_rev = subparsers.add_parser(
        "revoke-all-tokens",
        help="Immediately revoke all active Bearer tokens belonging to a user.",
    )
    p_rev.add_argument("--username", required=True, help="Target username")

    return parser


def main(
    argv: Optional[Sequence[str]] = None,
    stdout: Optional[TextIO] = None,
    stderr: Optional[TextIO] = None,
) -> int:
    out = stdout or sys.stdout
    err = stderr or sys.stderr
    parser = _build_parser()
    try:
        args = parser.parse_args(argv)
    except SystemExit as exc:
        return int(exc.code) if isinstance(exc.code, int) else 2

    try:
        engine, session_factory = _require_production_session_factory()
    except CliConfigError as cfg_err:
        print(f"Configuration error: {cfg_err}", file=err)
        return 2

    try:
        with session_factory() as db:
            if args.command == "provision-user":
                try:
                    user, token_record, raw_token = auth_service.provision_user_with_token(
                        db,
                        username=args.username,
                        display_name=args.display_name,
                        timezone_name=args.timezone,
                        label=args.label,
                        expires_in_days=args.expires_in_days,
                    )
                except ValueError as val_err:
                    db.rollback()
                    print(f"Error: {val_err}", file=err)
                    return 1

                expiry_text = token_record.expires_at.isoformat() if token_record.expires_at else "never"
                print(
                    f"Provisioned production user: {user.username} "
                    f"(id={user.id}, timezone={user.timezone})",
                    file=out,
                )
                print(
                    f"Token ID: {token_record.id} | Label: {token_record.label} | Expires: {expiry_text}",
                    file=out,
                )
                print(
                    "Initial Bearer Token (displayed once — store securely now; not stored or logged):",
                    file=out,
                )
                print(raw_token, file=out)
                return 0

            if args.command == "issue-token":
                user = auth_service.find_user_by_username(db, args.username)
                if user is None:
                    print(f"Error: User '{args.username}' not found.", file=err)
                    return 1
                if not user.is_active:
                    print(f"Error: User '{user.username}' is inactive.", file=err)
                    return 1
                try:
                    token_record, raw_token = auth_service.issue_token(
                        db,
                        user=user,
                        label=args.label,
                        expires_in_days=args.expires_in_days,
                    )
                except ValueError as val_err:
                    db.rollback()
                    print(f"Error: {val_err}", file=err)
                    return 1

                expiry_text = token_record.expires_at.isoformat() if token_record.expires_at else "never"
                print(
                    f"Issued token for user '{user.username}' "
                    f"(Token ID: {token_record.id} | Label: {token_record.label} | Expires: {expiry_text}):",
                    file=out,
                )
                print(raw_token, file=out)
                return 0

            if args.command == "revoke-all-tokens":
                user = auth_service.find_user_by_username(db, args.username)
                if user is None:
                    print(f"Error: User '{args.username}' not found.", file=err)
                    return 1
                revoked_count = auth_service.revoke_all_user_tokens(db, user)
                print(
                    f"Revoked {revoked_count} active token(s) for user '{user.username}'.",
                    file=out,
                )
                return 0

            print(f"Error: Unknown command '{args.command}'.", file=err)
            return 2
    finally:
        engine.dispose()


if __name__ == "__main__":
    raise SystemExit(main())
