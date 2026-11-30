from sqlalchemy import select, or_
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from fastapi import HTTPException, status

from app.models.user import User
from app.schemas.user import UserCreate
from app.security import hash_password, verify_password


def register_user(db: Session, data: UserCreate):

    email = str(data.email).lower()

    existing_user = db.scalar(
        select(User).where(
            or_(
                User.email == email,
                User.username == data.username
            )
        )
    )

    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Username or email already registered"
        )

    user = User(
        username=data.username,
        email=email,
        password_hash=hash_password(data.password)
    )

    try:
        db.add(user)
        db.commit()
        db.refresh(user)

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Username or email already registered"
        )

    return user


def authenticate_user(
    db: Session,
    email: str,
    password: str
):

    user = db.scalar(
        select(User).where(
            User.email == email.lower()
        )
    )

    if not user:
        return None

    if not verify_password(
        password,
        user.password_hash
    ):
        return None

    return user