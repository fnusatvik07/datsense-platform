import csv
import io
from datetime import datetime
from uuid import UUID

import razorpay
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.deps import get_db, get_current_admin
from app.models import User, Workshop, WorkshopSession, Booking, Coupon, Payment
from app.schemas import (
    BookingInitiate,
    BookingConfirm,
    BookingResponse,
    BookingListResponse,
    BookingAdminUpdate,
    RazorpayOrderResponse,
    MessageResponse,
    PaginatedResponse,
)

router = APIRouter(tags=["Bookings"])


def _get_razorpay_client() -> razorpay.Client:
    return razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))


def _build_booking_response(booking: Booking) -> BookingResponse:
    """Build a BookingResponse with joined workshop/session info."""
    resp = BookingResponse.model_validate(booking)
    if booking.workshop:
        resp.workshop_title = booking.workshop.title
    if booking.session:
        resp.session_start_at = booking.session.start_at
        resp.session_timezone = booking.session.timezone
    if booking.coupon:
        resp.coupon_code = booking.coupon.code
    return resp


# ---------------------------------------------------------------------------
# Public routes
# ---------------------------------------------------------------------------


@router.post("/bookings/initiate", response_model=RazorpayOrderResponse, status_code=status.HTTP_201_CREATED)
async def initiate_booking(
    payload: BookingInitiate,
    db: AsyncSession = Depends(get_db),
):
    """Create a booking and a Razorpay order. Validates session capacity and applies coupon."""
    # Validate workshop
    ws_result = await db.execute(select(Workshop).where(Workshop.id == payload.workshop_id))
    workshop = ws_result.scalar_one_or_none()
    if not workshop:
        raise HTTPException(status_code=404, detail="Workshop not found")

    # Validate session
    sess_result = await db.execute(
        select(WorkshopSession).where(
            WorkshopSession.id == payload.session_id,
            WorkshopSession.workshop_id == payload.workshop_id,
        )
    )
    session = sess_result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    # Check capacity
    if session.capacity is not None:
        booked_result = await db.execute(
            select(func.count(Booking.id)).where(
                Booking.session_id == session.id,
                Booking.booking_status.in_(["confirmed", "initiated"]),
            )
        )
        booked = booked_result.scalar() or 0
        if booked >= session.capacity:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Session is fully booked",
            )

    # Calculate amount and apply coupon
    amount = workshop.price_amount
    coupon_id = None

    if payload.coupon_code:
        coupon_result = await db.execute(
            select(Coupon).where(
                Coupon.code == payload.coupon_code,
                Coupon.is_active == True,  # noqa: E712
            )
        )
        coupon = coupon_result.scalar_one_or_none()
        if not coupon:
            raise HTTPException(status_code=400, detail="Invalid coupon code")

        # Check if coupon applies to this workshop
        if coupon.applies_to_workshop_id and coupon.applies_to_workshop_id != workshop.id:
            raise HTTPException(status_code=400, detail="Coupon not valid for this workshop")

        # Check max redemptions
        if coupon.max_redemptions and coupon.redemption_count >= coupon.max_redemptions:
            raise HTTPException(status_code=400, detail="Coupon has reached max redemptions")

        # Check date validity
        now = datetime.utcnow()
        if coupon.starts_at and now < coupon.starts_at:
            raise HTTPException(status_code=400, detail="Coupon is not yet active")
        if coupon.ends_at and now > coupon.ends_at:
            raise HTTPException(status_code=400, detail="Coupon has expired")

        # Apply discount
        if coupon.discount_type == "percentage":
            discount = int(amount * coupon.discount_value / 100)
        else:  # flat
            discount = coupon.discount_value
        amount = max(amount - discount, 0)
        coupon_id = coupon.id

    # Find or create user by email
    user_result = await db.execute(
        select(User).where(User.email == payload.attendee_email)
    )
    user = user_result.scalar_one_or_none()
    if not user:
        user = User(
            name=payload.attendee_name,
            email=payload.attendee_email,
            phone=payload.attendee_phone,
            linkedin_url=payload.attendee_linkedin,
            company=payload.attendee_company,
        )
        db.add(user)
        await db.flush()

    # Create booking
    booking = Booking(
        workshop_id=workshop.id,
        session_id=session.id,
        user_id=user.id,
        attendee_name=payload.attendee_name,
        attendee_email=payload.attendee_email,
        attendee_phone=payload.attendee_phone,
        attendee_linkedin=payload.attendee_linkedin,
        attendee_role=payload.attendee_role,
        attendee_company=payload.attendee_company,
        attendee_experience_level=payload.attendee_experience_level,
        coupon_id=coupon_id,
        booking_status="initiated",
        payment_status="pending",
        amount_paid=amount,
        currency=workshop.currency,
    )
    db.add(booking)
    await db.flush()

    # Create Razorpay order
    client = _get_razorpay_client()
    rz_order = client.order.create(
        data={
            "amount": amount * 100,  # Razorpay expects paise
            "currency": workshop.currency,
            "receipt": str(booking.id),
        }
    )

    # Store payment record
    payment = Payment(
        booking_id=booking.id,
        provider="razorpay",
        provider_order_id=rz_order["id"],
        amount=amount,
        currency=workshop.currency,
        payment_status="created",
    )
    db.add(payment)
    await db.commit()

    return RazorpayOrderResponse(
        order_id=rz_order["id"],
        amount=amount * 100,
        currency=workshop.currency,
        key_id=settings.RAZORPAY_KEY_ID,
    )


