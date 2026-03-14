import hmac
import hashlib
import logging

import razorpay

from app.core.config import settings

logger = logging.getLogger(__name__)


class PaymentService:
    def __init__(self):
        self._client = razorpay.Client(
            auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET)
        )

    async def create_razorpay_order(
        self, amount_paise: int, currency: str, booking_id: str
    ) -> dict:
        """Create a Razorpay order for the given booking.

        Args:
            amount_paise: Amount in paise (e.g. 49900 for INR 499).
            currency: Currency code (e.g. "INR").
            booking_id: Internal booking UUID as a string, stored in notes.

        Returns:
            Razorpay order dict containing ``id``, ``amount``, ``status``, etc.
        """
        try:
            order = self._client.order.create({
                "amount": amount_paise,
                "currency": currency,
                "receipt": f"booking_{booking_id}",
                "notes": {"booking_id": booking_id},
            })
            logger.info(
                "Razorpay order created: %s for booking %s",
                order.get("id"),
                booking_id,
            )
            return order
        except Exception as e:
            logger.error("Failed to create Razorpay order for booking %s: %s", booking_id, e)
            raise

    async def verify_razorpay_signature(
        self, order_id: str, payment_id: str, signature: str
    ) -> bool:
        """Verify Razorpay payment signature using HMAC-SHA256.

        Args:
            order_id: Razorpay order ID.
            payment_id: Razorpay payment ID.
            signature: Razorpay signature sent by the client.

        Returns:
            True if signature is valid, False otherwise.
        """
        try:
            message = f"{order_id}|{payment_id}"
            expected = hmac.new(
                settings.RAZORPAY_KEY_SECRET.encode(),
                message.encode(),
                hashlib.sha256,
            ).hexdigest()
            is_valid = hmac.compare_digest(expected, signature)
            if not is_valid:
                logger.warning(
                    "Signature mismatch for order %s / payment %s",
                    order_id,
                    payment_id,
                )
            return is_valid
        except Exception as e:
            logger.error("Signature verification error: %s", e)
            return False

    async def initiate_refund(
        self, payment_id: str, amount_paise: int | None = None
    ) -> dict:
        """Initiate a full or partial refund for a Razorpay payment.

        Args:
            payment_id: Razorpay payment ID (e.g. ``pay_xxx``).
            amount_paise: Amount in paise for partial refund; None for full refund.

        Returns:
            Razorpay refund dict.
        """
        try:
            refund_data: dict = {}
            if amount_paise is not None:
                refund_data["amount"] = amount_paise

            refund = self._client.payment.refund(payment_id, refund_data)
            logger.info(
                "Refund initiated for payment %s: refund_id=%s",
                payment_id,
                refund.get("id"),
            )
            return refund
        except Exception as e:
            logger.error("Refund failed for payment %s: %s", payment_id, e)
            raise


payment_service = PaymentService()
