import os
from contextlib import asynccontextmanager
from fastapi import FastAPI, Depends, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.sessions import SessionMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import select, func
from .database import Base, engine, get_db, SessionLocal
from . import models, schemas
from .security import hash_password, verify_password, require_admin

APP_ENV = os.getenv("APP_ENV", "development")
FRONTEND_ORIGIN = os.getenv("FRONTEND_ORIGIN", "http://localhost:5173")
SESSION_SECRET = os.getenv("SESSION_SECRET", "dev-only-change-me")

@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    username = os.getenv("BOOTSTRAP_ADMIN_USER")
    password = os.getenv("BOOTSTRAP_ADMIN_PASSWORD")
    if username and password:
        with SessionLocal() as db:
            existing = db.scalar(select(models.Admin).where(models.Admin.username == username))
            if not existing and db.scalar(select(func.count()).select_from(models.Admin)) == 0:
                db.add(models.Admin(username=username, password_hash=hash_password(password)))
                db.commit()
    yield

app = FastAPI(title="Canteenly API", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    SessionMiddleware,
    secret_key=SESSION_SECRET,
    same_site="none" if os.getenv("COOKIE_SECURE", "false").lower() == "true" else "lax",
    https_only=os.getenv("COOKIE_SECURE", "false").lower() == "true",
    session_cookie="canteenly_session",
    max_age=60 * 60 * 8,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_ORIGIN],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Content-Type"],
)

@app.get("/api/health")
def health():
    return {"status": "ok", "service": "canteenly-api"}

@app.get("/api/menu", response_model=list[schemas.DishOut])
def menu(category: str | None = None, q: str | None = None, db: Session = Depends(get_db)):
    stmt = select(models.Dish).where(models.Dish.is_available.is_(True)).order_by(models.Dish.category, models.Dish.name)
    if category and category != "All":
        stmt = stmt.where(models.Dish.category == category)
    if q:
        stmt = stmt.where(models.Dish.name.ilike(f"%{q}%"))
    return db.scalars(stmt).all()

@app.get("/api/announcements")
def announcements(db: Session = Depends(get_db)):
    return db.scalars(select(models.Announcement).where(models.Announcement.is_active.is_(True)).order_by(models.Announcement.created_at.desc())).all()

@app.post("/api/ratings", status_code=201)
def rate_dish(payload: schemas.RatingIn, db: Session = Depends(get_db)):
    if not db.get(models.Dish, payload.dish_id):
        raise HTTPException(404, "Dish not found")
    rating = models.Rating(dish_id=payload.dish_id, stars=payload.stars)
    db.add(rating)
    db.commit()
    return {"message": "Thanks for rating this dish"}

@app.post("/api/feedback", status_code=201)
def submit_feedback(payload: schemas.FeedbackIn, db: Session = Depends(get_db)):
    db.add(models.Feedback(message=payload.message.strip(), category=payload.category))
    db.commit()
    return {"message": "Feedback submitted. Thank you!"}

@app.post("/api/admin/login")
def admin_login(payload: dict, request: Request, db: Session = Depends(get_db)):
    username = str(payload.get("username", ""))
    password = str(payload.get("password", ""))
    admin = db.scalar(select(models.Admin).where(models.Admin.username == username))
    if not admin or not verify_password(password, admin.password_hash):
        raise HTTPException(401, "Invalid username or password")
    request.session.clear()
    request.session["admin_id"] = admin.id
    return {"username": admin.username}

@app.post("/api/admin/logout")
def admin_logout(request: Request):
    request.session.clear()
    return {"message": "Logged out"}

@app.get("/api/admin/me")
def admin_me(request: Request, db: Session = Depends(get_db)):
    admin = require_admin(request, db)
    return {"username": admin.username}

@app.get("/api/admin/overview")
def admin_overview(request: Request, db: Session = Depends(get_db)):
    require_admin(request, db)
    dishes = db.scalar(select(func.count()).select_from(models.Dish)) or 0
    ratings = db.scalar(select(func.count()).select_from(models.Rating)) or 0
    feedback = db.scalar(select(func.count()).select_from(models.Feedback).where(models.Feedback.is_read.is_(False))) or 0
    prepared = db.scalar(select(func.coalesce(func.sum(models.WasteLog.prepared_portions), 0))) or 0
    wasted = db.scalar(select(func.coalesce(func.sum(models.WasteLog.wasted_portions), 0))) or 0
    waste_pct = round((wasted / prepared * 100), 1) if prepared else 0
    return {"dishes": dishes, "ratings": ratings, "unread_feedback": feedback,
            "prepared_portions": prepared, "wasted_portions": wasted, "waste_percent": waste_pct}

@app.get("/api/admin/dishes", response_model=list[schemas.DishOut])
def admin_dishes(request: Request, db: Session = Depends(get_db)):
    require_admin(request, db)
    return db.scalars(select(models.Dish).order_by(models.Dish.category, models.Dish.name)).all()

@app.post("/api/admin/dishes", response_model=schemas.DishOut, status_code=201)
def create_dish(payload: schemas.DishIn, request: Request, db: Session = Depends(get_db)):
    require_admin(request, db)
    dish = models.Dish(**payload.model_dump())
    db.add(dish); db.commit(); db.refresh(dish)
    return dish

@app.put("/api/admin/dishes/{dish_id}", response_model=schemas.DishOut)
def update_dish(dish_id: int, payload: schemas.DishIn, request: Request, db: Session = Depends(get_db)):
    require_admin(request, db)
    dish = db.get(models.Dish, dish_id)
    if not dish: raise HTTPException(404, "Dish not found")
    for key, value in payload.model_dump().items(): setattr(dish, key, value)
    db.commit(); db.refresh(dish)
    return dish

