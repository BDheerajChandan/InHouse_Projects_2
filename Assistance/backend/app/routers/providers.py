# backend/app/routers/providers.py
from fastapi import APIRouter, Depends, HTTPException

from app.config.providers import PROVIDERS
from app.deps import get_user
from app.schemas import ModelsIn
from app.services import bots, providers
from app.services.errors import LLMError

router = APIRouter()


@router.get("/providers")
def list_providers(user: str = Depends(get_user)):
    return providers.list_providers()


@router.post("/providers/models")
async def list_models(body: ModelsIn, user: str = Depends(get_user)):
    if body.provider not in PROVIDERS:
        raise HTTPException(404, "Unknown provider")
    conn = providers.make_conn(body.provider, body.key_source, body.api_key, body.ollama_mode, body.base_url)
    if conn["key_source"] == "custom" and not conn["api_key"] and body.bot_id:
        stored = bots.get_conn(user, body.bot_id)
        if stored and stored["provider"] == conn["provider"] and stored["key_source"] == "custom":
            conn["api_key"] = stored["api_key"]
    try:
        return await providers.fetch_models(conn, body.refresh)
    except LLMError as e:
        raise HTTPException(502, str(e))
