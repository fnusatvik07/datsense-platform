from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_db, get_current_admin
from app.models import User, Coupon
from app.schemas import (
    CouponCreate,
    CouponUpdate,
    CouponResponse,
    CouponValidateRequest,
    CouponValidateResponse,
    PaginatedResponse,
)

router = APIRouter(tags=["Coupons"])


# ---------------------------------------------------------------------------
# Admin routes
# ---------------------------------------------------------------------------


@router.post(
    "/admin/coupons",
    response_model=CouponResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_coupon(
    payload: CouponCreate,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """Create a new coupon."""
    # Check code uniqueness
    existing = await db.execute(
        select(Coupon).where(Coupon.code == payload.code)
    )
    if existing.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Coupon code already exists",
        )

    coupon = Coupon(**payload.model_dump())
    db.add(coupon)
    await db.commit()
    await db.refresh(coupon)
    return coupon


@router.get("/admin/coupons", response_model=PaginatedResponse[CouponResponse])
async def list_coupons(
    is_active: bool | None = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """List all coupons with optional active filter."""
    base_q = select(Coupon)
    count_q = select(func.count(Coupon.id))

    if is_active is not None:
        base_q = base_q.where(Coupon.is_active == is_active)
        count_q = count_q.where(Coupon.is_active == is_active)

    total_result = await db.execute(count_q)
    total = total_result.scalar() or 0

    offset = (page - 1) * page_size
    result = await db.execute(
        base_q.order_by(Coupon.created_at.desc())
        .offset(offset)
        .limit(page_size)
    )
    coupons = result.scalars().all()

    return PaginatedResponse(
        items=[CouponResponse.model_validate(c) for c in coupons],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.patch("/admin/coupons/{id}", response_model=CouponResponse)
async def update_coupon(
    id: UUID,
    payload: CouponUpdate,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """Update an existing coupon."""
    result = await db.execute(select(Coupon).where(Coupon.id == id))
    coupon = result.scalar_one_or_none()
    if not coupon:
        raise HTTPException(status_code=404, detail="Coupon not found")

    update_data = payload.model_dump(exclude_unset=True)

    # If code is being changed, check uniqueness
    if "code" in update_data and update_data["code"]:
        existing = await db.execute(
            select(Coupon).where(Coupon.code == update_data["code"], Coupon.id != id)
        )
        if existing.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Coupon code already exists",
            )

    for field, value in update_data.items():
        setattr(coupon, field, value)

    await db.commit()
    await db.refresh(coupon)
    return coupon


# ---------------------------------------------------------------------------
# Public route
# ---------------------------------------------------------------------------


@router.post("/coupons/validate", response_model=CouponValidateResponse)
async def validate_coupon(
    payload: CouponValidateRequest,
    db: AsyncSession = Depends(get_db),
):
    """Validate a coupon code for a specific workshop (public)."""
    result = await db.execute(
        select(Coupon).where(Coupon.code == payload.code)
    )
    coupon = result.scalar_one_or_none()

    if not coupon:
        return CouponValidateResponse(valid=False, message="Coupon not found")

    if not coupon.is_active:
        return CouponValidateResponse(valid=False, message="Coupon is inactive")

    # Check if coupon applies to this workshop
    if coupon.applies_to_workshop_id and coupon.applies_to_workshop_id != payload.workshop_id:
        return CouponValidateResponse(
            valid=False, message="Coupon not valid for this workshop"
        )

    # Check max redemptions
    if coupon.max_redemptions and coupon.redemption_count >= coupon.max_redemptions:
        return CouponValidateResponse(
            valid=False, message="Coupon has reached maximum redemptions"
        )

    # Check date validity
    now = datetime.utcnow()
    if coupon.starts_at and now < coupon.starts_at:
        return CouponValidateResponse(valid=False, message="Coupon is not yet active")
    if coupon.ends_at and now > coupon.ends_at:
        return CouponValidateResponse(valid=False, message="Coupon has expired")

    return CouponValidateResponse(
        valid=True,
        discount_type=coupon.discount_type,
        discount_value=coupon.discount_value,
        message="Coupon is valid",
    )
