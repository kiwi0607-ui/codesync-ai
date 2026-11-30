from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict
from typing import Literal


class RoomCreate(BaseModel):
    name: str = Field(
        min_length=3,
        max_length=100
    )

    language: Literal["python"] = "python"


class RoomResponse(BaseModel):
    id: str
    name: str
    owner_id: int
    language: str
    created_at: datetime

    model_config = ConfigDict(
        from_attributes=True
    )


class MemberInvite(BaseModel):
    username: str = Field(
        min_length=3,
        max_length=50
    )

    role: Literal["editor", "viewer"] = "editor"


class MemberResponse(BaseModel):
    user_id: int
    username: str
    role: str