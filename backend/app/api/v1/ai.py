from fastapi import APIRouter, Depends, HTTPException

from app.api.deps import Pagination, pagination
from app.core.security import CurrentUser, get_current_user
from app.repositories.base import ConversationRepo, MessageRepo
from app.schemas.common import UUID, Page
from app.schemas.misc import ChatMessage, ChatRequest, ChatResponse, ConversationDetail, ConversationOut
from app.services import ai as ai_svc
from app.services.activity import log_activity

router = APIRouter(prefix="/ai", tags=["ai"])


@router.post("/chat", response_model=ChatResponse)
def chat(body: ChatRequest, user: CurrentUser = Depends(get_current_user)):
    ai_svc.check_rate_limit(user.id)
    convs, msgs = ConversationRepo(user.db), MessageRepo(user.db)

    farm_id = str(body.farm_id) if body.farm_id else None
    if body.conversation_id:
        conv = convs.get(str(body.conversation_id))  # RLS: only the caller's own conversations are visible
        farm_id = farm_id or conv.get("farm_id")
        history = [{"role": m["role"], "content": m["content"]}
                   for m in msgs.all(eq={"conversation_id": conv["id"]})][-10:]
    else:
        title = body.message.strip().replace("\n", " ")[:60]
        conv = convs.create({"user_id": user.id, "farm_id": farm_id, "title": title})
        history = []

    if farm_id:
        user.db.table("farms").select("id").eq("id", farm_id).single().execute()  # 404/err if not authorised

    # Build context first, then call the model; only persist the exchange if we got a reply.
    context = ai_svc.build_context(user.db, farm_id)
    reply_text = ai_svc.generate_reply(context, history, body.message)

    msgs.create({"conversation_id": conv["id"], "role": "user", "content": body.message})
    reply = msgs.create({"conversation_id": conv["id"], "role": "assistant", "content": reply_text})
    convs.update(conv["id"], {"title": conv["title"]})  # bumps updated_at
    log_activity(user.id, "ai.chat", "conversation", conv["id"], farm_id)  # no message content logged
    return ChatResponse(conversation_id=conv["id"], reply=ChatMessage.model_validate(reply))


@router.get("/conversations", response_model=Page[ConversationOut])
def list_conversations(user: CurrentUser = Depends(get_current_user), p: Pagination = Depends(pagination)):
    items, total = ConversationRepo(user.db).list(page=p.page, page_size=p.page_size)
    return Page(items=items, total=total, page=p.page, page_size=p.page_size)


@router.get("/conversations/{conversation_id}", response_model=ConversationDetail)
def get_conversation(conversation_id: UUID, user: CurrentUser = Depends(get_current_user)):
    conv = ConversationRepo(user.db).get(str(conversation_id))
    messages = MessageRepo(user.db).all(eq={"conversation_id": conv["id"]})
    messages.sort(key=lambda m: m["created_at"])
    return {**conv, "messages": messages}


@router.delete("/conversations/{conversation_id}", status_code=204)
def delete_conversation(conversation_id: UUID, user: CurrentUser = Depends(get_current_user)):
    ConversationRepo(user.db).delete(str(conversation_id))
