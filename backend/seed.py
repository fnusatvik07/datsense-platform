"""Seed script to create an initial admin user."""
import asyncio
import uuid

from app.core.config import settings
from app.core.security import get_password_hash
from app.db.session import async_session_maker, engine, Base
from app.models.user import User


async def seed():
    # Create tables
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with async_session_maker() as session:
        from sqlalchemy import select

        # Check if admin exists
        result = await session.execute(
            select(User).where(User.role == "admin")
        )
        admin = result.scalar_one_or_none()

        if admin:
            print(f"Admin already exists: {admin.email}")
            return

        admin = User(
            id=uuid.uuid4(),
            name="DataSense Admin",
            email="admin@datasense.live",
            password_hash=get_password_hash("admin123"),
            role="admin",
        )
        session.add(admin)
        await session.commit()
        print(f"Admin created: {admin.email} / admin123")


if __name__ == "__main__":
    asyncio.run(seed())
