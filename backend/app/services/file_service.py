import logging

import cloudinary
import cloudinary.uploader
from fastapi import UploadFile

from app.core.config import settings

logger = logging.getLogger(__name__)

cloudinary.config(
    cloud_name=settings.CLOUDINARY_CLOUD_NAME,
    api_key=settings.CLOUDINARY_API_KEY,
    api_secret=settings.CLOUDINARY_API_SECRET,
    secure=True,
)


class FileService:
    async def upload_image(
        self, file: UploadFile, folder: str = "posters"
    ) -> str:
        """Upload an image to Cloudinary and return its secure URL.

        Args:
            file: FastAPI ``UploadFile`` instance.
            folder: Cloudinary folder name (default ``"posters"``).

        Returns:
            The ``secure_url`` of the uploaded image.
        """
        try:
            contents = await file.read()
            result = cloudinary.uploader.upload(
                contents,
                folder=f"datasense/{folder}",
                resource_type="image",
                allowed_formats=["jpg", "jpeg", "png", "webp", "gif"],
            )
            url = result.get("secure_url", "")
            logger.info(
                "Image uploaded to Cloudinary: public_id=%s url=%s",
                result.get("public_id"),
                url,
            )
            return url
        except Exception as e:
            logger.error("Cloudinary upload failed: %s", e)
            raise

    async def delete_image(self, public_id: str) -> bool:
        """Delete an image from Cloudinary by its public ID.

        Args:
            public_id: The Cloudinary public ID of the image.

        Returns:
            True if deleted successfully, False otherwise.
        """
        try:
            result = cloudinary.uploader.destroy(public_id)
            success = result.get("result") == "ok"
            if success:
                logger.info("Image deleted from Cloudinary: %s", public_id)
            else:
                logger.warning(
                    "Cloudinary delete returned unexpected result for %s: %s",
                    public_id,
                    result,
                )
            return success
        except Exception as e:
            logger.error("Cloudinary delete failed for %s: %s", public_id, e)
            return False


file_service = FileService()
