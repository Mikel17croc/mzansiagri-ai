from pydantic import BaseModel, Field

from app.schemas.common import ORM, UUID, Literal, date, datetime


class NotificationOut(ORM):
    id: UUID
    user_id: UUID
    farm_id: UUID | None = None
    type: str
    title: str
    message: str | None = None
    due_date: date | None = None
    is_read: bool
    created_at: datetime


class NotificationUpdate(BaseModel):
    is_read: bool


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    conversation_id: UUID | None = None
    farm_id: UUID | None = None


class ChatMessage(ORM):
    id: UUID
    role: str
    content: str
    created_at: datetime


class ChatResponse(BaseModel):
    conversation_id: UUID
    reply: ChatMessage


class ConversationOut(ORM):
    id: UUID
    title: str
    farm_id: UUID | None = None
    created_at: datetime
    updated_at: datetime


class ConversationDetail(ConversationOut):
    messages: list[ChatMessage]


class ProfileOut(ORM):
    id: UUID
    full_name: str
    email: str
    phone: str | None = None
    role: str
    status: str
    created_at: datetime


class ProfileUpdate(BaseModel):
    # role/status/email intentionally absent: users cannot change them.
    full_name: str | None = Field(default=None, min_length=1, max_length=120)
    phone: str | None = Field(default=None, max_length=30)


class AdminStatusUpdate(BaseModel):
    status: Literal["active", "suspended"]
