from typing import Generic, TypeVar

from pydantic import BaseModel, Field

T = TypeVar("T")


class ErrorResponse(BaseModel):
    """Consistent error envelope returned for all 4xx/5xx API errors."""

    code: str = Field(..., examples=["BOOKING_CONFLICT"])
    message: str = Field(..., examples=["Doctor already has a scheduled appointment in this slot."])
    field_errors: dict[str, str] | None = Field(
        default=None,
        examples=[{"scheduled_at": "Slot is already booked"}],
    )


class PaginatedResponse(BaseModel, Generic[T]):
    """Standard paginated collection response."""

    items: list[T]
    total: int
    page: int
    page_size: int
