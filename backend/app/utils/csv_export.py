import csv
import io
import logging
from datetime import datetime

from fastapi.responses import StreamingResponse

logger = logging.getLogger(__name__)

# Columns to include in the CSV export
BOOKING_CSV_COLUMNS = [
    "id",
    "attendee_name",
    "attendee_email",
    "attendee_phone",
    "attendee_linkedin",
    "attendee_role",
    "attendee_company",
    "attendee_experience_level",
    "booking_status",
    "payment_status",
    "amount_paid",
    "currency",
    "booking_source",
    "attended_flag",
    "attendance_status",
    "booked_at",
]


async def export_bookings_csv(bookings: list) -> StreamingResponse:
    """Generate a CSV file from a list of booking objects or dicts.

    Args:
        bookings: A list of Booking ORM instances or plain dicts.

    Returns:
        A ``StreamingResponse`` with ``text/csv`` content type, ready to be
        returned from a FastAPI endpoint.
    """
    output = io.StringIO()
    writer = csv.DictWriter(output, fieldnames=BOOKING_CSV_COLUMNS, extrasaction="ignore")
    writer.writeheader()

    for booking in bookings:
        # Support both ORM objects and dicts
        if hasattr(booking, "__dict__"):
            row = {col: getattr(booking, col, "") for col in BOOKING_CSV_COLUMNS}
        else:
            row = {col: booking.get(col, "") for col in BOOKING_CSV_COLUMNS}

        # Format datetime fields for readability
        for key in ("booked_at",):
            val = row.get(key)
            if isinstance(val, datetime):
                row[key] = val.strftime("%Y-%m-%d %H:%M:%S")

        # Convert amount from paise to rupees for display
        if row.get("amount_paid") and isinstance(row["amount_paid"], (int, float)):
            row["amount_paid"] = f"{row['amount_paid'] / 100:.2f}"

        writer.writerow(row)

    output.seek(0)

    timestamp = datetime.utcnow().strftime("%Y%m%d_%H%M%S")
    filename = f"bookings_export_{timestamp}.csv"

    logger.info("CSV export generated: %d rows", len(bookings))

    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )
