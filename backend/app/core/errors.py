"""Consistent API error envelope: {"error": {"code": str, "message": str, "details": any}}"""
from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from postgrest.exceptions import APIError


def error_body(code: str, message: str, details=None) -> dict:
    return {"error": {"code": code, "message": message, "details": details}}


# Postgres SQLSTATE -> (HTTP status, friendly message)
_PG_MAP = {
    "23505": (409, "That record already exists (for example, a duplicate animal ID on this farm)."),
    "23503": (422, "A linked record does not exist or is not accessible."),
    "23514": (422, "The data violates a validation rule."),
    "23502": (422, "A required field is missing."),
    "42501": (404, "Record not found."),  # RLS denial: do not reveal existence
    "PGRST116": (404, "Record not found."),
}


def register_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(HTTPException)
    async def http_exc(_: Request, exc: HTTPException):
        return JSONResponse(error_body(f"http_{exc.status_code}", str(exc.detail)), exc.status_code)

    @app.exception_handler(RequestValidationError)
    async def validation_exc(_: Request, exc: RequestValidationError):
        details = [{"field": ".".join(str(p) for p in e["loc"][1:]), "message": e["msg"]} for e in exc.errors()]
        return JSONResponse(error_body("validation_error", "Invalid request.", details), 422)

    @app.exception_handler(APIError)
    async def pg_exc(_: Request, exc: APIError):
        status, msg = _PG_MAP.get(str(getattr(exc, "code", "")), (400, "The request could not be completed."))
        return JSONResponse(error_body("database_error", msg), status)

    @app.exception_handler(Exception)
    async def unhandled(_: Request, exc: Exception):
        # Never leak internals
        return JSONResponse(error_body("internal_error", "Something went wrong on our side."), 500)
