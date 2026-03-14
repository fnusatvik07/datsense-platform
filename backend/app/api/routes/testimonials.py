from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.deps import get_db, get_current_admin
from app.models import User, Booking, Testimonial
from app.schemas import (
    TestimonialCreate,
    TestimonialResponse,
    TestimonialAdminUpdate,
    PaginatedResponse,
)

router = APIRouter(tags=["Testimonials"])


# ---------------------------------------------------------------------------
# Public route
# ---------------------------------------------------------------------------


@router.post(
    "/bookings/{booking_id}/testimonial",
    response_model=TestimonialResponse,
    status_code=status.HTTP_201_CREATED,
)
async def submit_testimonial(
    booking_id: UUID,
    payload: TestimonialCreate,
    db: AsyncSession = Depends(get_db),
):
    """Submit a testimonial for a confirmed booking (public)."""
    # Validate booking
    result = await db.execute(
        select(Booking).where(Booking.id == booking_id)
    )
    booking = result.scalar_one_or_none()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    if booking.booking_status != "confirmed":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Can only submit testimonials for confirmed bookings",
        )

    # Check if testimonial already exists for this booking
    existing = await db.execute(
        select(Testimonial).where(Testimonial.booking_id == booking_id)
    )
    if existing.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Testimonial already submitted for this booking",
        )

    testimonial = Testimonial(
        booking_id=booking.id,
        user_id=booking.user_id,
        workshop_id=booking.workshop_id,
        rating=payload.rating,
        content=payload.content,
    )
    db.add(testimonial)
    await db.commit()
    await db.refresh(testimonial)

    resp = TestimonialResponse.model_validate(testimonial)
    resp.attendee_name = booking.attendee_name
    return resp


# ---------------------------------------------------------------------------
# Admin routes
# ---------------------------------------------------------------------------


@router.get(
    "/admin/testimonials",
    response_model=PaginatedResponse[TestimonialResponse],
)
async def list_testimonials(
    is_approved: bool | None = None,
    is_featured: bool | None = None,
    workshop_id: UUID | None = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """List all testimonials with optional filters."""
    base_q = select(Testimonial).options(selectinload(Testimonial.booking))
    count_q = select(func.count(Testimonial.id))

    if is_approved is not None:
        base_q = base_q.where(Testimonial.is_approved == is_approved)
        count_q = count_q.where(Testimonial.is_approved == is_approved)
    if is_featured is not None:
        base_q = base_q.where(Testimonial.is_featured == is_featured)
        count_q = count_q.where(Testimonial.is_featured == is_featured)
    if workshop_id:
        base_q = base_q.where(Testimonial.workshop_id == workshop_id)
        count_q = count_q.where(Testimonial.workshop_id == workshop_id)

    total_result = await db.execute(count_q)
    total = total_result.scalar() or 0

    offset = (page - 1) * page_size
    result = await db.execute(
        base_q.order_by(Testimonial.created_at.desc())
        .offset(offset)
        .limit(page_size)
    )
    testimonials = result.scalars().all()

    items = []
    for t in testimonials:
        resp = TestimonialResponse.model_validate(t)
        if t.booking:
            resp.attendee_name = t.booking.attendee_name
        items.append(resp)

    return PaginatedResponse(
        items=items, total=total, page=page, page_size=page_size
    )


@router.patch("/admin/testimonials/{id}", response_model=TestimonialResponse)
async def update_testimonial(
    id: UUID,
    payload: TestimonialAdminUpdate,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """Approve or feature a testimonial."""
    result = await db.execute(
        select(Testimonial)
        .where(Testimonial.id == id)
        .options(selectinload(Testimonial.booking))
    )
    testimonial = result.scalar_one_or_none()
    if not testimonial:
        raise HTTPException(status_code=404, detail="Testimonial not found")

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(testimonial, field, value)

    await db.commit()
    await db.refresh(testimonial)

    resp = TestimonialResponse.model_validate(testimonial)
    if testimonial.booking:
        resp.attendee_name = testimonial.booking.attendee_name
    return resp
