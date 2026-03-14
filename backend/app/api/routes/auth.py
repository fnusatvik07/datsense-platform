from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_db, get_current_admin
from app.core.security import verify_password, create_access_token
from app.models import User
from app.schemas import LoginRequest, TokenResponse, AdminUserResponse, MessageResponse

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post("/login", response_model=TokenResponse)
async def login(payload: LoginRequest, db: AsyncSession = Depends(get_db)):
    """Authenticate admin user and return JWT access token."""
    result = await db.execute(
        select(User).where(User.email == payload.email)
    )
    user = result.scalar_one_or_none()

    if not user or not user.password_hash:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    if not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    access_token = create_access_token(data={"sub": str(user.id)})
    return TokenResponse(access_token=access_token)


@router.post("/logout", response_model=MessageResponse)
async def logout():
    """Logout placeholder -- client should discard the token."""
    return MessageResponse(message="Logged out successfully")


@router.get("/me", response_model=AdminUserResponse)
async def get_me(current_admin: User = Depends(get_current_admin)):
    """Return the currently authenticated admin user."""
    return current_admin
