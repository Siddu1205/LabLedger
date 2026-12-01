from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import require_roles
from app.models.enums import UserRole
from app.models.models import User
from app.schemas.auth import UserOut, UserRoleUpdate, UserStatusUpdate, UserSummary


router = APIRouter(prefix="/api/users", tags=["Users"])


@router.get("", response_model=list[UserOut])
def list_users(
    role: UserRole | None = None,
    search: str | None = Query(default=None, max_length=100),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN)),
):
    """List all users (Admin only)."""
    stmt = select(User).order_by(User.created_at.desc())
    if role:
        stmt = stmt.where(User.role == role.value)
    if search:
        term = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                User.full_name.ilike(term),
                User.email.ilike(term),
                User.department.ilike(term),
                User.roll_or_employee_id.ilike(term),
            )
        )
    return list(db.scalars(stmt).all())


@router.get("/staff", response_model=list[UserSummary])
def list_staff_members(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.STAFF, UserRole.ADMIN)),
):
    """List active lab staff and admin accounts for maintenance report assignment."""
    stmt = (
        select(User)
        .where(User.is_active.is_(True), User.role.in_([UserRole.STAFF.value, UserRole.ADMIN.value]))
        .order_by(User.full_name.asc())
    )
    return list(db.scalars(stmt).all())


@router.patch("/{user_id}/role", response_model=UserOut)
def update_user_role(
    user_id: int,
    payload: UserRoleUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.ADMIN)),
):
    """Assign a new role to a user (Admin only)."""
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    if user.id == current_user.id and payload.role != UserRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Administrators cannot demote their own account.",
        )

    user.role = payload.role.value
    db.commit()
    db.refresh(user)
    return user


@router.patch("/{user_id}/status", response_model=UserOut)
def update_user_status(
    user_id: int,
    payload: UserStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.ADMIN)),
):
    """Activate or deactivate a user account (Admin only)."""
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    if user.id == current_user.id and not payload.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Administrators cannot deactivate their own account.",
        )

    user.is_active = payload.is_active
    db.commit()
    db.refresh(user)
    return user
