from typing import List, Optional
from sqlalchemy.orm import Session, selectinload
from sqlalchemy import select

from app.models.goal import Goal, GoalMilestone
from app.models.task import Task
from app.schemas.goal import GoalCreate, GoalUpdate, GoalMilestoneCreate, GoalMilestoneUpdate


def calculate_goal_progress(goal: Goal) -> float:
    total_items = len(goal.milestones) + len(goal.tasks)
    if total_items == 0:
        return 0.0
    completed_items = sum(1 for m in goal.milestones if m.completed) + sum(1 for t in goal.tasks if t.completed)
    return round((completed_items / float(total_items)) * 100.0, 2)


def create_goal(db: Session, payload: GoalCreate, owner_user_id: int) -> Goal:
    goal = Goal(
        owner_user_id=owner_user_id,
        title=payload.title,
        description=payload.description,
        category=payload.category,
        target_date=payload.target_date,
        status=payload.status,
    )
    db.add(goal)
    if payload.milestones:
        db.flush()
        for m in payload.milestones:
            ms = GoalMilestone(
                goal_id=goal.id,
                title=m.title,
                due_date=m.due_date,
                order_index=m.order_index
            )
            db.add(ms)
    db.commit()
    return get_goal(db, goal.id, owner_user_id)  # type: ignore[return-value]


def get_goal(db: Session, goal_id: int, owner_user_id: int) -> Optional[Goal]:
    stmt = (
        select(Goal)
        .options(selectinload(Goal.milestones), selectinload(Goal.tasks))
        .where(Goal.id == goal_id, Goal.owner_user_id == owner_user_id)
    )
    return db.scalars(stmt).first()


def get_milestone(db: Session, milestone_id: int, owner_user_id: int) -> Optional[GoalMilestone]:
    stmt = (
        select(GoalMilestone)
        .join(Goal, GoalMilestone.goal_id == Goal.id)
        .where(GoalMilestone.id == milestone_id, Goal.owner_user_id == owner_user_id)
    )
    return db.scalars(stmt).first()


def list_goals(
    db: Session,
    owner_user_id: int,
    category: Optional[str] = None,
    status: Optional[str] = None,
) -> List[Goal]:
    stmt = (
        select(Goal)
        .options(selectinload(Goal.milestones), selectinload(Goal.tasks))
        .where(Goal.owner_user_id == owner_user_id)
    )
    if category:
        stmt = stmt.where(Goal.category == category)
    if status:
        stmt = stmt.where(Goal.status == status)
    stmt = stmt.order_by(Goal.id)
    return list(db.scalars(stmt).all())


def update_goal(db: Session, goal: Goal, payload: GoalUpdate) -> Goal:
    update_data = payload.model_dump(exclude_unset=True)
    for field, val in update_data.items():
        setattr(goal, field, val)
    db.commit()
    db.refresh(goal)
    return goal


def delete_goal(db: Session, goal: Goal) -> None:
    db.delete(goal)
    db.commit()


def add_milestone(db: Session, goal_id: int, payload: GoalMilestoneCreate) -> GoalMilestone:
    ms = GoalMilestone(
        goal_id=goal_id,
        title=payload.title,
        due_date=payload.due_date,
        order_index=payload.order_index
    )
    db.add(ms)
    db.commit()
    db.refresh(ms)
    return ms


def update_milestone(db: Session, milestone: GoalMilestone, payload: GoalMilestoneUpdate) -> GoalMilestone:
    update_data = payload.model_dump(exclude_unset=True)
    for field, val in update_data.items():
        setattr(milestone, field, val)
    db.commit()
    db.refresh(milestone)
    return milestone


def delete_milestone(db: Session, milestone: GoalMilestone) -> None:
    db.delete(milestone)
    db.commit()


def link_task_to_goal(db: Session, task: Task, goal_id: int) -> Task:
    task.goal_id = goal_id
    db.commit()
    db.refresh(task)
    return task


def unlink_task_from_goal(db: Session, task: Task) -> Task:
    task.goal_id = None
    db.commit()
    db.refresh(task)
    return task
