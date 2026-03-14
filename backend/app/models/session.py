import uuid
from datetime import datetime
from typing import Optional

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class WorkshopSession(Base):
    __tablename__ = "workshop_sessions"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    workshop_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("workshops.id"), nullable=False
    )
    start_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    end_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    timezone: Mapped[str] = mapped_column(String, default="Asia/Kolkata")
    capacity: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    meeting_provider: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    meeting_link: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    meeting_password: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    session_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    reminder_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    session_status: Mapped[str] = mapped_column(String, default="scheduled")
    created_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now()
    )
    updated_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime, onupdate=func.now(), nullable=True
    )

    # Relationships
    workshop: Mapped["Workshop"] = relationship(
        "Workshop", back_populates="sessions"
    )
    bookings: Mapped[list["Booking"]] = relationship(
        "Booking", back_populates="session"
    )