@router.post("/bookings/confirm", response_model=BookingResponse)
async def confirm_booking(
    payload: BookingConfirm,
    db: AsyncSession = Depends(get_db),
):
    """Verify Razorpay payment signature, confirm booking, trigger confirmation email."""
    # Find payment by order ID
    pay_result = await db.execute(
        select(Payment).where(Payment.provider_order_id == payload.razorpay_order_id)
    )
    payment = pay_result.scalar_one_or_none()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment record not found")

    # Verify signature
    client = _get_razorpay_client()
    try:
        client.utility.verify_payment_signature(
            {
                "razorpay_order_id": payload.razorpay_order_id,
                "razorpay_payment_id": payload.razorpay_payment_id,
                "razorpay_signature": payload.razorpay_signature,
            }
        )
    except razorpay.errors.SignatureVerificationError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Payment signature verification failed",
        )

    # Update payment
    payment.provider_payment_id = payload.razorpay_payment_id
    payment.provider_signature = payload.razorpay_signature
    payment.payment_status = "captured"

    # Update booking
    booking_result = await db.execute(
        select(Booking)
        .where(Booking.id == payment.booking_id)
        .options(
            selectinload(Booking.workshop),
            selectinload(Booking.session),
            selectinload(Booking.coupon),
        )
    )
    booking = booking_result.scalar_one_or_none()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    booking.booking_status = "confirmed"
    booking.payment_status = "paid"

    # Increment coupon redemption count
    if booking.coupon_id:
        coupon_result = await db.execute(
            select(Coupon).where(Coupon.id == booking.coupon_id)
        )
        coupon = coupon_result.scalar_one_or_none()
        if coupon:
            coupon.redemption_count += 1

    await db.commit()
    await db.refresh(booking)

    # TODO: Trigger confirmation email via email service

    return _build_booking_response(booking)


# ---------------------------------------------------------------------------
# Admin routes
# ---------------------------------------------------------------------------


@router.get("/admin/bookings", response_model=PaginatedResponse[BookingListResponse])
async def list_bookings(
    booking_status: str | None = None,
    workshop_id: UUID | None = None,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """List all bookings with optional filters. Paginated."""
    base_q = select(Booking)
    count_q = select(func.count(Booking.id))

    filters = []
    if booking_status:
        filters.append(Booking.booking_status == booking_status)
    if workshop_id:
        filters.append(Booking.workshop_id == workshop_id)
    if date_from:
        filters.append(Booking.booked_at >= date_from)
    if date_to:
        filters.append(Booking.booked_at <= date_to)

    if filters:
        combined = and_(*filters)
        base_q = base_q.where(combined)
        count_q = count_q.where(combined)

    total_result = await db.execute(count_q)
    total = total_result.scalar() or 0

    offset = (page - 1) * page_size
    result = await db.execute(
        base_q.options(
            selectinload(Booking.workshop),
            selectinload(Booking.session),
        )
        .order_by(Booking.booked_at.desc())
        .offset(offset)
        .limit(page_size)
    )
    bookings = result.scalars().all()

    items = []
    for b in bookings:
        item = BookingListResponse.model_validate(b)
        if b.workshop:
            item.workshop_title = b.workshop.title
        if b.session:
            item.session_start_at = b.session.start_at
        items.append(item)

    return PaginatedResponse(
        items=items, total=total, page=page, page_size=page_size
    )


@router.get("/admin/bookings/export")
async def export_bookings(
    booking_status: str | None = None,
    workshop_id: UUID | None = None,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """Export bookings as CSV."""
    base_q = select(Booking).options(
        selectinload(Booking.workshop),
        selectinload(Booking.session),
    )
    if booking_status:
        base_q = base_q.where(Booking.booking_status == booking_status)
    if workshop_id:
        base_q = base_q.where(Booking.workshop_id == workshop_id)

    result = await db.execute(base_q.order_by(Booking.booked_at.desc()))
    bookings = result.scalars().all()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Booking ID", "Attendee Name", "Attendee Email", "Attendee Phone",
        "Workshop", "Session Date", "Status", "Payment Status",
        "Amount Paid", "Booked At",
    ])
    for b in bookings:
        writer.writerow([
            str(b.id),
            b.attendee_name,
            b.attendee_email,
            b.attendee_phone or "",
            b.workshop.title if b.workshop else "",
            str(b.session.start_at) if b.session else "",
            b.booking_status,
            b.payment_status,
            b.amount_paid,
            str(b.booked_at),
        ])

    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=bookings.csv"},
    )


