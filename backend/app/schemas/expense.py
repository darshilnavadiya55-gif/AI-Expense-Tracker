from datetime import datetime, date
from typing import Optional
from pydantic import BaseModel, Field, field_validator

class ExpenseFields(BaseModel):
    @field_validator("expense_date", check_fields=False)
    @classmethod
    def validate_date(cls, value):
        date.fromisoformat(value)
        return value


class ExpenseCreate(ExpenseFields):
    amount: float = Field(..., allow_inf_nan=False, gt=0, description="Expense amount must be positive")
    category: str = Field(..., min_length=1, description="Expense category")
    description: str = Field("", description="Optional description")
    payment_method: str = Field("Cash", description="Payment method used (e.g. Cash, Credit Card, Debit Card)")
    merchant: str = Field("", description="Merchant name")
    expense_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$", description="Expense date in YYYY-MM-DD format")

class ExpenseUpdate(ExpenseFields):
    @field_validator("*", mode="before")
    @classmethod
    def reject_null(cls, value):
        if value is None:
            raise ValueError("Omit unchanged fields")
        return value

    amount: Optional[float] = Field(None, allow_inf_nan=False, gt=0)
    category: Optional[str] = None
    description: Optional[str] = None
    payment_method: Optional[str] = None
    merchant: Optional[str] = None
    expense_date: Optional[str] = Field(None, pattern=r"^\d{4}-\d{2}-\d{2}$")

class ExpenseResponse(BaseModel):
    id: str
    user_id: str
    amount: float
    category: str
    description: str
    payment_method: str
    merchant: str
    expense_date: str
    created_at: datetime

    class Config:
        from_attributes = True

class ExpenseListResponse(BaseModel):
    expenses: list[ExpenseResponse]
    total: int
    page: int
    limit: int
    pages: int
