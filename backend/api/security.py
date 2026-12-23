"""Autenticación por cookie de sesión y dependencias FastAPI."""

import hashlib
import os
import secrets
import threading
import time
from typing import Any

from fastapi import Depends, HTTPException, Request, Response
from sqlalchemy.orm import Session

from database import get_db
from models.base import SessionModel, UserModel
from services.access import accessible_accounts
from services.passwords import verify_password

SESSION_COOKIE = "flonchis_session"
SESSION_DAYS = 14
SESSION_SECONDS = SESSION_DAYS * 24 * 60 * 60

_secure_env = os.getenv("COOKIE_SECURE")
COOKIE_SECURE = (
    _secure_env.lower() in ("1", "true", "yes", "on")
    if _secure_env is not None
    else os.getenv("APP_ENV") == "prod"
)


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def create_session(db: Session, user: UserModel) -> str:
    now = int(time.time())
    # Limpieza barata de sesiones caducadas.
    db.query(SessionModel).filter(SessionModel.expires_at < now).delete(
        synchronize_session=False
    )
    token = secrets.token_urlsafe(32)
    session = SessionModel(
        token_hash=hash_token(token),
        user_id=user.id,
        created_at=now,
        expires_at=now + SESSION_SECONDS,
    )
    db.add(session)
    db.commit()
    return token


def set_session_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        SESSION_COOKIE,
        token,
        max_age=SESSION_SECONDS,
        httponly=True,
        secure=COOKIE_SECURE,
        samesite="lax",
        path="/",
    )


def clear_session_cookie(response: Response) -> None:
    response.delete_cookie(SESSION_COOKIE, path="/", secure=COOKIE_SECURE)


def public_user(user: UserModel, db: Session) -> dict[str, Any]:
    return {
        "id": user.id,
        "email": user.email,
        "display_name": user.display_name,
        "is_admin": bool(user.is_admin),
        "is_active": bool(user.is_active),
        "accounts": [
            {"id": account.id, "name": account.name}
            for account in accessible_accounts(db, user)
        ],
    }


def get_current_user(
    request: Request,
    db: Session = Depends(get_db),
) -> UserModel:
    token = request.cookies.get(SESSION_COOKIE)
    if not token:
        raise HTTPException(status_code=401, detail="No autenticado")

    session = (
        db.query(SessionModel)
        .filter(
            SessionModel.token_hash == hash_token(token),
            SessionModel.expires_at > int(time.time()),
        )
        .first()
    )
    if not session:
        raise HTTPException(status_code=401, detail="Sesión inválida o caducada")

    user = db.get(UserModel, session.user_id)
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="Usuario no activo")
    return user


def get_current_admin(user: UserModel = Depends(get_current_user)) -> UserModel:
    if not user.is_admin:
        raise HTTPException(status_code=403, detail="Se requiere administrador")
    return user


# Rate limiting básico en memoria (un solo proceso/uvicorn).
_failures: dict[tuple[str, str], list[float]] = {}
_failures_lock = threading.Lock()
MAX_FAILURES = 20
WINDOW_SECONDS = 300
LOCKOUT_SECONDS = 900


def _rate_key(ip: str, email: str) -> tuple[str, str]:
    return (ip, email.lower())


def assert_login_rate_limit(ip: str, email: str) -> None:
    key = _rate_key(ip, email)
    now = time.time()
    with _failures_lock:
        attempts = [t for t in _failures.get(key, []) if now - t < WINDOW_SECONDS]
        _failures[key] = attempts
        if len(attempts) >= MAX_FAILURES:
            oldest = attempts[0]
            if now - oldest < LOCKOUT_SECONDS:
                raise HTTPException(
                    status_code=429,
                    detail="Demasiados intentos; espera unos minutos",
                )


def record_login_failure(ip: str, email: str) -> None:
    key = _rate_key(ip, email)
    with _failures_lock:
        _failures.setdefault(key, []).append(time.time())


def clear_login_failures(ip: str, email: str) -> None:
    with _failures_lock:
        _failures.pop(_rate_key(ip, email), None)