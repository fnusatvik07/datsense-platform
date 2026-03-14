from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings

app = FastAPI(
    title=settings.APP_NAME,
    openapi_url=f"{settings.API_PREFIX}/openapi.json",
    debug=settings.DEBUG,
)

# ---------------------------------------------------------------------------
# CORS
# ---------------------------------------------------------------------------
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_URL],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# API Routers
# ---------------------------------------------------------------------------
from app.api.routes import (  # noqa: E402
    analytics,
    auth,
    bookings,
    coupons,
    files,
    payments,
    payouts,
    sessions,
    testimonials,
    workshops,
)

app.include_router(auth.router, prefix=settings.API_PREFIX, tags=["auth"])
app.include_router(workshops.router, prefix=settings.API_PREFIX, tags=["workshops"])
app.include_router(workshops.public_router, prefix=settings.API_PREFIX, tags=["workshops-public"])
app.include_router(sessions.router, prefix=settings.API_PREFIX, tags=["sessions"])
app.include_router(bookings.router, prefix=settings.API_PREFIX, tags=["bookings"])
app.include_router(payments.router, prefix=settings.API_PREFIX, tags=["payments"])
app.include_router(analytics.router, prefix=settings.API_PREFIX, tags=["analytics"])
app.include_router(testimonials.router, prefix=settings.API_PREFIX, tags=["testimonials"])
app.include_router(payouts.router, prefix=settings.API_PREFIX, tags=["payouts"])
app.include_router(coupons.router, prefix=settings.API_PREFIX, tags=["coupons"])
app.include_router(files.router, prefix=settings.API_PREFIX, tags=["files"])


# ---------------------------------------------------------------------------
# Health check
# ---------------------------------------------------------------------------
@app.get("/health", tags=["health"])
async def health_check():
    return {"status": "ok", "app": settings.APP_NAME}