@app.delete("/api/admin/dishes/{dish_id}")
def delete_dish(dish_id: int, request: Request, db: Session = Depends(get_db)):
    require_admin(request, db)
    dish = db.get(models.Dish, dish_id)
    if not dish: raise HTTPException(404, "Dish not found")
    db.delete(dish); db.commit()
    return {"message": "Dish deleted"}

@app.get("/api/admin/feedback")
def admin_feedback(request: Request, db: Session = Depends(get_db)):
    require_admin(request, db)
    return db.scalars(select(models.Feedback).order_by(models.Feedback.created_at.desc())).all()

@app.patch("/api/admin/feedback/{feedback_id}/read")
def mark_feedback_read(feedback_id: int, request: Request, db: Session = Depends(get_db)):
    require_admin(request, db)
    item = db.get(models.Feedback, feedback_id)
    if not item: raise HTTPException(404, "Feedback not found")
    item.is_read = True; db.commit()
    return {"message": "Marked as read"}

@app.post("/api/admin/announcements", status_code=201)
def create_announcement(payload: schemas.AnnouncementIn, request: Request, db: Session = Depends(get_db)):
    require_admin(request, db)
    item = models.Announcement(**payload.model_dump())
    db.add(item); db.commit(); db.refresh(item)
    return item

@app.delete("/api/admin/announcements/{announcement_id}")
def delete_announcement(announcement_id: int, request: Request, db: Session = Depends(get_db)):
    require_admin(request, db)
    item = db.get(models.Announcement, announcement_id)
    if not item: raise HTTPException(404, "Announcement not found")
    db.delete(item); db.commit()
    return {"message": "Announcement deleted"}

@app.post("/api/admin/waste", status_code=201)
def create_waste(payload: schemas.WasteIn, request: Request, db: Session = Depends(get_db)):
    require_admin(request, db)
    if payload.wasted_portions > payload.prepared_portions:
        raise HTTPException(400, "Wasted portions cannot exceed prepared portions")
    item = models.WasteLog(**payload.model_dump())
    db.add(item); db.commit()
    return {"message": "Waste record saved"}

@app.get("/api/admin/waste")
def get_waste(request: Request, db: Session = Depends(get_db)):
    require_admin(request, db)
    return db.scalars(select(models.WasteLog).order_by(models.WasteLog.created_at.desc())).all()


@app.post("/api/admin/food-waste", status_code=201)
def create_food_waste(
    payload: schemas.FoodWasteIn,
    request: Request,
    db: Session = Depends(get_db),
):
    require_admin(request, db)
    item = models.FoodWasteRecord(**payload.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@app.get("/api/admin/food-waste")
def get_food_waste(request: Request, db: Session = Depends(get_db)):
    require_admin(request, db)
    records = db.scalars(
        select(models.FoodWasteRecord).order_by(
            models.FoodWasteRecord.record_date.desc(),
            models.FoodWasteRecord.created_at.desc(),
        )
    ).all()
    return records


@app.delete("/api/admin/food-waste/{record_id}")
def delete_food_waste(record_id: int, request: Request, db: Session = Depends(get_db)):
    require_admin(request, db)
    item = db.get(models.FoodWasteRecord, record_id)
    if not item:
        raise HTTPException(404, "Food waste record not found")
    db.delete(item)
    db.commit()
    return {"message": "Food waste record deleted"}


@app.get("/api/admin/food-waste/analytics")
def food_waste_analytics(request: Request, db: Session = Depends(get_db)):
    require_admin(request, db)
    records = db.scalars(select(models.FoodWasteRecord)).all()

    prepared = sum(r.prepared_portions for r in records)
    sold = sum(r.sold_portions for r in records)
    discarded = sum(r.discarded_portions for r in records)
    waste_grams = sum(r.discarded_portions * r.grams_per_portion for r in records)
    estimated_loss = sum(r.discarded_portions * r.cost_per_portion for r in records)

    daily = {}
    by_dish = {}
    for record in records:
        day = record.record_date.isoformat()
        if day not in daily:
            daily[day] = {"date": day, "prepared": 0, "sold": 0, "discarded": 0}
        daily[day]["prepared"] += record.prepared_portions
        daily[day]["sold"] += record.sold_portions
        daily[day]["discarded"] += record.discarded_portions
        dish = by_dish.setdefault(record.dish_name, {"dish_name": record.dish_name, "discarded_portions": 0, "waste_kg": 0.0})
        dish["discarded_portions"] += record.discarded_portions
        dish["waste_kg"] += record.discarded_portions * record.grams_per_portion / 1000

    top_dishes = sorted(by_dish.values(), key=lambda x: x["discarded_portions"], reverse=True)
    for dish in top_dishes:
        dish["waste_kg"] = round(dish["waste_kg"], 2)

    return {
        "total_records": len(records),
        "total_prepared": prepared,
        "total_sold": sold,
        "total_discarded": discarded,
        "unsold_portions": prepared - sold,
        "remaining_portions": prepared - sold - discarded,
        "waste_kg": round(waste_grams / 1000, 2),
        "waste_percentage": round(discarded / prepared * 100, 2) if prepared else 0,
        "estimated_cost_loss": round(estimated_loss, 2),
        "daily_trend": sorted(daily.values(), key=lambda x: x["date"]),
        "top_wasted_dishes": top_dishes[:10],
    }
