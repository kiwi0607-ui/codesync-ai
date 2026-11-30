from datetime import datetime, timedelta, timezone

import jwt
from pwdlib import PasswordHash

from app.config import settings


password_hash = PasswordHash.recommended()


def hash_password(password: str) -> str:
    return password_hash.hash(password)


def verify_password(
    plain_password: str,
    hashed_password: str
) -> bool:
    return password_hash.verify(
        plain_password,
        hashed_password
    )


def create_access_token(user_id: int) -> str:

    now = datetime.now(timezone.utc)

    expire = now + timedelta(
        minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES
    )

    payload = {
        "sub": str(user_id),
        "iat": now,
        "exp": expire
    }

    return jwt.encode(
        payload,
        settings.JWT_SECRET_KEY,
        algorithm=settings.JWT_ALGORITHM
    )


def decode_access_token(token: str) -> int:

    payload = jwt.decode(
        token,
        settings.JWT_SECRET_KEY,
        algorithms=[settings.JWT_ALGORITHM],
        options={"require": ["sub", "iat", "exp"]}
    )

    return int(payload["sub"])
def create_ws_ticket(
    user_id: int,
    room_id: str,
    role: str
) -> str:

    now = datetime.now(timezone.utc)

    payload = {
        "sub": str(user_id),
        "room_id": room_id,
        "role": role,
        "type": "websocket",
        "aud": "codesync-realtime",
        "iat": now,
        "exp": now + timedelta(seconds=60)
    }

    return jwt.encode(
        payload,
        settings.JWT_SECRET_KEY,
        algorithm=settings.JWT_ALGORITHM
    )


def decode_ws_ticket(ticket: str) -> dict:

    payload = jwt.decode(
        ticket,
        settings.JWT_SECRET_KEY,
        algorithms=[settings.JWT_ALGORITHM],
        audience="codesync-realtime",
        options={
            "require": [
                "sub",
                "room_id",
                "role",
                "type",
                "aud",
                "iat",
                "exp"
            ]
        }
    )

    if payload["type"] != "websocket":
        raise jwt.InvalidTokenError(
            "Invalid ticket type"
        )

    return payload