import asyncio
import logging
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.db.session import async_session_maker
from app.models.booking import Booking
from app.models.email_log import EmailLog
from app.models.session import WorkshopSession
from app.services.email_service import email_service

logger = logging.getLogger(__name__)

# How often the scheduler loop runs (in seconds)
CHECK_INTERVAL_SECONDS = 300  # 5 minutes


async def _build_booking_data(booking: Booking, session: WorkshopSession) -> dict:
    """Build the data dict expected by EmailService from a Booking + Session."""
    workshop = session.workshop
    return {
        "attendee_name": booking.attendee_name,
        "attendee_email": booking.attendee_email,
        "workshop_title": workshop.title if workshop else "",
        "session_date": session.start_at.strftime("%B %d, %Y"),
        "session_time": session.start_at.strftime("%I:%M %p"),
        "timezone": session.timezone or "IST",
        "meeting_link": session.meeting_link,
        "prerequisites": workshop.prerequisites if workshop else "",
        "amount_paid": booking.amount_paid,
        "recording_link": None,
        "resources_link": None,
        "testimonial_link": None,
    }


async def _log_email(
    booking_id, user_id, email_type: str, recipient: str, provider_id: str | None
):
    """Insert a row into the email_logs table."""
    async with async_session_maker() as db:
        log = EmailLog(
            booking_id=booking_id,
            user_id=user_id,
            email_type=email_type,
            recipient_email=recipient,
            provider="resend",
            provider_message_id=provider_id,
            status="sent" if provider_id else "failed",
            sent_at=datetime.now(timezone.utc) if provider_id else None,
        )
        db.add(log)
        await db.commit()


async def check_and_send_reminders():
    """Query sessions starting in ~24h or ~1h and send reminder emails.

    Skips bookings that already have a reminder email log for the relevant
    window so emails are not sent more than once.
    """
    now = datetime.now(timezone.utc)

    windows = [
        ("reminder_24h", now + timedelta(hours=23, minutes=30), now + timedelta(hours=24, minutes=30)),
        ("reminder_1h", now + timedelta(minutes=30), now + timedelta(hours=1, minutes=30)),
    ]

    async with async_session_maker() as db:
        for email_type, window_start, window_end in windows:
            stmt = (
                select(WorkshopSession)
                .options(
                    selectinload(WorkshopSession.bookings).selectinload(Booking.email_logs),
                    selectinload(WorkshopSession.workshop),
                )
                .where(
                    WorkshopSession.start_at >= window_start,
                    WorkshopSession.start_at <= window_end,
                    WorkshopSession.reminder_enabled.is_(True),
                    WorkshopSession.session_status == "scheduled",
                )
            )
            result = await db.execute(stmt)
            sessions = result.scalars().all()

            for session in sessions:
                for booking in session.bookings:
                    if booking.booking_status != "confirmed":
                        continue

                    # Check if reminder already sent
                    already_sent = any(
                        log.email_type == email_type for log in booking.email_logs
                    )
                    if already_sent:
                        continue

                    data = await _build_booking_data(booking, session)

                    if email_type == "reminder_24h":
                        provider_id = await email_service.send_reminder_24h(data)
                    else:
                        provider_id = await email_service.send_reminder_1h(data)

                    await _log_email(
                        booking_id=booking.id,
                        user_id=booking.user_id,
                        email_type=email_type,
                        recipient=booking.attendee_email,
                        provider_id=provider_id,
                    )

                    logger.info(
                        "%s sent to %s for session %s",
                        email_type,
                        booking.attendee_email,
                        session.id,
                    )


async def schedule_post_workshop_followup():
    """Find sessions that ended recently and send follow-up emails.

    Looks for sessions whose end_at is between 30 minutes and 90 minutes ago
    so the job has a window to pick them up on its periodic runs.
    """
    now = datetime.now(timezone.utc)
    window_start = now - timedelta(minutes=90)
    window_end = now - timedelta(minutes=30)

    async with async_session_maker() as db:
        stmt = (
            select(WorkshopSession)
            .options(
                selectinload(WorkshopSession.bookings).selectinload(Booking.email_logs),
                selectinload(WorkshopSession.workshop),
            )
            .where(
                WorkshopSession.end_at >= window_start,
                WorkshopSession.end_at <= window_end,
                WorkshopSession.session_status.in_(["completed", "scheduled"]),
            )
        )
        result = await db.execute(stmt)
        sessions = result.scalars().all()

        for session in sessions:
            for booking in session.bookings:
                if booking.booking_status != "confirmed":
                    continue

                already_sent = any(
                    log.email_type == "post_workshop_followup"
                    for log in booking.email_logs
                )
                if already_sent:
                    continue

                data = await _build_booking_data(booking, session)

                provider_id = await email_service.send_post_workshop_followup(data)

                await _log_email(
                    booking_id=booking.id,
                    user_id=booking.user_id,
                    email_type="post_workshop_followup",
                    recipient=booking.attendee_email,
                    provider_id=provider_id,
                )

                logger.info(
                    "Post-workshop follow-up sent to %s for session %s",
                    booking.attendee_email,
                    session.id,
                )


async def _scheduler_loop():
    """Infinite loop that runs reminder and follow-up checks periodically."""
    logger.info("Reminder worker scheduler started (interval=%ds)", CHECK_INTERVAL_SECONDS)
    while True:
        try:
            await check_and_send_reminders()
        except Exception as e:
            logger.error("Error in check_and_send_reminders: %s", e)

        try:
            await schedule_post_workshop_followup()
        except Exception as e:
            logger.error("Error in schedule_post_workshop_followup: %s", e)

        await asyncio.sleep(CHECK_INTERVAL_SECONDS)


def start_scheduler():
    """Start the background scheduler loop.

    Call this from the FastAPI app startup event, e.g.::

        @app.on_event("startup")
        async def on_startup():
            from app.workers.reminder_worker import start_scheduler
            start_scheduler()
    """
    loop = asyncio.get_event_loop()
    loop.create_task(_scheduler_loop())
    logger.info("Reminder worker background task created")
