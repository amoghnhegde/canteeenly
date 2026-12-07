from pydantic import BaseModel, Field, ConfigDict
from typing import Optional

class DishIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    description: str = Field(default="", max_length=1000)
    category: str = Field(min_length=2, max_length=40)
    price: float = Field(ge=0, le=100000)
    image_url: str = Field(default="", max_length=500)
    is_available: bool = True

class DishOut(DishIn):
    id: int
    model_config = ConfigDict(from_attributes=True)

class RatingIn(BaseModel):
    dish_id: int
    stars: int = Field(ge=1, le=5)

class FeedbackIn(BaseModel):
    message: str = Field(min_length=5, max_length=2000)
    category: str = Field(default="General", max_length=40)

class AnnouncementIn(BaseModel):
    title: str = Field(min_length=3, max_length=160)
    body: str = Field(min_length=3, max_length=3000)
    is_active: bool = True

class WasteIn(BaseModel):
    dish_name: str = Field(min_length=2, max_length=120)
    prepared_portions: int = Field(ge=0, le=100000)
    wasted_portions: int = Field(ge=0, le=100000)
    note: str = Field(default="", max_length=1000)
