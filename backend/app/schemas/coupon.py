from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class CouponCreate(BaseModel):
    code: str
    discount_type: str
    discount_value: int
    applies_to_workshop_id: UUID | None = None
    max_redemptions: int | None = None
    starts_at: datetime | None = None
    ends_at: datetime | None = None


class CouponUpdate(BaseModel):
    code: str | None = None
    discount_type: str | None = None
    discount_value: int | None = None
    applies_to_workshop_id: UUID | None = None
    max_redemptions: int | None = None
    starts_at: datetime | None = None
    ends_at: datetime | None = None


class CouponResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    code: str
    discount_type: str
    discount_value: int
    applies_to_workshop_id: UUID | None = None
    max_redemptions: int | None = None
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    redemption_count: int
    is_active: bool


class CouponValidateRequest(BaseModel):
    code: str
    workshop_id: UUID


class CouponValidateResponse(BaseModel):
    valid: bool
    discount_type: str | None = None
    discount_value: int | None = None
    message: str | None = None
