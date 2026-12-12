from typing import Any


class AppError(Exception):
    """Base domain/API error rendered with a consistent JSON payload."""

    def __init__(
        self,
        status_code: int,
        code: str,
        message: str,
        field_errors: dict[str, str] | None = None,
        details: Any = None,
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message
        self.field_errors = field_errors
        self.details = details


class NotFoundError(AppError):
    def __init__(self, resource: str, resource_id: int | str) -> None:
        super().__init__(
            status_code=404,
            code="NOT_FOUND",
            message=f"{resource} with id '{resource_id}' was not found.",
        )


class ConflictError(AppError):
    def __init__(
        self,
        code: str,
        message: str,
        field_errors: dict[str, str] | None = None,
    ) -> None:
        super().__init__(
            status_code=409,
            code=code,
            message=message,
            field_errors=field_errors,
        )


class ValidationError(AppError):
    def __init__(
        self,
        message: str,
        code: str = "VALIDATION_ERROR",
        field_errors: dict[str, str] | None = None,
    ) -> None:
        super().__init__(
            status_code=422,
            code=code,
            message=message,
            field_errors=field_errors,
        )
