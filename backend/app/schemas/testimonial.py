from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class TestimonialCreate(BaseModel):
    rating: int | None = None
    content: str


class TestimonialResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    booking_id: UUID
    user_id: UUID | None = None
    workshop_id: UUID
    rating: int | None = None
    content: str
    is_approved: bool
    is_featured: bool
    created_at: datetime
    attendee_name: str | None = None


class TestimonialAdminUpdate(BaseModel):
    is_approved: bool | None = None
    is_featured: bool | None = None
