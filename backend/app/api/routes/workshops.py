import re
import uuid as _uuid
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select, func, or_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.deps import get_db, get_current_admin
from app.models import User, Workshop, WorkshopSession, Booking, Testimonial, WorkshopTemplate
from app.schemas import (
    WorkshopCreate,
    WorkshopUpdate,
    WorkshopResponse,
    WorkshopListResponse,
    WorkshopPublicResponse,
    MessageResponse,
    PaginatedResponse,
)

router = APIRouter(prefix="/admin/workshops", tags=["Workshops"])
public_router = APIRouter(tags=["Workshops"])


def _slugify(text: str) -> str:
    """Convert a title string into a URL-friendly slug."""
    text = text.lower().strip()
    text = re.sub(r"[^\w\s-]", "", text)
    text = re.sub(r"[\s_]+", "-", text)
    text = re.sub(r"-+", "-", text)
    return text


# ---------------------------------------------------------------------------
# Admin routes
# ---------------------------------------------------------------------------


@router.post("/", response_model=WorkshopResponse, status_code=status.HTTP_201_CREATED)
async def create_workshop(
    payload: WorkshopCreate,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """Create a new workshop. Auto-generates slug from title if not provided."""
    slug = payload.slug or _slugify(payload.title)

    # Check slug uniqueness
    existing = await db.execute(select(Workshop).where(Workshop.slug == slug))
    if existing.scalar_one_or_none():
        slug = f"{slug}-{_uuid.uuid4().hex[:6]}"

    workshop = Workshop(
        **payload.model_dump(exclude={"slug"}),
        slug=slug,
        created_by=current_admin.id,
    )
    db.add(workshop)
    await db.commit()
    await db.refresh(workshop)

    # Attach counts for the response
    workshop.sessions_count = 0  # type: ignore[attr-defined]
    workshop.bookings_count = 0  # type: ignore[attr-defined]
    return workshop


@router.get("/", response_model=PaginatedResponse[WorkshopListResponse])
async def list_workshops(
    service_type: str | None = None,
    visibility_status: str | None = None,
    search: str | None = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """List workshops with optional filters and pagination."""
    base_q = select(Workshop)
    count_q = select(func.count(Workshop.id))

    if service_type:
        base_q = base_q.where(Workshop.service_type == service_type)
        count_q = count_q.where(Workshop.service_type == service_type)
    if visibility_status:
        base_q = base_q.where(Workshop.visibility_status == visibility_status)
        count_q = count_q.where(Workshop.visibility_status == visibility_status)
    if search:
        pattern = f"%{search}%"
        search_filter = or_(
            Workshop.title.ilike(pattern),
            Workshop.short_description.ilike(pattern),
        )
        base_q = base_q.where(search_filter)
        count_q = count_q.where(search_filter)

    total_result = await db.execute(count_q)
    total = total_result.scalar() or 0

    offset = (page - 1) * page_size
    result = await db.execute(
        base_q.options(
            selectinload(Workshop.sessions),
            selectinload(Workshop.bookings),
        )
        .order_by(Workshop.created_at.desc())
        .offset(offset)
        .limit(page_size)
    )
    workshops = result.scalars().all()

    items = []
    for w in workshops:
        item = WorkshopListResponse.model_validate(w)
        item.sessions_count = len(w.sessions)
        item.bookings_count = len(w.bookings)
        items.append(item)

    return PaginatedResponse(
        items=items, total=total, page=page, page_size=page_size
    )


@router.get("/{id}", response_model=WorkshopResponse)
async def get_workshop(
    id: UUID,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """Get a single workshop with sessions and booking count."""
    result = await db.execute(
        select(Workshop)
        .where(Workshop.id == id)
        .options(
            selectinload(Workshop.sessions),
            selectinload(Workshop.bookings),
        )
    )
    workshop = result.scalar_one_or_none()
    if not workshop:
        raise HTTPException(status_code=404, detail="Workshop not found")

    resp = WorkshopResponse.model_validate(workshop)
    resp.sessions_count = len(workshop.sessions)
    resp.bookings_count = len(workshop.bookings)
    return resp


@router.patch("/{id}", response_model=WorkshopResponse)
async def update_workshop(
    id: UUID,
    payload: WorkshopUpdate,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """Update workshop fields."""
    result = await db.execute(select(Workshop).where(Workshop.id == id))
    workshop = result.scalar_one_or_none()
    if not workshop:
        raise HTTPException(status_code=404, detail="Workshop not found")

    update_data = payload.model_dump(exclude_unset=True)

    # If slug is being changed, check uniqueness
    if "slug" in update_data and update_data["slug"]:
        existing = await db.execute(
            select(Workshop).where(
                Workshop.slug == update_data["slug"], Workshop.id != id
            )
        )
        if existing.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Slug already in use",
            )

    for field, value in update_data.items():
        setattr(workshop, field, value)

    await db.commit()
    await db.refresh(workshop)
    return workshop


@router.post("/{id}/publish", response_model=WorkshopResponse)
async def publish_workshop(
    id: UUID,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """Set workshop publish_status to published and visibility_status to public."""
    result = await db.execute(select(Workshop).where(Workshop.id == id))
    workshop = result.scalar_one_or_none()
    if not workshop:
        raise HTTPException(status_code=404, detail="Workshop not found")

    workshop.publish_status = "published"
    workshop.visibility_status = "public"
    await db.commit()
    await db.refresh(workshop)
    return workshop


@router.post("/{id}/duplicate", response_model=WorkshopResponse, status_code=status.HTTP_201_CREATED)
async def duplicate_workshop(
    id: UUID,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """Duplicate a workshop with a new slug."""
    result = await db.execute(
        select(Workshop).where(Workshop.id == id)
    )
    original = result.scalar_one_or_none()
    if not original:
        raise HTTPException(status_code=404, detail="Workshop not found")

    new_slug = f"{original.slug}-copy-{_uuid.uuid4().hex[:6]}"

    copy_fields = [
        "service_type", "title", "subtitle", "category", "short_description",
        "long_description", "duration_minutes", "price_amount", "currency",
        "poster_url", "max_seats", "prerequisites", "who_should_attend",
        "curriculum_json", "faqs_json", "instructor_name", "instructor_bio",
        "recording_enabled", "certificate_enabled",
    ]

    new_workshop = Workshop(
        slug=new_slug,
        visibility_status="draft",
        publish_status="draft",
        created_by=current_admin.id,
        **{f: getattr(original, f) for f in copy_fields},
    )
    db.add(new_workshop)
    await db.commit()
    await db.refresh(new_workshop)

    new_workshop.sessions_count = 0  # type: ignore[attr-defined]
    new_workshop.bookings_count = 0  # type: ignore[attr-defined]
    return new_workshop


@router.post("/{id}/template", response_model=MessageResponse)
async def save_as_template(
    id: UUID,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """Save a workshop as a reusable template."""
    result = await db.execute(select(Workshop).where(Workshop.id == id))
    workshop = result.scalar_one_or_none()
    if not workshop:
        raise HTTPException(status_code=404, detail="Workshop not found")

    config = {
        "service_type": workshop.service_type,
        "title": workshop.title,
        "subtitle": workshop.subtitle,
        "category": workshop.category,
        "short_description": workshop.short_description,
        "long_description": workshop.long_description,
        "duration_minutes": workshop.duration_minutes,
        "price_amount": workshop.price_amount,
        "currency": workshop.currency,
        "max_seats": workshop.max_seats,
        "prerequisites": workshop.prerequisites,
        "who_should_attend": workshop.who_should_attend,
        "curriculum_json": workshop.curriculum_json,
        "faqs_json": workshop.faqs_json,
        "instructor_name": workshop.instructor_name,
        "instructor_bio": workshop.instructor_bio,
        "recording_enabled": workshop.recording_enabled,
        "certificate_enabled": workshop.certificate_enabled,
    }

    template = WorkshopTemplate(
        name=f"Template - {workshop.title}",
        service_type=workshop.service_type,
        config_json=config,
        created_by=current_admin.id,
    )
    db.add(template)
    await db.commit()

    return MessageResponse(message="Workshop saved as template")


@router.delete("/{id}", response_model=MessageResponse)
async def delete_workshop(
    id: UUID,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """Soft delete (archive) a workshop by setting visibility_status to archived."""
    result = await db.execute(select(Workshop).where(Workshop.id == id))
    workshop = result.scalar_one_or_none()
    if not workshop:
        raise HTTPException(status_code=404, detail="Workshop not found")

    workshop.visibility_status = "archived"
    workshop.publish_status = "draft"
    await db.commit()

    return MessageResponse(message="Workshop archived successfully")


# ---------------------------------------------------------------------------
# Public route
# ---------------------------------------------------------------------------


@public_router.get("/public/workshops/{slug}", response_model=WorkshopPublicResponse)
async def get_public_workshop(
    slug: str,
    db: AsyncSession = Depends(get_db),
):
    """Get a workshop by slug (public). Only public/private workshops are visible.

    Includes approved testimonials and sessions (without meeting links).
    """
    result = await db.execute(
        select(Workshop)
        .where(
            Workshop.slug == slug,
            Workshop.visibility_status.in_(["public", "private"]),
        )
        .options(
            selectinload(Workshop.sessions),
            selectinload(Workshop.testimonials),
        )
    )
    workshop = result.scalar_one_or_none()
    if not workshop:
        raise HTTPException(status_code=404, detail="Workshop not found")

    resp = WorkshopPublicResponse.model_validate(workshop)
    resp.sessions_count = len(workshop.sessions)
    return resp
