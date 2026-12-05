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


def get_latest_snapshot(
    db: Session,
    room_id: str
):

    statement = (
        select(Snapshot)
        .where(Snapshot.room_id == room_id)
        .order_by(Snapshot.id.desc())
        .limit(1)
    )

    return db.execute(
        statement
    ).scalar_one_or_none()


def save_snapshot(
    db: Session,
    room_id: str,
    data: SnapshotCreate
):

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

    if not binary_state:
        raise HTTPException(
            status_code=400,
            detail="Empty Yjs state"
        )

    try:

        # Lock the room until the transaction finishes.

        statement = (
            select(Room)
            .where(Room.id == room_id)
            .with_for_update()
        )

        room = db.execute(
            statement
        ).scalar_one_or_none()

        if room is None:
            raise HTTPException(
                status_code=404,
                detail="Room not found"
            )

        latest = get_latest_snapshot(
            db,
            room_id
        )

        latest_id = (
            latest.id if latest else None
        )

        # Identical writes are safe to reuse.

        if (
            latest
            and latest.yjs_state == binary_state
            and latest.code_content == data.code_content
        ):
            db.commit()
            db.refresh(latest)

            return latest

        # Enable version validation when the client
        # explicitly supplies the expected version.

        if data.expected_snapshot_id != latest_id:
            raise HTTPException(
                status_code=409,
                detail={
                    "code": "snapshot_conflict",
                    "message": (
                        "A newer snapshot exists. "
                        "Reload and merge before saving."
                    ),
                    "expected_snapshot_id": (
                        data.expected_snapshot_id
                    ),
                    "latest_snapshot_id": latest_id
                }
            )

        snapshot = Snapshot(
            room_id=room_id,
            created_by=room.owner_id,
            code_content=data.code_content,
            yjs_state=binary_state
        )

        db.add(snapshot)
        db.commit()
        db.refresh(snapshot)

        return snapshot

    except Exception:
        db.rollback()
        raise