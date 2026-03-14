from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class PayoutSummary(BaseModel):
    available_balance: int
    pending_payout: int
    total_withdrawn: int
    lifetime_earnings: int


class PayoutTransactionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    reference_type: str
    reference_id: UUID
    gross_amount: int
    fee_amount: int
    net_amount: int
    payout_status: str
    created_at: datetime
