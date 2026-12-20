from asyncio import to_thread
from pymongo.errors import DuplicateKeyError
from fastapi import APIRouter, Depends, HTTPException, status
from app.database.connection import db
from app.schemas.user import UserResponse, UserUpdate
from app.auth.security import get_current_user, get_password_hash, verify_password
from app.utils.helpers import serialize_doc
from bson import ObjectId

router = APIRouter(prefix="/users", tags=["Users"])

@router.get("/me", response_model=UserResponse)
async def get_me(current_user: dict = Depends(get_current_user)):
    """
    Fetches the profile details of the currently authenticated user.
    """
    return current_user

@router.put("/me", response_model=UserResponse)
async def update_me(user_update: UserUpdate, current_user: dict = Depends(get_current_user)):
    """
    Updates the profile settings of the currently authenticated user.
    """
    if db.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection is offline."
        )
        
    update_data = user_update.model_dump(exclude_unset=True, include={"budget", "currency", "avatar", "darkMode"})
    
    sensitive = user_update.password is not None or (
        user_update.email is not None and user_update.email != current_user["email"]
    )
    if sensitive and not await to_thread(verify_password, user_update.current_password or "",
                                         current_user["hashed_password"]):
        raise HTTPException(403, "Confirm your current password to change credentials.")

    if user_update.name is not None:
        update_data["name"] = user_update.name
        
    if user_update.email is not None:
        # Check if email is already taken
        if user_update.email != current_user["email"]:
            existing_user = await db.db.users.find_one({"email": user_update.email})
            if existing_user:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="This email address is already in use by another account."
                )
            update_data["email"] = user_update.email
            
    if user_update.password is not None:
        update_data["hashed_password"] = await to_thread(get_password_hash, user_update.password)
        
    if not update_data:
        return current_user
        
    selector = {"_id": ObjectId(current_user["id"])}
    changes = {"$set": update_data}
    if sensitive:
        selector["hashed_password"] = current_user["hashed_password"]
        selector["email"] = current_user["email"]
        changes["$inc"] = {"session_version": 1}
    try:
        result = await db.db.users.update_one(selector, changes)
    except DuplicateKeyError:
        raise HTTPException(409, "Email already registered")
    if not result.matched_count:
        raise HTTPException(409, "Account changed. Sign in again.")
    return serialize_doc(await db.db.users.find_one({"_id": selector["_id"]}))
