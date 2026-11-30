from sqlalchemy import (
    String, ForeignKey, DateTime,
    UniqueConstraint, CheckConstraint, func
)
from sqlalchemy.orm import Mapped, mapped_column
from datetime import datetime
from app.database import Base


class RoomMember(Base):
    __tablename__ = "room_members"

    __table_args__ = (
        UniqueConstraint("user_id", "room_id"),
        CheckConstraint(
            "role IN ('owner', 'editor', 'viewer')"
        ),
    )

    id: Mapped[int] = mapped_column(
        primary_key=True
    )

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        index=True
    )

    room_id: Mapped[str] = mapped_column(
        ForeignKey("rooms.id", ondelete="CASCADE"),
        index=True
    )

    role: Mapped[str] = mapped_column(
        String(20),
        default="editor"
    )

    joined_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now()
    )