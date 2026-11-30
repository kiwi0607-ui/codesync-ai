from sqlalchemy import (
    Text,
    ForeignKey,
    DateTime,
    LargeBinary,
    func
)
from sqlalchemy.orm import Mapped, mapped_column
from datetime import datetime
from app.database import Base


class Snapshot(Base):
    __tablename__ = "snapshots"

    id: Mapped[int] = mapped_column(
        primary_key=True
    )

    room_id: Mapped[str] = mapped_column(
        ForeignKey("rooms.id", ondelete="CASCADE"),
        index=True
    )

    created_by: Mapped[int] = mapped_column(
        ForeignKey("users.id")
    )

    code_content: Mapped[str] = mapped_column(
        Text
    )

    yjs_state: Mapped[bytes | None] = mapped_column(
        LargeBinary,
        nullable=True
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now()
    )