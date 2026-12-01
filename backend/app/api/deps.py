from dataclasses import dataclass

from fastapi import Query


@dataclass
class Pagination:
    page: int
    page_size: int


def pagination(page: int = Query(1, ge=1), page_size: int = Query(25, ge=1, le=100)) -> Pagination:
    return Pagination(page, page_size)


def dump(model, **kw) -> dict:
    """JSON-safe dict for PostgREST (Decimal/date/UUID -> str)."""
    return model.model_dump(mode="json", **kw)
