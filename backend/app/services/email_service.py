import logging
from typing import Optional

import resend

from app.core.config import settings

logger = logging.getLogger(__name__)


class EmailService:
    def __init__(self):
        resend.api_key = settings.RESEND_API_KEY

    async def send_booking_confirmation(self, booking_data: dict) -> str | None:
        """Send confirmation email after successful payment."""
        try:
            email = resend.Emails.send({
                "from": settings.EMAIL_FROM,
                "to": [booking_data["attendee_email"]],
                "subject": f"Booking Confirmed: {booking_data['workshop_title']}",
                "html": self._render_confirmation_html(booking_data),
            })
            logger.info(
                "Confirmation email sent to %s (id=%s)",
                booking_data["attendee_email"],
                email.get("id"),
            )
            return email.get("id")
        except Exception as e:
            logger.error("Email send failed: %s", e)
            return None

    async def send_reminder_24h(self, booking_data: dict) -> str | None:
        """Send 24-hour reminder."""
        try:
            email = resend.Emails.send({
                "from": settings.EMAIL_FROM,
                "to": [booking_data["attendee_email"]],
                "subject": f"Reminder: {booking_data['workshop_title']} starts in 24 hours",
                "html": self._render_reminder_html(booking_data, hours_before=24),
            })
            logger.info(
                "24h reminder sent to %s (id=%s)",
                booking_data["attendee_email"],
                email.get("id"),
            )
            return email.get("id")
        except Exception as e:
            logger.error("24h reminder email failed: %s", e)
            return None

    async def send_reminder_1h(self, booking_data: dict) -> str | None:
        """Send 1-hour reminder."""
        try:
            email = resend.Emails.send({
                "from": settings.EMAIL_FROM,
                "to": [booking_data["attendee_email"]],
                "subject": f"Starting Soon: {booking_data['workshop_title']} in 1 hour!",
                "html": self._render_reminder_html(booking_data, hours_before=1),
            })
            logger.info(
                "1h reminder sent to %s (id=%s)",
                booking_data["attendee_email"],
                email.get("id"),
            )
            return email.get("id")
        except Exception as e:
            logger.error("1h reminder email failed: %s", e)
            return None

    async def send_post_workshop_followup(self, booking_data: dict) -> str | None:
        """Send post-workshop follow-up with recording/slides/resources."""
        try:
            email = resend.Emails.send({
                "from": settings.EMAIL_FROM,
                "to": [booking_data["attendee_email"]],
                "subject": f"Thanks for attending: {booking_data['workshop_title']}",
                "html": self._render_followup_html(booking_data),
            })
            logger.info(
                "Follow-up email sent to %s (id=%s)",
                booking_data["attendee_email"],
                email.get("id"),
            )
            return email.get("id")
        except Exception as e:
            logger.error("Follow-up email failed: %s", e)
            return None

    async def send_bulk_email(
        self, recipients: list[str], subject: str, html_body: str
    ) -> list[str]:
        """Send bulk email to workshop attendees."""
        sent_ids: list[str] = []
        for recipient in recipients:
            try:
                email = resend.Emails.send({
                    "from": settings.EMAIL_FROM,
                    "to": [recipient],
                    "subject": subject,
                    "html": html_body,
                })
                email_id = email.get("id")
                if email_id:
                    sent_ids.append(email_id)
                logger.info("Bulk email sent to %s (id=%s)", recipient, email_id)
            except Exception as e:
                logger.error("Bulk email to %s failed: %s", recipient, e)
        return sent_ids

    # -------------------------------------------------------------------------
    # HTML renderers
    # -------------------------------------------------------------------------

    def _render_confirmation_html(self, data: dict) -> str:
        """Render confirmation email HTML."""
        return f"""
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="background: linear-gradient(135deg, #6366f1, #8b5cf6); padding: 30px; border-radius: 12px 12px 0 0; text-align: center;">
                <h1 style="color: white; margin: 0;">Booking Confirmed!</h1>
            </div>
            <div style="background: #f9fafb; padding: 30px; border-radius: 0 0 12px 12px;">
                <p>Hi {data.get('attendee_name', 'there')},</p>
                <p>Your booking for <strong>{data.get('workshop_title', '')}</strong> has been confirmed.</p>
                <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0;">
                    <p><strong>Date:</strong> {data.get('session_date', 'TBD')}</p>
                    <p><strong>Time:</strong> {data.get('session_time', 'TBD')} ({data.get('timezone', 'IST')})</p>
                    <p><strong>Amount Paid:</strong> INR {data.get('amount_paid', 0) / 100:.0f}</p>
                </div>
                <p>You'll receive a reminder email 24 hours and 1 hour before the session with the joining link.</p>
                <p style="color: #6b7280; font-size: 14px;">— Team DataSense</p>
            </div>
        </div>
        """

    def _render_reminder_html(self, data: dict, hours_before: int) -> str:
        """Render reminder email HTML."""
        time_text = "24 hours" if hours_before == 24 else "1 hour"
        meeting_link_html = ""
        if data.get("meeting_link"):
            meeting_link_html = (
                f"<p><strong>Join Link:</strong> "
                f"<a href='{data['meeting_link']}'>{data['meeting_link']}</a></p>"
            )
        prerequisites_html = ""
        if data.get("prerequisites"):
            prerequisites_html = (
                f"<h3>Prerequisites / Setup:</h3><p>{data['prerequisites']}</p>"
            )
        return f"""
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="background: linear-gradient(135deg, #f59e0b, #f97316); padding: 30px; border-radius: 12px 12px 0 0; text-align: center;">
                <h1 style="color: white; margin: 0;">Reminder: Starting in {time_text}!</h1>
            </div>
            <div style="background: #f9fafb; padding: 30px; border-radius: 0 0 12px 12px;">
                <p>Hi {data.get('attendee_name', 'there')},</p>
                <p><strong>{data.get('workshop_title', '')}</strong> starts in {time_text}.</p>
                <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0;">
                    <p><strong>Date:</strong> {data.get('session_date', '')}</p>
                    <p><strong>Time:</strong> {data.get('session_time', '')} ({data.get('timezone', 'IST')})</p>
                    {meeting_link_html}
                </div>
                {prerequisites_html}
                <p style="color: #6b7280; font-size: 14px;">— Team DataSense</p>
            </div>
        </div>
        """

    def _render_followup_html(self, data: dict) -> str:
        """Render post-workshop follow-up email HTML."""
        recording_html = ""
        if data.get("recording_link"):
            recording_html = (
                f"<p><strong>Recording:</strong> "
                f"<a href='{data['recording_link']}'>Watch Recording</a></p>"
            )
        resources_html = ""
        if data.get("resources_link"):
            resources_html = (
                f"<p><strong>Resources:</strong> "
                f"<a href='{data['resources_link']}'>Download</a></p>"
            )
        return f"""
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="background: linear-gradient(135deg, #10b981, #059669); padding: 30px; border-radius: 12px 12px 0 0; text-align: center;">
                <h1 style="color: white; margin: 0;">Thanks for attending!</h1>
            </div>
            <div style="background: #f9fafb; padding: 30px; border-radius: 0 0 12px 12px;">
                <p>Hi {data.get('attendee_name', 'there')},</p>
                <p>Thank you for attending <strong>{data.get('workshop_title', '')}</strong>!</p>
                <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0;">
                    {recording_html}
                    {resources_html}
                </div>
                <p>We'd love your feedback! <a href="{data.get('testimonial_link', '#')}">Leave a testimonial</a></p>
                <p style="color: #6b7280; font-size: 14px;">— Team DataSense</p>
            </div>
        </div>
        """


email_service = EmailService()
