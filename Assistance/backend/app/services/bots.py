# backend/app/services/bots.py
import json
from typing import Optional

from app.database.connection import db
from app.database.utils import new_id, now
from app.services.providers import key_preview, make_conn

MAX_BOTS = 20

FIELDS = [
    "assistant_type", "relationship_persona", "display_name", "personality_traits",
    "conversation_style", "preferred_language", "response_length", "greeting", "custom_prompt", "user_prompt",
    "provider", "model", "embedding_model", "key_source", "ollama_mode", "base_url",
    "token_budget", "memory_mode", "adult_confirmed",
]


def _out(r: dict) -> dict:
    d = dict(r)
    d["personality_traits"] = json.loads(d["personality_traits"])
    d["adult_confirmed"] = bool(d["adult_confirmed"])
    key = d.pop("api_key", "")
    d["has_key"] = bool(key)
    d["key_preview"] = key_preview(key)
    d.pop("user_id", None)
    return d


def _vals(cfg: dict) -> list:
    row = {
        **cfg,
        "personality_traits": json.dumps(cfg["personality_traits"]),
        "adult_confirmed": int(cfg["adult_confirmed"]),
    }
    return [row[f] for f in FIELDS]


def list_bots(user: str) -> list[dict]:
    with db() as c:
        rows = c.execute("SELECT * FROM bots WHERE user_id=%s ORDER BY updated_at DESC", (user,)).fetchall()
    return [_out(r) for r in rows]


def count_bots(user: str) -> int:
    with db() as c:
        return c.execute("SELECT COUNT(*) AS n FROM bots WHERE user_id=%s", (user,)).fetchone()["n"]


def get_bot(user: str, bot_id: str) -> Optional[dict]:
    with db() as c:
        r = c.execute("SELECT * FROM bots WHERE id=%s AND user_id=%s", (bot_id, user)).fetchone()
    return _out(r) if r else None


def get_conn(user: str, bot_id: str) -> Optional[dict]:
    with db() as c:
        r = c.execute(
            "SELECT provider,key_source,ollama_mode,base_url,api_key FROM bots WHERE id=%s AND user_id=%s",
            (bot_id, user),
        ).fetchone()
    if not r:
        return None
    return make_conn(r["provider"], r["key_source"], r["api_key"], r["ollama_mode"], r["base_url"])


def create_bot(user: str, cfg: dict) -> str:
    bid, t = new_id(), now()
    cols = ",".join(FIELDS + ["api_key"])
    marks = ",".join(["%s"] * (len(FIELDS) + 6))
    key = cfg.get("api_key", "") if cfg["key_source"] == "custom" else ""
    with db() as c:
        c.execute(
            f"INSERT INTO bots(id,user_id,{cols},configuration_version,created_at,updated_at) VALUES({marks})",
            (bid, user, *_vals(cfg), key, 1, t, t),
        )
    return bid


def update_bot(user: str, bot_id: str, cfg: dict) -> bool:
    sets, vals = [f"{f}=%s" for f in FIELDS], _vals(cfg)
    if cfg["key_source"] != "custom":
        sets.append("api_key=%s")
        vals.append("")
    elif cfg.get("api_key"):
        sets.append("api_key=%s")
        vals.append(cfg["api_key"])
    with db() as c:
        cur = c.execute(
            f"UPDATE bots SET {','.join(sets)}, configuration_version=configuration_version+1, updated_at=%s "
            "WHERE id=%s AND user_id=%s",
            (*vals, now(), bot_id, user),
        )
        return cur.rowcount > 0


def delete_bot(user: str, bot_id: str) -> bool:
    with db() as c:
        c.execute("DELETE FROM conversations WHERE bot_id=%s AND user_id=%s", (bot_id, user))
        c.execute("DELETE FROM memories WHERE bot_id=%s AND user_id=%s", (bot_id, user))
        return c.execute("DELETE FROM bots WHERE id=%s AND user_id=%s", (bot_id, user)).rowcount > 0


def delete_all(user: str):
    with db() as c:
        c.execute("DELETE FROM conversations WHERE user_id=%s", (user,))
        c.execute("DELETE FROM memories WHERE user_id=%s", (user,))
        c.execute("DELETE FROM bots WHERE user_id=%s", (user,))
