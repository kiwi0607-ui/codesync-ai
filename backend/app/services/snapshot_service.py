import base64
import binascii

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.room import Room
from app.models.snapshot import Snapshot
from app.schemas.snapshot import SnapshotCreate


def get_room(db: Session, room_id: str):

    room = db.get(Room, room_id)

    if not room:
        raise HTTPException(
            status_code=404,
            detail="Room not found"
        )

    return room


def save_snapshot(
    db: Session,
    room_id: str,
    data: SnapshotCreate
):

    room = get_room(db, room_id)

    try:
        binary_state = base64.b64decode(
            data.yjs_state,
            validate=True
        )

    except (ValueError, binascii.Error):
        raise HTTPException(
            status_code=400,
            detail="Invalid Yjs state"
        )

    latest = get_latest_snapshot(
        db, room_id
    )

    # Avoid storing identical snapshots
    if (
        latest
        and latest.yjs_state == binary_state
        and latest.code_content == data.code_content
    ):
        return latest

    snapshot = Snapshot(
        room_id=room_id,
        created_by=room.owner_id,
        code_content=data.code_content,
        yjs_state=binary_state
    )

    try:
        db.add(snapshot)
        db.commit()
        db.refresh(snapshot)

    except Exception:
        db.rollback()
        raise

    return snapshot


def get_latest_snapshot(
    db: Session,
    room_id: str
):

    statement = (
        select(Snapshot)
        .where(Snapshot.room_id == room_id)
        .order_by(
            Snapshot.created_at.desc(),
            Snapshot.id.desc()
        )
        .limit(1)
    )

    return db.execute(
        statement
    ).scalar_one_or_none()