@router.get("/admin/bookings/{id}", response_model=BookingResponse)
async def get_booking(
    id: UUID,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """Get a single booking detail."""
    result = await db.execute(
        select(Booking)
        .where(Booking.id == id)
        .options(
            selectinload(Booking.workshop),
            selectinload(Booking.session),
            selectinload(Booking.coupon),
        )
    )
    booking = result.scalar_one_or_none()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    return _build_booking_response(booking)


@router.patch("/admin/bookings/{id}", response_model=BookingResponse)
async def update_booking(
    id: UUID,
    payload: BookingAdminUpdate,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """Update booking status, attendance, or admin notes."""
    result = await db.execute(
        select(Booking)
        .where(Booking.id == id)
        .options(
            selectinload(Booking.workshop),
            selectinload(Booking.session),
            selectinload(Booking.coupon),
        )
    )
    booking = result.scalar_one_or_none()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(booking, field, value)

    await db.commit()
    await db.refresh(booking)
    return _build_booking_response(booking)


@router.post("/admin/bookings/{id}/resend-email", response_model=MessageResponse)
async def resend_confirmation_email(
    id: UUID,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """Resend the booking confirmation email."""
    result = await db.execute(select(Booking).where(Booking.id == id))
    booking = result.scalar_one_or_none()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    if booking.booking_status != "confirmed":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Can only resend email for confirmed bookings",
        )

    # TODO: Trigger email via email service
    return MessageResponse(message="Confirmation email queued for resend")


@router.post("/admin/bookings/{id}/refund", response_model=MessageResponse)
async def initiate_refund(
    id: UUID,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """Initiate a refund for a booking via Razorpay."""
    result = await db.execute(
        select(Booking)
        .where(Booking.id == id)
        .options(selectinload(Booking.payments))
    )
    booking = result.scalar_one_or_none()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    if booking.payment_status != "paid":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Booking payment is not in paid status",
        )

    # Find the captured payment
    captured_payment = next(
        (p for p in booking.payments if p.payment_status == "captured"),
        None,
    )
    if not captured_payment or not captured_payment.provider_payment_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No captured payment found for refund",
        )

    # Initiate refund via Razorpay
    client = _get_razorpay_client()
    try:
        client.payment.refund(
            captured_payment.provider_payment_id,
            {"amount": captured_payment.amount * 100},
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Razorpay refund failed: {str(e)}",
        )

    booking.booking_status = "refunded"
    booking.payment_status = "refunded"
    captured_payment.payment_status = "refunded"

    await db.commit()
    return MessageResponse(message="Refund initiated successfully")


@router.post("/admin/bookings/{id}/attendance", response_model=BookingResponse)
async def mark_attendance(
    id: UUID,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """Mark attendance for a booking."""
    result = await db.execute(
        select(Booking)
        .where(Booking.id == id)
        .options(
            selectinload(Booking.workshop),
            selectinload(Booking.session),
            selectinload(Booking.coupon),
        )
    )
    booking = result.scalar_one_or_none()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    booking.attended_flag = True
    booking.attendance_status = "attended"

    await db.commit()
    await db.refresh(booking)
    return _build_booking_response(booking)
