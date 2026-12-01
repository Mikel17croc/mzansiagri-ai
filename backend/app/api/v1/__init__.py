from fastapi import APIRouter

from app.api.v1 import admin, ai, analytics, auth, breeding, farms, finance, health, livestock, notifications

api_router = APIRouter(prefix="/api/v1")
for module in (auth, farms, livestock, breeding, health, finance, analytics, notifications, ai, admin):
    api_router.include_router(module.router)
