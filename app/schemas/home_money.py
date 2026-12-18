"""Pydantic schemas for Home & Money (INR default)."""
from datetime import date, datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator


class MoneyAccountCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    account_type: str = Field(default="bank")
    balance: float = Field(default=0.0)
    currency: str = Field(default="INR", max_length=8)

    @field_validator("account_type")
    @classmethod
    def validate_type(cls, v: str) -> str:
        cleaned = v.strip().lower()
        if cleaned not in {"cash", "bank", "upi"}:
            raise ValueError("account_type must be cash, bank, or upi")
        return cleaned


class MoneyAccountResponse(BaseModel):
    id: int
    name: str
    account_type: str
    balance: float
    currency: str
    archived: bool
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)


class MoneyTransactionCreate(BaseModel):
    account_id: int
    tx_type: str
    amount: float = Field(..., gt=0)
    category: str = Field(default="General", min_length=1, max_length=60)
    description: Optional[str] = Field(None, max_length=255)
    tx_date: date

    @field_validator("tx_type")
    @classmethod
    def validate_tx_type(cls, v: str) -> str:
        cleaned = v.strip().lower()
        if cleaned not in {"expense", "income"}:
            raise ValueError("tx_type must be expense or income")
        return cleaned


class MoneyTransactionResponse(BaseModel):
    id: int
    account_id: int
    tx_type: str
    amount: float
    category: str
    description: Optional[str] = None
    tx_date: date
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class MoneyBudgetUpsert(BaseModel):
    category: str = Field(..., min_length=1, max_length=60)
    month_key: str = Field(..., pattern=r"^\d{4}-\d{2}$")
    limit_amount: float = Field(..., gt=0)


class MoneyBudgetResponse(BaseModel):
    id: int
    category: str
    month_key: str
    limit_amount: float
    spent_amount: float = 0.0
    remaining_amount: float = 0.0


class SavingsGoalCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=160)
    target_amount: float = Field(..., gt=0)
    current_amount: float = Field(default=0.0, ge=0)
    target_date: Optional[date] = None


class SavingsGoalUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=160)
    target_amount: Optional[float] = Field(None, gt=0)
    current_amount: Optional[float] = Field(None, ge=0)
    target_date: Optional[date] = None
    status: Optional[str] = None


class SavingsGoalResponse(BaseModel):
    id: int
    title: str
    target_amount: float
    current_amount: float
    target_date: Optional[date] = None
    status: str
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)


class MealPlanCreate(BaseModel):
    meal_date: date
    meal_slot: str = Field(default="lunch")
    title: str = Field(..., min_length=1, max_length=160)
    ingredients: List[str] = Field(default_factory=list)
    notes: Optional[str] = None

    @field_validator("meal_slot")
    @classmethod
    def validate_slot(cls, v: str) -> str:
        cleaned = v.strip().lower()
        if cleaned not in {"breakfast", "lunch", "dinner", "snack"}:
            raise ValueError("meal_slot must be breakfast, lunch, dinner, or snack")
        return cleaned


class MealPlanResponse(BaseModel):
    id: int
    meal_date: date
    meal_slot: str
    title: str
    ingredients: List[str] = Field(default_factory=list)
    notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class GroceryItemCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=160)
    category: str = Field(default="Pantry", max_length=60)
    quantity: Optional[str] = Field(None, max_length=40)


class GroceryItemUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=160)
    category: Optional[str] = Field(None, max_length=60)
    quantity: Optional[str] = Field(None, max_length=40)
    checked: Optional[bool] = None


class GroceryItemResponse(BaseModel):
    id: int
    name: str
    category: str
    quantity: Optional[str] = None
    checked: bool
    source_meal_id: Optional[int] = None
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)
