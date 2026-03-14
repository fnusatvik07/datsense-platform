import uuid
from datetime import datetime
from typing import Optional

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class Booking(Base):
    __tablename__ = "bookings"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    workshop_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("workshops.id"), nullable=False
    )
    session_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("workshop_sessions.id"), nullable=False
    )
    user_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=True
    )
    attendee_name: Mapped[str] = mapped_column(String, nullable=False)
    attendee_email: Mapped[str] = mapped_column(String, nullable=False)
    attendee_phone: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    attendee_linkedin: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    attendee_role: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    attendee_company: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    attendee_experience_level: Mapped[Optional[str]] = mapped_column(
        String, nullable=True
    )
    coupon_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("coupons.id"), nullable=True
    )
    booking_status: Mapped[str] = mapped_column(String, default="initiated")
    payment_status: Mapped[str] = mapped_column(String, default="pending")
    amount_paid: Mapped[int] = mapped_column(Integer, default=0)
    currency: Mapped[str] = mapped_column(String, default="INR")
    booking_source: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    attended_flag: Mapped[bool] = mapped_column(Boolean, default=False)
    attendance_status: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    admin_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    booked_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now()
    )
    updated_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime, onupdate=func.now(), nullable=True
    )

    # Relationships
    workshop: Mapped["Workshop"] = relationship(
        "Workshop", back_populates="bookings"
    )
    session: Mapped["WorkshopSession"] = relationship(
        "WorkshopSession", back_populates="bookings"
    )
    user: Mapped[Optional["User"]] = relationship(
        "User", back_populates="bookings"
    )
    coupon: Mapped[Optional["Coupon"]] = relationship(
        "Coupon", back_populates="bookings"
    )
    payments: Mapped[list["Payment"]] = relationship(
        "Payment", back_populates="booking"
    )
    testimonials: Mapped[list["Testimonial"]] = relationship(
        "Testimonial", back_populates="booking"
    )
    email_logs: Mapped[list["EmailLog"]] = relationship(
        "EmailLog", back_populates="booking"
    )
