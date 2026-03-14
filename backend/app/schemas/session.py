from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class SessionCreate(BaseModel):
    workshop_id: UUID
    start_at: datetime
    end_at: datetime | None = None
    timezone: str = "Asia/Kolkata"
    capacity: int | None = None
    meeting_provider: str | None = None
    meeting_link: str | None = None
    meeting_password: str | None = None
    session_notes: str | None = None
    reminder_enabled: bool = True


class SessionUpdate(BaseModel):
    start_at: datetime | None = None
    end_at: datetime | None = None
    timezone: str | None = None
    capacity: int | None = None
    meeting_provider: str | None = None
    meeting_link: str | None = None
    meeting_password: str | None = None
    session_notes: str | None = None
    reminder_enabled: bool | None = None


class SessionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    workshop_id: UUID
    start_at: datetime
    end_at: datetime | None = None
    timezone: str
    capacity: int | None = None
    meeting_provider: str | None = None
    meeting_link: str | None = None
    meeting_password: str | None = None
    session_notes: str | None = None
    reminder_enabled: bool
    session_status: str


class SessionPublicResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    workshop_id: UUID
    start_at: datetime
    end_at: datetime | None = None
    timezone: str
    capacity: int | None = None
    available_seats: int | None = None
