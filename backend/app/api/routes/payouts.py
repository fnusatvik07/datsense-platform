from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_db, get_current_admin
from app.models import User, Payment, PayoutTransaction
from app.schemas import (
    PayoutSummary,
    PayoutTransactionResponse,
    PaginatedResponse,
)

router = APIRouter(prefix="/admin/payouts", tags=["Payouts"])


@router.get("/summary", response_model=PayoutSummary)
async def payout_summary(
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """Get payout summary: available balance, pending, withdrawn, lifetime earnings."""
    # Lifetime earnings from captured payments
    earnings_result = await db.execute(
        select(func.coalesce(func.sum(Payment.amount), 0)).where(
            Payment.payment_status == "captured"
        )
    )
    lifetime_earnings = earnings_result.scalar() or 0

    # Total withdrawn (settled payouts)
    withdrawn_result = await db.execute(
        select(func.coalesce(func.sum(PayoutTransaction.net_amount), 0)).where(
            PayoutTransaction.payout_status == "settled"
        )
    )
    total_withdrawn = withdrawn_result.scalar() or 0

    # Pending payout
    pending_result = await db.execute(
        select(func.coalesce(func.sum(PayoutTransaction.net_amount), 0)).where(
            PayoutTransaction.payout_status == "pending"
        )
    )
    pending_payout = pending_result.scalar() or 0

    available_balance = lifetime_earnings - total_withdrawn - pending_payout

    return PayoutSummary(
        available_balance=available_balance,
        pending_payout=pending_payout,
        total_withdrawn=total_withdrawn,
        lifetime_earnings=lifetime_earnings,
    )


@router.get("/transactions", response_model=PaginatedResponse[PayoutTransactionResponse])
async def payout_transactions(
    payout_status: str | None = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """List payout transaction history."""
    base_q = select(PayoutTransaction)
    count_q = select(func.count(PayoutTransaction.id))

    if payout_status:
        base_q = base_q.where(PayoutTransaction.payout_status == payout_status)
        count_q = count_q.where(PayoutTransaction.payout_status == payout_status)

    total_result = await db.execute(count_q)
    total = total_result.scalar() or 0

    offset = (page - 1) * page_size
    result = await db.execute(
        base_q.order_by(PayoutTransaction.created_at.desc())
        .offset(offset)
        .limit(page_size)
    )
    transactions = result.scalars().all()

    return PaginatedResponse(
        items=[PayoutTransactionResponse.model_validate(t) for t in transactions],
        total=total,
        page=page,
        page_size=page_size,
    )
