from uuid import UUID

from pydantic import BaseModel, ConfigDict


class AnalyticsOverview(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    lifetime_earning: int
    lifetime_bookings: int
    best_month: str | None = None
    top_service_type: str | None = None
    weekly_revenue_growth: float
    monthly_revenue_growth: float
    weekly_bookings_growth: float
    monthly_bookings_growth: float
    conversion_rate: float
    repeat_customer_pct: float


class RevenueByWorkshop(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    workshop_id: UUID
    workshop_title: str
    total_revenue: int
    booking_count: int


class BookingTrend(BaseModel):
    date: str
    count: int
    revenue: int
