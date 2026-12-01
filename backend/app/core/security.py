from dataclasses import dataclass

import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from supabase import Client

from app.core.config import get_settings
from app.core.db import user_client

bearer = HTTPBearer(auto_error=False)


@dataclass
class CurrentUser:
    id: str
    email: str | None
    token: str
    role: str
    status: str
    full_name: str
    db: Client  # RLS-scoped client for this user


def decode_token(token: str) -> dict:
    secret = get_settings().supabase_jwt_secret
    if not secret:
        raise HTTPException(500, "Authentication is not configured.")
    try:
        return jwt.decode(token, secret, algorithms=["HS256"], audience="authenticated")
    except jwt.ExpiredSignatureError:
        raise HTTPException(401, "Session expired. Please log in again.")
    except jwt.InvalidTokenError:
        raise HTTPException(401, "Invalid authentication token.")


def get_current_user(creds: HTTPAuthorizationCredentials | None = Depends(bearer)) -> CurrentUser:
    if creds is None:
        raise HTTPException(401, "Not authenticated.")
    claims = decode_token(creds.credentials)
    user_id = claims.get("sub")
    if not user_id:
        raise HTTPException(401, "Invalid authentication token.")

    db = user_client(creds.credentials)
    # Role and status come from the database (never from client-supplied data or stale JWT claims).
    res = db.table("profiles").select("id,role,status,full_name,email").eq("id", user_id).limit(1).execute()
    if not res.data:
        raise HTTPException(401, "Account profile not found.")
    p = res.data[0]
    if p["status"] != "active":
        raise HTTPException(403, "This account has been suspended. Please contact support.")
    return CurrentUser(
        id=user_id, email=p.get("email"), token=creds.credentials,
        role=p["role"], status=p["status"], full_name=p["full_name"], db=db,
    )


def require_admin(user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
    if user.role != "admin":
        raise HTTPException(403, "Administrator access required.")
    return user
