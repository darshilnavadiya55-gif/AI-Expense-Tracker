from datetime import datetime
from typing import Optional, Literal
from pydantic import BaseModel, EmailStr, Field

class UserRegister(BaseModel):
    name: str = Field(..., min_length=2, max_length=50)
    email: EmailStr
    password: str = Field(..., min_length=15, max_length=72)

class Preferences(BaseModel):
    budget: float = Field(2500, gt=0, allow_inf_nan=False)
    currency: Literal["USD", "EUR", "GBP", "INR", "JPY"] = "USD"
    darkMode: bool = True
    avatar: str = Field("", max_length=250, pattern=r"^(https://images\.unsplash\.com/photo-[a-zA-Z0-9?&=.-]+)?$")


class UserResponse(Preferences):
    id: str
    name: str
    email: EmailStr
    created_at: datetime

    class Config:
        from_attributes = True

class UserUpdate(Preferences):
    current_password: Optional[str] = Field(None, max_length=72)
    name: Optional[str] = Field(None, min_length=2, max_length=50)
    email: Optional[EmailStr] = None
    password: Optional[str] = Field(None, min_length=15, max_length=72)
