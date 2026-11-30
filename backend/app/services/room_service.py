from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from app.models.room import Room
from app.models.room_member import RoomMember
from app.models.user import User
from app.schemas.room import RoomCreate, MemberInvite


def create_room(
    db: Session,
    data: RoomCreate,
    user_id: int
):
    room = Room(
        name=data.name,
        language=data.language,
        owner_id=user_id
    )

    db.add(room)
    db.flush()

    member = RoomMember(
        room_id=room.id,
        user_id=user_id,
        role="owner"
    )

    db.add(member)
    db.commit()
    db.refresh(room)

    return room


def get_user_rooms(db: Session, user_id: int):

    return db.scalars(
        select(Room)
        .join(RoomMember, RoomMember.room_id == Room.id)
        .where(RoomMember.user_id == user_id)
        .order_by(Room.created_at.desc())
    ).all()


def get_room(db: Session, room_id: str, user_id: int):

    room = db.get(Room, room_id)

    if room is None:
        raise HTTPException(404, "Room not found")

    member = db.scalar(
        select(RoomMember).where(
            RoomMember.room_id == room_id,
            RoomMember.user_id == user_id
        )
    )

    if member is None:
        raise HTTPException(403, "Access denied")

    return room


def invite_member(
    db: Session,
    room_id: str,
    owner_id: int,
    data: MemberInvite
):
    room = get_room(db, room_id, owner_id)

    if room.owner_id != owner_id:
        raise HTTPException(403, "Only owner can invite")

    user = db.scalar(
        select(User).where(
            User.username == data.username
        )
    )

    if user is None:
        raise HTTPException(404, "User not found")

    existing = db.scalar(
        select(RoomMember).where(
            RoomMember.room_id == room_id,
            RoomMember.user_id == user.id
        )
    )

    if existing:
        raise HTTPException(409, "Already a member")

    member = RoomMember(
        room_id=room_id,
        user_id=user.id,
        role=data.role
    )

    try:
        db.add(member)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Already a member")

    return {
        "user_id": user.id,
        "username": user.username,
        "role": data.role
    }


def get_members(
    db: Session,
    room_id: str,
    user_id: int
):
    get_room(db, room_id, user_id)

    rows = db.execute(
        select(
            User.id,
            User.username,
            RoomMember.role
        )
        .join(
            RoomMember,
            RoomMember.user_id == User.id
        )
        .where(RoomMember.room_id == room_id)
    ).all()

    return [
        {
            "user_id": row.id,
            "username": row.username,
            "role": row.role
        }
        for row in rows
    ]


def delete_room(
    db: Session,
    room_id: str,
    user_id: int
):
    room = get_room(db, room_id, user_id)

    if room.owner_id != user_id:
        raise HTTPException(403, "Only owner can delete")

    db.delete(room)
    db.commit()

    return {"message": "Room deleted successfully"}
def get_member_role(
    db: Session,
    room_id: str,
    user_id: int
):

    get_room(db, room_id, user_id)

    member = db.scalar(
        select(RoomMember).where(
            RoomMember.room_id == room_id,
            RoomMember.user_id == user_id
        )
    )

    if member is None:
        raise HTTPException(
            403,
            "Access denied"
        )

    if member.role not in (
        "owner", "editor", "viewer"
    ):
        raise HTTPException(
            403,
            "Invalid room role"
        )

    return member.role