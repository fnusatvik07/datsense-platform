from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_db, get_current_admin
from app.models import User, Workshop, WorkshopSession, Booking
from app.schemas import (
    SessionCreate,
    SessionUpdate,
    SessionResponse,
    SessionPublicResponse,
    MessageResponse,
)

router = APIRouter(tags=["Sessions"])


# ---------------------------------------------------------------------------
# Admin routes
# ---------------------------------------------------------------------------


@router.post(
    "/admin/workshops/{workshop_id}/sessions",
    response_model=SessionResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_session(
    workshop_id: UUID,
    payload: SessionCreate,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """Create a new session for a workshop."""
    # Verify workshop exists
    ws_result = await db.execute(select(Workshop).where(Workshop.id == workshop_id))
    workshop = ws_result.scalar_one_or_none()
    if not workshop:
        raise HTTPException(status_code=404, detail="Workshop not found")

    session = WorkshopSession(
        workshop_id=workshop_id,
        start_at=payload.start_at,
        end_at=payload.end_at,
        timezone=payload.timezone,
        capacity=payload.capacity,
        meeting_provider=payload.meeting_provider,
        meeting_link=payload.meeting_link,
        meeting_password=payload.meeting_password,
        session_notes=payload.session_notes,
        reminder_enabled=payload.reminder_enabled,
    )
    db.add(session)
    await db.commit()
    await db.refresh(session)
    return session


@router.patch("/admin/sessions/{id}", response_model=SessionResponse)
async def update_session(
    id: UUID,
    payload: SessionUpdate,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """Update an existing session."""
    result = await db.execute(select(WorkshopSession).where(WorkshopSession.id == id))
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(session, field, value)

    await db.commit()
    await db.refresh(session)
    return session


@router.delete("/admin/sessions/{id}", response_model=MessageResponse)
async def delete_session(
    id: UUID,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """Delete a session."""
    result = await db.execute(select(WorkshopSession).where(WorkshopSession.id == id))
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    # Check for existing confirmed bookings
    booking_count_result = await db.execute(
        select(func.count(Booking.id)).where(
            Booking.session_id == id,
            Booking.booking_status == "confirmed",
        )
    )
    confirmed_count = booking_count_result.scalar() or 0
    if confirmed_count > 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Cannot delete session with {confirmed_count} confirmed bookings",
        )

    await db.delete(session)
    await db.commit()
    return MessageResponse(message="Session deleted successfully")


# ---------------------------------------------------------------------------
# Public routes
# ---------------------------------------------------------------------------


@router.get(
    "/public/workshops/{slug}/sessions",
    response_model=list[SessionPublicResponse],
)
async def get_public_sessions(
    slug: str,
    db: AsyncSession = Depends(get_db),
):
    """Get available sessions for a workshop by slug (public, no meeting links)."""
    # Look up workshop by slug
    ws_result = await db.execute(
        select(Workshop).where(
            Workshop.slug == slug,
            Workshop.visibility_status.in_(["public", "private"]),
        )
    )
    workshop = ws_result.scalar_one_or_none()
    if not workshop:
        raise HTTPException(status_code=404, detail="Workshop not found")

    # Fetch sessions that are scheduled
    sessions_result = await db.execute(
        select(WorkshopSession).where(
            WorkshopSession.workshop_id == workshop.id,
            WorkshopSession.session_status == "scheduled",
        )
        .order_by(WorkshopSession.start_at.asc())
    )
    sessions = sessions_result.scalars().all()

    # Calculate available seats for each session
    items: list[SessionPublicResponse] = []
    for s in sessions:
        booking_count_result = await db.execute(
            select(func.count(Booking.id)).where(
                Booking.session_id == s.id,
                Booking.booking_status.in_(["confirmed", "initiated"]),
            )
        )
        booked = booking_count_result.scalar() or 0
        available = (s.capacity - booked) if s.capacity is not None else None

        resp = SessionPublicResponse.model_validate(s)
        resp.available_seats = available
        items.append(resp)

    return items
