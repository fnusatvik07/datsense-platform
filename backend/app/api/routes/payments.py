import hashlib
import hmac

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.deps import get_db, get_current_admin
from app.models import User, Booking, Payment
from app.schemas import (
    PaymentSummary,
    TransactionResponse,
    PaginatedResponse,
)

router = APIRouter(prefix="/payments", tags=["Payments"])


@router.post("/razorpay/webhook")
async def razorpay_webhook(
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Handle Razorpay webhook events. Verifies the webhook signature."""
    body = await request.body()
    signature = request.headers.get("X-Razorpay-Signature", "")

    # Verify webhook signature
    expected_sig = hmac.new(
        settings.RAZORPAY_WEBHOOK_SECRET.encode(),
        body,
        hashlib.sha256,
    ).hexdigest()

    if not hmac.compare_digest(expected_sig, signature):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid webhook signature",
        )

    payload = await request.json()
    event = payload.get("event", "")

    if event == "payment.captured":
        payment_entity = payload.get("payload", {}).get("payment", {}).get("entity", {})
        order_id = payment_entity.get("order_id")
        payment_id = payment_entity.get("id")

        if order_id:
            result = await db.execute(
                select(Payment).where(Payment.provider_order_id == order_id)
            )
            payment = result.scalar_one_or_none()
            if payment:
                payment.provider_payment_id = payment_id
                payment.payment_status = "captured"
                payment.raw_payload_json = payload

                # Also update booking
                booking_result = await db.execute(
                    select(Booking).where(Booking.id == payment.booking_id)
                )
                booking = booking_result.scalar_one_or_none()
                if booking:
                    booking.booking_status = "confirmed"
                    booking.payment_status = "paid"

                await db.commit()

    elif event == "payment.failed":
        payment_entity = payload.get("payload", {}).get("payment", {}).get("entity", {})
        order_id = payment_entity.get("order_id")

        if order_id:
            result = await db.execute(
                select(Payment).where(Payment.provider_order_id == order_id)
            )
            payment = result.scalar_one_or_none()
            if payment:
                payment.payment_status = "failed"
                payment.raw_payload_json = payload

                booking_result = await db.execute(
                    select(Booking).where(Booking.id == payment.booking_id)
                )
                booking = booking_result.scalar_one_or_none()
                if booking:
                    booking.payment_status = "failed"

                await db.commit()

    return {"status": "ok"}


# ---------------------------------------------------------------------------
# Admin routes
# ---------------------------------------------------------------------------


@router.get("/admin/payments/summary", response_model=PaymentSummary)
async def payment_summary(
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """Get payment summary statistics."""
    # Total revenue from captured payments
    rev_result = await db.execute(
        select(func.coalesce(func.sum(Payment.amount), 0)).where(
            Payment.payment_status == "captured"
        )
    )
    total_revenue = rev_result.scalar() or 0

    # Total bookings with paid status
    bookings_result = await db.execute(
        select(func.count(Booking.id)).where(Booking.payment_status == "paid")
    )
    total_bookings = bookings_result.scalar() or 0

    # Pending amount (created but not captured)
    pending_result = await db.execute(
        select(func.coalesce(func.sum(Payment.amount), 0)).where(
            Payment.payment_status == "created"
        )
    )
    pending_amount = pending_result.scalar() or 0

    return PaymentSummary(
        total_revenue=total_revenue,
        total_bookings=total_bookings,
        pending_amount=pending_amount,
    )


@router.get(
    "/admin/payments/transactions",
    response_model=PaginatedResponse[TransactionResponse],
)
async def list_transactions(
    payment_status: str | None = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """List payment transactions with optional status filter."""
    base_q = select(Payment)
    count_q = select(func.count(Payment.id))

    if payment_status:
        base_q = base_q.where(Payment.payment_status == payment_status)
        count_q = count_q.where(Payment.payment_status == payment_status)

    total_result = await db.execute(count_q)
    total = total_result.scalar() or 0

    offset = (page - 1) * page_size
    result = await db.execute(
        base_q.order_by(Payment.created_at.desc())
        .offset(offset)
        .limit(page_size)
    )
    payments = result.scalars().all()

    return PaginatedResponse(
        items=[TransactionResponse.model_validate(p) for p in payments],
        total=total,
        page=page,
        page_size=page_size,
    )
