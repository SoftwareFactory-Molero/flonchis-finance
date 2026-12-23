"""Login/logout y usuario actual."""

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy.orm import Session

from api.schemas import LoginRequest
from api.security import (
    SESSION_COOKIE,
    assert_login_rate_limit,
    clear_login_failures,
    clear_session_cookie,
    create_session,
    get_current_user,
    hash_token,
    public_user,
    record_login_failure,
    set_session_cookie,
)
from database import get_db
from models.base import SessionModel, UserModel
from services.passwords import hash_password, verify_password

router = APIRouter(prefix="/api/auth", tags=["auth"])

_DUMMY_HASH = hash_password("dummy-password-for-timing")


def _client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


@router.post("/login")
def login(data: LoginRequest, request: Request, response: Response,
          db: Session = Depends(get_db)):
    ip = _client_ip(request)
    assert_login_rate_limit(ip, data.email)

    user = db.query(UserModel).filter(UserModel.email == data.email).first()
    valid = bool(
        user
        and user.is_active
        and verify_password(data.password, user.password_hash)
    )
    if not valid:
        # Comprueba también con un hash dummy cuando el usuario no existe,
        # para no revelar por timing si el email está registrado.
        verify_password(data.password, _DUMMY_HASH)
        record_login_failure(ip, data.email)
        raise HTTPException(status_code=401, detail="Credenciales incorrectas")

    clear_login_failures(ip, data.email)
    token = create_session(db, user)
    set_session_cookie(response, token)
    return {"user": public_user(user, db)}


@router.post("/logout")
def logout(request: Request, response: Response, db: Session = Depends(get_db)):
    token = request.cookies.get(SESSION_COOKIE)
    if token:
        db.query(SessionModel).filter(SessionModel.token_hash == hash_token(token)).delete()
        db.commit()
    clear_session_cookie(response)
    return {"ok": True}


@router.get("/me")
def me(user: UserModel = Depends(get_current_user), db: Session = Depends(get_db)):
    return {"user": public_user(user, db)}