from datetime import datetime
from pydantic import BaseModel, Field


class SnapshotCreate(BaseModel):

    code_content: str = Field(
        max_length=1_000_000
    )

    yjs_state: str = Field(
        min_length=1,
        max_length=8_000_000
    )

    expected_snapshot_id: int | None = Field(
        ...,
        ge=1
    )


class SnapshotResponse(BaseModel):

    id: int
    room_id: str
    created_by: int
    code_content: str
    created_at: datetime

    model_config = {
        "from_attributes": True
    }


class SnapshotRestore(BaseModel):

    id: int
    room_id: str
    code_content: str
    yjs_state: str | None = None
    created_at: datetime