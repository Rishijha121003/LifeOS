"""Authenticated endpoints for Home & Money (INR default, accounts, budgets, meals, groceries)."""
import json
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_owned_resource
from app.db.session import get_db
from app.models.home_money import (
    GroceryItem,
    MealPlan,
    MoneyAccount,
    MoneyBudget,
    MoneyTransaction,
    SavingsGoal,
)
from app.models.user import User
from app.schemas.home_money import (
    GroceryItemCreate,
    GroceryItemResponse,
    GroceryItemUpdate,
    MealPlanCreate,
    MealPlanResponse,
    MoneyAccountCreate,
    MoneyAccountResponse,
    MoneyBudgetResponse,
    MoneyBudgetUpsert,
    MoneyTransactionCreate,
    MoneyTransactionResponse,
    SavingsGoalCreate,
    SavingsGoalResponse,
    SavingsGoalUpdate,
)
from app.services.time_authority import get_authoritative_today, get_utc_now

router = APIRouter()


@router.get("/accounts", response_model=List[MoneyAccountResponse])
def list_accounts(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = (
        select(MoneyAccount)
        .where(MoneyAccount.owner_user_id == current_user.id, MoneyAccount.archived == False)
        .order_by(MoneyAccount.id.asc())
    )
    return list(db.scalars(stmt).all())


@router.post("/accounts", response_model=MoneyAccountResponse, status_code=status.HTTP_201_CREATED)
def create_account(
    payload: MoneyAccountCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    acc = MoneyAccount(
        owner_user_id=current_user.id,
        name=payload.name.strip(),
        account_type=payload.account_type,
        balance=round(payload.balance, 2),
        currency=payload.currency.strip().upper() or "INR",
    )
    db.add(acc)
    db.commit()
    db.refresh(acc)
    return acc


@router.get("/transactions", response_model=List[MoneyTransactionResponse])
def list_transactions(
    month_key: Optional[str] = Query(None, pattern=r"^\d{4}-\d{2}$"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = (
        select(MoneyTransaction)
        .where(MoneyTransaction.owner_user_id == current_user.id)
        .order_by(MoneyTransaction.tx_date.desc(), MoneyTransaction.id.desc())
        .limit(100)
    )
    txs = list(db.scalars(stmt).all())
    if month_key:
        txs = [t for t in txs if t.tx_date.strftime("%Y-%m") == month_key]
    return txs


@router.post("/transactions", response_model=MoneyTransactionResponse, status_code=status.HTTP_201_CREATED)
def create_transaction(
    payload: MoneyTransactionCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    acc = require_owned_resource(
        db, MoneyAccount, payload.account_id, current_user, detail="Account not found"
    )
    tx = MoneyTransaction(
        owner_user_id=current_user.id,
        account_id=acc.id,
        tx_type=payload.tx_type,
        amount=round(payload.amount, 2),
        category=payload.category.strip(),
        description=payload.description.strip() if payload.description else None,
        tx_date=payload.tx_date,
    )
    if payload.tx_type == "expense":
        acc.balance = round(acc.balance - payload.amount, 2)
    else:
        acc.balance = round(acc.balance + payload.amount, 2)
    acc.updated_at = get_utc_now()
    db.add(tx)
    db.commit()
    db.refresh(tx)
    return tx


@router.delete("/transactions/{tx_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_transaction(
    tx_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tx = require_owned_resource(
        db, MoneyTransaction, tx_id, current_user, detail="Transaction not found"
    )
    acc = require_owned_resource(
        db, MoneyAccount, tx.account_id, current_user, detail="Account not found"
    )
    if tx.tx_type == "expense":
        acc.balance = round(acc.balance + tx.amount, 2)
    else:
        acc.balance = round(acc.balance - tx.amount, 2)
    db.delete(tx)
    db.commit()


@router.get("/budgets", response_model=List[MoneyBudgetResponse])
def list_budgets(
    month_key: Optional[str] = Query(None, pattern=r"^\d{4}-\d{2}$"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    target_month = month_key or get_authoritative_today(current_user).strftime("%Y-%m")
    budgets = list(
        db.scalars(
            select(MoneyBudget).where(
                MoneyBudget.owner_user_id == current_user.id,
                MoneyBudget.month_key == target_month,
            )
        ).all()
    )
    txs = list(
        db.scalars(
            select(MoneyTransaction).where(
                MoneyTransaction.owner_user_id == current_user.id,
                MoneyTransaction.tx_type == "expense",
            )
        ).all()
    )
    spent_by_cat: dict[str, float] = {}
    for t in txs:
        if t.tx_date.strftime("%Y-%m") == target_month:
            key = t.category.strip().lower()
            spent_by_cat[key] = round(spent_by_cat.get(key, 0.0) + t.amount, 2)

    return [
        MoneyBudgetResponse(
            id=b.id,
            category=b.category,
            month_key=b.month_key,
            limit_amount=b.limit_amount,
            spent_amount=spent_by_cat.get(b.category.strip().lower(), 0.0),
            remaining_amount=round(
                b.limit_amount - spent_by_cat.get(b.category.strip().lower(), 0.0), 2
            ),
        )
        for b in budgets
    ]


@router.put("/budgets", response_model=MoneyBudgetResponse)
def upsert_budget(
    payload: MoneyBudgetUpsert,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    existing = db.scalars(
        select(MoneyBudget).where(
            MoneyBudget.owner_user_id == current_user.id,
            MoneyBudget.category == payload.category.strip(),
            MoneyBudget.month_key == payload.month_key,
        )
    ).first()
    if existing:
        existing.limit_amount = round(payload.limit_amount, 2)
        existing.updated_at = get_utc_now()
        db.commit()
        db.refresh(existing)
        b = existing
    else:
        b = MoneyBudget(
            owner_user_id=current_user.id,
            category=payload.category.strip(),
            month_key=payload.month_key,
            limit_amount=round(payload.limit_amount, 2),
        )
        db.add(b)
        db.commit()
        db.refresh(b)

    return MoneyBudgetResponse(
        id=b.id,
        category=b.category,
        month_key=b.month_key,
        limit_amount=b.limit_amount,
        spent_amount=0.0,
        remaining_amount=b.limit_amount,
    )


@router.get("/savings-goals", response_model=List[SavingsGoalResponse])
def list_savings_goals(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = (
        select(SavingsGoal)
        .where(SavingsGoal.owner_user_id == current_user.id)
        .order_by(SavingsGoal.id.asc())
    )
    return list(db.scalars(stmt).all())


@router.post("/savings-goals", response_model=SavingsGoalResponse, status_code=status.HTTP_201_CREATED)
def create_savings_goal(
    payload: SavingsGoalCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sg = SavingsGoal(
        owner_user_id=current_user.id,
        title=payload.title.strip(),
        target_amount=round(payload.target_amount, 2),
        current_amount=round(payload.current_amount, 2),
        target_date=payload.target_date,
    )
    db.add(sg)
    db.commit()
    db.refresh(sg)
    return sg


@router.patch("/savings-goals/{goal_id}", response_model=SavingsGoalResponse)
def update_savings_goal(
    goal_id: int,
    payload: SavingsGoalUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sg = require_owned_resource(
        db, SavingsGoal, goal_id, current_user, detail="Savings goal not found"
    )
    data = payload.model_dump(exclude_unset=True)
    for k, v in data.items():
        setattr(sg, k, v)
    if sg.current_amount >= sg.target_amount and sg.status == "active":
        sg.status = "completed"
    sg.updated_at = get_utc_now()
    db.commit()
    db.refresh(sg)
    return sg


def _serialize_meal(m: MealPlan) -> MealPlanResponse:
    return MealPlanResponse(
        id=m.id,
        meal_date=m.meal_date,
        meal_slot=m.meal_slot,
        title=m.title,
        ingredients=json.loads(m.ingredients_json or "[]"),
        notes=m.notes,
        created_at=m.created_at,
        updated_at=m.updated_at,
    )


@router.get("/meals", response_model=List[MealPlanResponse])
def list_meals(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = (
        select(MealPlan)
        .where(MealPlan.owner_user_id == current_user.id)
        .order_by(MealPlan.meal_date.asc(), MealPlan.id.asc())
    )
    return [_serialize_meal(m) for m in db.scalars(stmt).all()]


@router.post("/meals", response_model=MealPlanResponse, status_code=status.HTTP_201_CREATED)
def create_meal(
    payload: MealPlanCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ingredients = [i.strip() for i in payload.ingredients if i.strip()]
    m = MealPlan(
        owner_user_id=current_user.id,
        meal_date=payload.meal_date,
        meal_slot=payload.meal_slot,
        title=payload.title.strip(),
        ingredients_json=json.dumps(ingredients),
        notes=payload.notes,
    )
    db.add(m)
    db.commit()
    db.refresh(m)
    return _serialize_meal(m)


@router.post("/meals/{meal_id}/compile-groceries", response_model=List[GroceryItemResponse])
def compile_meal_to_groceries(
    meal_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    meal = require_owned_resource(db, MealPlan, meal_id, current_user, detail="Meal plan not found")
    ingredients = json.loads(meal.ingredients_json or "[]")
    existing_names = {
        g.name.strip().lower()
        for g in db.scalars(
            select(GroceryItem).where(
                GroceryItem.owner_user_id == current_user.id,
                GroceryItem.checked == False,
            )
        ).all()
    }
    created: List[GroceryItem] = []
    for ing in ingredients:
        cleaned = ing.strip()
        if cleaned and cleaned.lower() not in existing_names:
            item = GroceryItem(
                owner_user_id=current_user.id,
                name=cleaned,
                category="Meal Ingredients",
                source_meal_id=meal.id,
            )
            db.add(item)
            created.append(item)
            existing_names.add(cleaned.lower())
    db.commit()
    for item in created:
        db.refresh(item)
    return created


@router.delete("/meals/{meal_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_meal(
    meal_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    meal = require_owned_resource(db, MealPlan, meal_id, current_user, detail="Meal plan not found")
    db.delete(meal)
    db.commit()


@router.get("/groceries", response_model=List[GroceryItemResponse])
def list_groceries(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = (
        select(GroceryItem)
        .where(GroceryItem.owner_user_id == current_user.id)
        .order_by(GroceryItem.checked.asc(), GroceryItem.id.desc())
    )
    return list(db.scalars(stmt).all())


@router.post("/groceries", response_model=GroceryItemResponse, status_code=status.HTTP_201_CREATED)
def create_grocery_item(
    payload: GroceryItemCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = GroceryItem(
        owner_user_id=current_user.id,
        name=payload.name.strip(),
        category=payload.category.strip(),
        quantity=payload.quantity,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@router.patch("/groceries/{item_id}", response_model=GroceryItemResponse)
def update_grocery_item(
    item_id: int,
    payload: GroceryItemUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = require_owned_resource(
        db, GroceryItem, item_id, current_user, detail="Grocery item not found"
    )
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(item, k, v)
    item.updated_at = get_utc_now()
    db.commit()
    db.refresh(item)
    return item


@router.delete("/groceries/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_grocery_item(
    item_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = require_owned_resource(
        db, GroceryItem, item_id, current_user, detail="Grocery item not found"
    )
    db.delete(item)
    db.commit()
