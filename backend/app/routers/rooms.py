from app.security import create_ws_ticket
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.routers.auth import get_current_user

from app.schemas.room import (
    RoomCreate,
    RoomResponse,
    MemberInvite,
    MemberResponse
)

from app.services import room_service


router = APIRouter(
    prefix="/rooms",
    tags=["Rooms"]
)


@router.post(
    "",
    response_model=RoomResponse,
    status_code=201
)
def create_room(
    data: RoomCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    return room_service.create_room(
        db, data, user.id
    )


@router.get(
    "",
    response_model=list[RoomResponse]
)
def list_rooms(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    return room_service.get_user_rooms(
        db, user.id
    )


@router.get(
    "/{room_id}",
    response_model=RoomResponse
)
def room_details(
    room_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    return room_service.get_room(
        db, room_id, user.id
    )


@router.post(
    "/{room_id}/invite",
    response_model=MemberResponse,
    status_code=201
)
def invite(
    room_id: str,
    data: MemberInvite,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    return room_service.invite_member(
        db, room_id, user.id, data
    )


@router.get(
    "/{room_id}/members",
    response_model=list[MemberResponse]
)
def members(
    room_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    return room_service.get_members(
        db, room_id, user.id
    )


@router.delete("/{room_id}")
def delete_room(
    room_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    return room_service.delete_room(
        db, room_id, user.id
    )

@router.post("/{room_id}/ws-ticket")
def websocket_ticket(
    room_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):

    role = room_service.get_member_role(
        db,
        room_id,
        user.id
    )

    ticket = create_ws_ticket(
        user_id=user.id,
        room_id=room_id,
        role=role
    )

    return {
        "ticket": ticket,
        "room_id": room_id,
        "role": role,
        "expires_in": 60
    }