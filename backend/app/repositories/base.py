"""Generic data access over a Supabase table, using the caller's RLS-scoped client."""
from __future__ import annotations

from typing import Any

from fastapi import HTTPException
from supabase import Client


class Repository:
    table: str = ""
    default_order: tuple[str, bool] = ("created_at", True)  # (column, desc)

    def __init__(self, db: Client):
        self.db = db

    def _q(self):
        return self.db.table(self.table)

    def list(
        self,
        *,
        eq: dict[str, Any] | None = None,
        gte: dict[str, Any] | None = None,
        lte: dict[str, Any] | None = None,
        ilike_or: tuple[list[str], str] | None = None,
        order: tuple[str, bool] | None = None,
        page: int = 1,
        page_size: int = 25,
        columns: str = "*",
    ) -> tuple[list[dict], int]:
        q = self._q().select(columns, count="exact")
        for k, v in (eq or {}).items():
            if v is not None:
                q = q.eq(k, v)
        for k, v in (gte or {}).items():
            if v is not None:
                q = q.gte(k, v)
        for k, v in (lte or {}).items():
            if v is not None:
                q = q.lte(k, v)
        if ilike_or and ilike_or[1]:
            term = ilike_or[1].replace(",", " ").replace("(", " ").replace(")", " ")
            q = q.or_(",".join(f"{c}.ilike.%{term}%" for c in ilike_or[0]))
        col, desc = order or self.default_order
        q = q.order(col, desc=desc)
        start = (page - 1) * page_size
        res = q.range(start, start + page_size - 1).execute()
        return res.data or [], res.count or 0

    def get(self, id_: str) -> dict:
        res = self._q().select("*").eq("id", id_).limit(1).execute()
        if not res.data:
            raise HTTPException(404, "Record not found.")
        return res.data[0]

    def create(self, data: dict) -> dict:
        res = self._q().insert(data).execute()
        return res.data[0]

    def update(self, id_: str, data: dict) -> dict:
        if not data:
            return self.get(id_)
        res = self._q().update(data).eq("id", id_).execute()
        if not res.data:  # RLS hides rows the user cannot write: treat as not found
            raise HTTPException(404, "Record not found.")
        return res.data[0]

    def delete(self, id_: str) -> None:
        res = self._q().delete().eq("id", id_).execute()
        if not res.data:
            raise HTTPException(404, "Record not found.")

    def all(self, *, eq: dict[str, Any] | None = None, columns: str = "*", limit: int = 5000) -> list[dict]:
        q = self._q().select(columns)
        for k, v in (eq or {}).items():
            if v is not None:
                q = q.eq(k, v)
        return q.limit(limit).execute().data or []


class FarmRepo(Repository):
    table = "farms"


class LivestockRepo(Repository):
    table = "livestock"


class BreedingRepo(Repository):
    table = "breeding_records"
    default_order = ("mating_date", True)


class OffspringRepo(Repository):
    table = "breeding_offspring"


class HealthRepo(Repository):
    table = "health_records"
    default_order = ("record_date", True)


class FinanceRepo(Repository):
    table = "financial_transactions"
    default_order = ("transaction_date", True)


class NotificationRepo(Repository):
    table = "notifications"
    default_order = ("created_at", True)


class ConversationRepo(Repository):
    table = "ai_conversations"
    default_order = ("updated_at", True)


class MessageRepo(Repository):
    table = "ai_messages"
    default_order = ("created_at", False)
