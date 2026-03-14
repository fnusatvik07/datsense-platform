import uuid
from datetime import datetime
from typing import Any, Optional

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, JSON, String, Text, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class Workshop(Base):
    __tablename__ = "workshops"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    service_type: Mapped[str] = mapped_column(String, default="workshop")
    title: Mapped[str] = mapped_column(String, nullable=False)
    subtitle: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    slug: Mapped[str] = mapped_column(String, unique=True, nullable=False, index=True)
    category: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    short_description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    long_description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    duration_minutes: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    price_amount: Mapped[int] = mapped_column(Integer, nullable=False)
    currency: Mapped[str] = mapped_column(String, default="INR")
    poster_url: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    max_seats: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    prerequisites: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    who_should_attend: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    curriculum_json: Mapped[Optional[Any]] = mapped_column(JSON, nullable=True)
    faqs_json: Mapped[Optional[Any]] = mapped_column(JSON, nullable=True)
    instructor_name: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    instructor_bio: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    recording_enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    certificate_enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    visibility_status: Mapped[str] = mapped_column(String, default="draft")
    publish_status: Mapped[str] = mapped_column(String, default="draft")
    is_template: Mapped[bool] = mapped_column(Boolean, default=False)
    created_by: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now()
    )
    updated_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime, onupdate=func.now(), nullable=True
    )

    # Relationships
    creator: Mapped[Optional["User"]] = relationship(
        "User", back_populates="workshops_created"
    )
    sessions: Mapped[list["WorkshopSession"]] = relationship(
        "WorkshopSession", back_populates="workshop"
    )
    bookings: Mapped[list["Booking"]] = relationship(
        "Booking", back_populates="workshop"
    )
    coupons: Mapped[list["Coupon"]] = relationship(
        "Coupon", back_populates="workshop"
    )
    testimonials: Mapped[list["Testimonial"]] = relationship(
        "Testimonial", back_populates="workshop"
    )
