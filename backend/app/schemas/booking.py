from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr


class BookingInitiate(BaseModel):
    workshop_id: UUID
    session_id: UUID
    attendee_name: str
    attendee_email: EmailStr
    attendee_phone: str
    attendee_linkedin: str | None = None
    attendee_role: str | None = None
    attendee_company: str | None = None
    attendee_experience_level: str | None = None
    coupon_code: str | None = None


class BookingConfirm(BaseModel):
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str


class BookingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    workshop_id: UUID
    session_id: UUID
    attendee_name: str
    attendee_email: str
    attendee_phone: str
    attendee_linkedin: str | None = None
    attendee_role: str | None = None
    attendee_company: str | None = None
    attendee_experience_level: str | None = None
    coupon_code: str | None = None
    booking_status: str
    payment_status: str
    amount_paid: int
    workshop_title: str | None = None
    session_start_at: datetime | None = None
    session_timezone: str | None = None
    created_at: datetime


class BookingListResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    attendee_name: str
    attendee_email: str
    booking_status: str
    payment_status: str
    amount_paid: int
    workshop_title: str | None = None
    session_start_at: datetime | None = None
    created_at: datetime


class BookingAdminUpdate(BaseModel):
    booking_status: str | None = None
    attendance_status: str | None = None
    admin_notes: str | None = None
