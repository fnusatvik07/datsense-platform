import re
import logging

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.workshop import Workshop

logger = logging.getLogger(__name__)


def generate_slug(title: str) -> str:
    """Convert a title string into a URL-friendly slug.

    Examples:
        >>> generate_slug("Intro to Machine Learning!")
        'intro-to-machine-learning'
        >>> generate_slug("  Advanced  Python -- 2024 ")
        'advanced-python-2024'
    """
    slug = title.lower().strip()
    # Replace any non-alphanumeric character (except hyphens) with a hyphen
    slug = re.sub(r"[^a-z0-9]+", "-", slug)
    # Remove leading/trailing hyphens
    slug = slug.strip("-")
    # Collapse consecutive hyphens
    slug = re.sub(r"-{2,}", "-", slug)
    return slug


async def ensure_unique_slug(slug: str, db: AsyncSession) -> str:
    """Return a unique slug by appending a numeric suffix if needed.

    Checks the ``workshops`` table for existing slugs and appends ``-2``,
    ``-3``, etc. until a unique value is found.

    Args:
        slug: The base slug to check.
        db: An async SQLAlchemy session.

    Returns:
        A slug string guaranteed to be unique in the workshops table.
    """
    candidate = slug
    counter = 1

    while True:
        stmt = select(Workshop.id).where(Workshop.slug == candidate).limit(1)
        result = await db.execute(stmt)
        if result.scalar_one_or_none() is None:
            return candidate
        counter += 1
        candidate = f"{slug}-{counter}"
        logger.debug("Slug '%s' taken, trying '%s'", slug, candidate)
