from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class WorkshopCreate(BaseModel):
    title: str
    subtitle: str | None = None
    slug: str
    service_type: str = "workshop"
    category: str | None = None
    short_description: str | None = None
    long_description: str | None = None
    duration_minutes: int | None = None
    price_amount: int
    currency: str = "INR"
    max_seats: int | None = None
    prerequisites: str | None = None
    who_should_attend: str | None = None
    curriculum_json: Any | None = None
    faqs_json: Any | None = None
    instructor_name: str | None = None
    instructor_bio: str | None = None
    recording_enabled: bool = False
    certificate_enabled: bool = False
    visibility_status: str = "draft"


class WorkshopUpdate(BaseModel):
    title: str | None = None
    subtitle: str | None = None
    slug: str | None = None
    service_type: str | None = None
    category: str | None = None
    short_description: str | None = None
    long_description: str | None = None
    duration_minutes: int | None = None
    price_amount: int | None = None
    currency: str | None = None
    max_seats: int | None = None
    prerequisites: str | None = None
    who_should_attend: str | None = None
    curriculum_json: Any | None = None
    faqs_json: Any | None = None
    instructor_name: str | None = None
    instructor_bio: str | None = None
    recording_enabled: bool | None = None
    certificate_enabled: bool | None = None
    visibility_status: str | None = None


class WorkshopResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    subtitle: str | None = None
    slug: str
    service_type: str
    category: str | None = None
    short_description: str | None = None
    long_description: str | None = None
    duration_minutes: int | None = None
    price_amount: int
    currency: str
    max_seats: int | None = None
    prerequisites: str | None = None
    who_should_attend: str | None = None
    curriculum_json: Any | None = None
    faqs_json: Any | None = None
    instructor_name: str | None = None
    instructor_bio: str | None = None
    recording_enabled: bool
    certificate_enabled: bool
    visibility_status: str
    poster_url: str | None = None
    created_at: datetime
    updated_at: datetime
    sessions_count: int = 0
    bookings_count: int = 0


class WorkshopListResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    subtitle: str | None = None
    slug: str
    service_type: str
    category: str | None = None
    short_description: str | None = None
    price_amount: int
    currency: str
    visibility_status: str
    poster_url: str | None = None
    created_at: datetime
    sessions_count: int = 0
    bookings_count: int = 0


class WorkshopPublicResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    subtitle: str | None = None
    slug: str
    service_type: str
    category: str | None = None
    short_description: str | None = None
    long_description: str | None = None
    duration_minutes: int | None = None
    price_amount: int
    currency: str
    max_seats: int | None = None
    prerequisites: str | None = None
    who_should_attend: str | None = None
    curriculum_json: Any | None = None
    faqs_json: Any | None = None
    instructor_name: str | None = None
    instructor_bio: str | None = None
    recording_enabled: bool
    certificate_enabled: bool
    poster_url: str | None = None
    sessions_count: int = 0
