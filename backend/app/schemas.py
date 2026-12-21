from typing import Literal

from pydantic import BaseModel, Field

SimEventType = Literal["pollution", "offline", "recover", "reset"]


class ReadingIn(BaseModel):
    node_id: str = Field(min_length=1, max_length=64)
    timestamp: object | None = None  # ISO-8601 string or datetime; server time when omitted
    ph: float = Field(ge=0, le=14)
    dissolved_oxygen: float = Field(ge=0, le=30)
    turbidity: float = Field(ge=0, le=5000)
    temperature: float = Field(ge=-10, le=80)
    ec: float | None = Field(default=None, ge=0, le=200000)
    source: str | None = Field(default=None, max_length=32)


class SimEventIn(BaseModel):
    type: SimEventType
    node_id: str | None = None
    duration_seconds: float | None = Field(default=None, gt=0, le=3600)


class SimDemoIn(BaseModel):
    clear_data: bool = False


class SimResetIn(BaseModel):
    clear_data: bool = False
