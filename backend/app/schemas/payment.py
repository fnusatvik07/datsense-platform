from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class RazorpayOrderResponse(BaseModel):
    order_id: str
    amount: int
    currency: str
    key_id: str


class PaymentSummary(BaseModel):
    total_revenue: int
    total_bookings: int
    pending_amount: int


class TransactionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    booking_id: UUID
    amount: int
    currency: str
    payment_status: str
    created_at: datetime
