import base64
import secrets

from fastapi import (
    APIRouter,
    Depends,
    Header,
    HTTPException
)

from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db

from app.schemas.snapshot import (
    SnapshotCreate,
    SnapshotResponse,
    SnapshotRestore
)

from app.services.snapshot_service import (
    save_snapshot,
    get_latest_snapshot,
    get_room
)


router = APIRouter(
    prefix="/internal/snapshots",
    tags=["Internal Snapshots"]
)


def verify_internal_secret(
    x_internal_secret: str | None = Header(
        default=None
    )
):

    if not x_internal_secret:
        raise HTTPException(
            status_code=401,
            detail="Internal authentication required"
        )

    if not secrets.compare_digest(
        x_internal_secret.encode("utf-8"),
        settings.INTERNAL_API_SECRET.encode("utf-8")
    ):
        raise HTTPException(
            status_code=403,
            detail="Invalid internal secret"
        )


@router.post(
    "/{room_id}",
    response_model=SnapshotResponse
)
def create_snapshot(
    room_id: str,
    data: SnapshotCreate,
    db: Session = Depends(get_db),
    _: None = Depends(verify_internal_secret)
):

    return save_snapshot(
        db,
        room_id,
        data
    )


@router.get(
    "/{room_id}",
    response_model=SnapshotRestore
)
def restore_snapshot(
    room_id: str,
    db: Session = Depends(get_db),
    _: None = Depends(verify_internal_secret)
):

    get_room(db, room_id)

    snapshot = get_latest_snapshot(
        db,
        room_id
    )

    if snapshot is None:
        raise HTTPException(
            status_code=404,
            detail="No saved snapshot found"
        )

    encoded_state = None

    if snapshot.yjs_state is not None:
        encoded_state = base64.b64encode(
            snapshot.yjs_state
        ).decode("ascii")

    return SnapshotRestore(
        room_id=snapshot.room_id,
        code_content=snapshot.code_content,
        yjs_state=encoded_state,
        created_at=snapshot.created_at
    )