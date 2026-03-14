from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func, case, extract, cast, String
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_db, get_current_admin
from app.models import User, Workshop, Booking, Payment
from app.schemas import (
    AnalyticsOverview,
    RevenueByWorkshop,
    BookingTrend,
)

router = APIRouter(prefix="/admin/analytics", tags=["Analytics"])


@router.get("/overview", response_model=AnalyticsOverview)
async def analytics_overview(
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """Lifetime earnings, bookings, best month, top service type, growth rates."""
    now = datetime.utcnow()

    # Lifetime earnings
    earnings_result = await db.execute(
        select(func.coalesce(func.sum(Payment.amount), 0)).where(
            Payment.payment_status == "captured"
        )
    )
    lifetime_earning = earnings_result.scalar() or 0

    # Lifetime bookings
    bookings_result = await db.execute(
        select(func.count(Booking.id)).where(Booking.booking_status == "confirmed")
    )
    lifetime_bookings = bookings_result.scalar() or 0

    # Best month (by revenue)
    best_month_result = await db.execute(
        select(
            func.to_char(Payment.created_at, "YYYY-MM").label("month"),
            func.sum(Payment.amount).label("total"),
        )
        .where(Payment.payment_status == "captured")
        .group_by(func.to_char(Payment.created_at, "YYYY-MM"))
        .order_by(func.sum(Payment.amount).desc())
        .limit(1)
    )
    best_month_row = best_month_result.first()
    best_month = best_month_row[0] if best_month_row else None

    # Top service type
    top_service_result = await db.execute(
        select(
            Workshop.service_type,
            func.count(Booking.id).label("cnt"),
        )
        .join(Booking, Booking.workshop_id == Workshop.id)
        .where(Booking.booking_status == "confirmed")
        .group_by(Workshop.service_type)
        .order_by(func.count(Booking.id).desc())
        .limit(1)
    )
    top_service_row = top_service_result.first()
    top_service_type = top_service_row[0] if top_service_row else None

    # Weekly revenue growth
    this_week_start = now - timedelta(days=now.weekday())
    last_week_start = this_week_start - timedelta(days=7)

    this_week_rev = await db.execute(
        select(func.coalesce(func.sum(Payment.amount), 0)).where(
            Payment.payment_status == "captured",
            Payment.created_at >= this_week_start,
        )
    )
    tw_rev = this_week_rev.scalar() or 0

    last_week_rev = await db.execute(
        select(func.coalesce(func.sum(Payment.amount), 0)).where(
            Payment.payment_status == "captured",
            Payment.created_at >= last_week_start,
            Payment.created_at < this_week_start,
        )
    )
    lw_rev = last_week_rev.scalar() or 0

    weekly_revenue_growth = (
        ((tw_rev - lw_rev) / lw_rev * 100) if lw_rev > 0 else 0.0
    )

    # Monthly revenue growth
    this_month_start = now.replace(day=1)
    last_month_start = (this_month_start - timedelta(days=1)).replace(day=1)

    this_month_rev = await db.execute(
        select(func.coalesce(func.sum(Payment.amount), 0)).where(
            Payment.payment_status == "captured",
            Payment.created_at >= this_month_start,
        )
    )
    tm_rev = this_month_rev.scalar() or 0

    last_month_rev = await db.execute(
        select(func.coalesce(func.sum(Payment.amount), 0)).where(
            Payment.payment_status == "captured",
            Payment.created_at >= last_month_start,
            Payment.created_at < this_month_start,
        )
    )
    lm_rev = last_month_rev.scalar() or 0

    monthly_revenue_growth = (
        ((tm_rev - lm_rev) / lm_rev * 100) if lm_rev > 0 else 0.0
    )

    # Weekly bookings growth
    this_week_bookings = await db.execute(
        select(func.count(Booking.id)).where(
            Booking.booking_status == "confirmed",
            Booking.booked_at >= this_week_start,
        )
    )
    tw_bk = this_week_bookings.scalar() or 0

    last_week_bookings = await db.execute(
        select(func.count(Booking.id)).where(
            Booking.booking_status == "confirmed",
            Booking.booked_at >= last_week_start,
            Booking.booked_at < this_week_start,
        )
    )
    lw_bk = last_week_bookings.scalar() or 0

    weekly_bookings_growth = (
        ((tw_bk - lw_bk) / lw_bk * 100) if lw_bk > 0 else 0.0
    )

    # Monthly bookings growth
    this_month_bookings = await db.execute(
        select(func.count(Booking.id)).where(
            Booking.booking_status == "confirmed",
            Booking.booked_at >= this_month_start,
        )
    )
    tm_bk = this_month_bookings.scalar() or 0

    last_month_bookings = await db.execute(
        select(func.count(Booking.id)).where(
            Booking.booking_status == "confirmed",
            Booking.booked_at >= last_month_start,
            Booking.booked_at < this_month_start,
        )
    )
    lm_bk = last_month_bookings.scalar() or 0

    monthly_bookings_growth = (
        ((tm_bk - lm_bk) / lm_bk * 100) if lm_bk > 0 else 0.0
    )

    # Conversion rate: confirmed / total initiated
    total_initiated = await db.execute(select(func.count(Booking.id)))
    total_init = total_initiated.scalar() or 0
    conversion_rate = (
        (lifetime_bookings / total_init * 100) if total_init > 0 else 0.0
    )

    # Repeat customer percentage
    total_customers = await db.execute(
        select(func.count(func.distinct(Booking.attendee_email))).where(
            Booking.booking_status == "confirmed"
        )
    )
    total_cust = total_customers.scalar() or 0

    repeat_customers = await db.execute(
        select(func.count()).select_from(
            select(Booking.attendee_email)
            .where(Booking.booking_status == "confirmed")
            .group_by(Booking.attendee_email)
            .having(func.count(Booking.id) > 1)
            .subquery()
        )
    )
    repeat_cust = repeat_customers.scalar() or 0

    repeat_customer_pct = (
        (repeat_cust / total_cust * 100) if total_cust > 0 else 0.0
    )

    return AnalyticsOverview(
        lifetime_earning=lifetime_earning,
        lifetime_bookings=lifetime_bookings,
        best_month=best_month,
        top_service_type=top_service_type,
        weekly_revenue_growth=round(weekly_revenue_growth, 2),
        monthly_revenue_growth=round(monthly_revenue_growth, 2),
        weekly_bookings_growth=round(weekly_bookings_growth, 2),
        monthly_bookings_growth=round(monthly_bookings_growth, 2),
        conversion_rate=round(conversion_rate, 2),
        repeat_customer_pct=round(repeat_customer_pct, 2),
    )


@router.get("/revenue", response_model=list[RevenueByWorkshop])
async def revenue_by_workshop(
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """Revenue breakdown by workshop."""
    result = await db.execute(
        select(
            Workshop.id.label("workshop_id"),
            Workshop.title.label("workshop_title"),
            func.coalesce(func.sum(Booking.amount_paid), 0).label("total_revenue"),
            func.count(Booking.id).label("booking_count"),
        )
        .outerjoin(Booking, Booking.workshop_id == Workshop.id)
        .where(Booking.booking_status == "confirmed")
        .group_by(Workshop.id, Workshop.title)
        .order_by(func.sum(Booking.amount_paid).desc())
    )
    rows = result.all()
    return [
        RevenueByWorkshop(
            workshop_id=r.workshop_id,
            workshop_title=r.workshop_title,
            total_revenue=r.total_revenue,
            booking_count=r.booking_count,
        )
        for r in rows
    ]


@router.get("/bookings", response_model=list[BookingTrend])
async def booking_trends(
    granularity: str = Query("daily", regex="^(daily|weekly|monthly)$"),
    days: int = Query(30, ge=1, le=365),
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """Booking trends aggregated daily, weekly, or monthly."""
    now = datetime.utcnow()
    since = now - timedelta(days=days)

    if granularity == "daily":
        date_expr = func.to_char(Booking.booked_at, "YYYY-MM-DD")
    elif granularity == "weekly":
        date_expr = func.to_char(Booking.booked_at, "IYYY-IW")
    else:  # monthly
        date_expr = func.to_char(Booking.booked_at, "YYYY-MM")

    result = await db.execute(
        select(
            date_expr.label("date"),
            func.count(Booking.id).label("count"),
            func.coalesce(func.sum(Booking.amount_paid), 0).label("revenue"),
        )
        .where(
            Booking.booking_status == "confirmed",
            Booking.booked_at >= since,
        )
        .group_by(date_expr)
        .order_by(date_expr)
    )
    rows = result.all()
    return [
        BookingTrend(date=r.date, count=r.count, revenue=r.revenue)
        for r in rows
    ]


@router.get("/workshops", response_model=list[RevenueByWorkshop])
async def per_workshop_analytics(
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """Per-workshop analytics: revenue and booking counts for all workshops."""
    result = await db.execute(
        select(
            Workshop.id.label("workshop_id"),
            Workshop.title.label("workshop_title"),
            func.coalesce(func.sum(Booking.amount_paid), 0).label("total_revenue"),
            func.count(Booking.id).label("booking_count"),
        )
        .outerjoin(Booking, Booking.workshop_id == Workshop.id)
        .group_by(Workshop.id, Workshop.title)
        .order_by(Workshop.title)
    )
    rows = result.all()
    return [
        RevenueByWorkshop(
            workshop_id=r.workshop_id,
            workshop_title=r.workshop_title,
            total_revenue=r.total_revenue,
            booking_count=r.booking_count,
        )
        for r in rows
    ]
