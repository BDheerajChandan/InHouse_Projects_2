# backend/app/services/providers.py
import asyncio
import hashlib
import re
import shutil
import subprocess
import time
from urllib.parse import urlparse

import httpx

from app.config.providers import (
    PROVIDERS,
    api_key,
    key_required,
    local_url,
    normalize_url,
)
from app.config.settings import settings
from app.services.errors import LLMError

_cache: dict[str, tuple[float, dict]] = {}
EMBED_FAMILIES = {"bert", "nomic-bert", "xlm-roberta", "modernbert"}


def key_preview(key: str) -> str:
    if not key:
        return ""
    return f"{key[:3]}…{key[-4:]}" if len(key) > 10 else "••••"


def _is_ollama(pid: str) -> bool:
    return PROVIDERS.get(pid, {}).get("list") == "ollama"


def make_conn(provider: str, key_source: str = "env", api_key: str = "", mode: str = "local", base_url: str = "") -> dict:
    ollama = _is_ollama(provider)
    mode = "server" if ollama and mode == "server" else "local"
    source = "custom" if key_source == "custom" else "env"
    if ollama:
        source = "custom" if mode == "server" else "env"
    return {
        "provider": provider,
        "key_source": source,
        "api_key": (api_key or "").strip(),
        "mode": mode,
        "base_url": (base_url or "").strip(),
    }


def resolve(conn: dict) -> tuple[str, str]:
    pid = conn.get("provider")
    spec = PROVIDERS.get(pid)
    if not spec:
        raise LLMError("Unknown AI provider.")
    custom = conn.get("key_source") == "custom"
    key = (conn.get("api_key") or "").strip() if custom else api_key(pid)
    if _is_ollama(pid):
        if conn.get("mode") != "server":
            return local_url() + "/v1", ""
        root = normalize_url(conn.get("base_url") or "")
        if not root:
            raise LLMError("Ollama server URL is missing.")
        p = urlparse(root)
        if p.scheme not in ("http", "https") or not p.netloc:
            raise LLMError("Ollama server URL must start with http:// or https://")
        return root + "/v1", key
    if key_required(pid) and not key:
        raise LLMError(
            f"{spec['label']} API key is missing."
            if custom
            else f"{spec['label']} API key is not set in backend/.env."
        )
    return spec["base_url"], key


def list_providers() -> list[dict]:
    out = []
    for pid, spec in PROVIDERS.items():
        key = api_key(pid)
        ollama = _is_ollama(pid)
        out.append(
            {
                "id": pid,
                "label": spec["label"],
                "ollama": ollama,
                "env_var": spec.get("env") or "",
                "env_configured": bool(key),
                "key_preview": key_preview(key),
                "local_url": local_url() if ollama else "",
            }
        )
    return out


def split_models(ids, spec: dict, extra_embedding=frozenset()) -> dict:
    inc, exc, emb = (re.compile(spec[k], re.I) for k in ("include", "exclude", "embedding"))
    embedding = sorted(i for i in ids if i in extra_embedding or emb.search(i))
    chat = sorted(i for i in ids if i not in embedding and inc.search(i) and not exc.search(i))
    return {"chat": chat, "embedding": embedding}


def parse_ollama_list(text: str) -> list[str]:
    names = []
    for line in text.splitlines()[1:]:
        parts = line.split()
        if parts:
            names.append(parts[0])
    return names


def _run_ollama_list() -> list[str] | None:
    exe = shutil.which("ollama")
    if not exe:
        return None
    try:
        p = subprocess.run(
            [exe, "list"], capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=15
        )
    except (OSError, subprocess.SubprocessError):
        return None
    return parse_ollama_list(p.stdout) if p.returncode == 0 else None


async def _openai_style(conn: dict, spec: dict) -> dict:
    base, key = resolve(conn)
    headers = {"Authorization": f"Bearer {key}"} if key else {}
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            r = await client.get(f"{base}/models", headers=headers)
    except httpx.HTTPError:
        raise LLMError("Could not reach the AI provider to list models.")
    if r.status_code in (401, 403):
        raise LLMError("The AI provider rejected the API key.")
    if r.status_code != 200:
        raise LLMError(f"The AI provider returned an error ({r.status_code}).")
    try:
        data = r.json().get("data", [])
    except ValueError:
        data = []
    ids = {str(m.get("id", "")).removeprefix("models/") for m in data if isinstance(m, dict)}
    ids.discard("")
    return {**split_models(ids, spec), "source": "api"}


async def _ollama_http(conn: dict) -> tuple[set, set]:
    base, key = resolve(conn)
    root = base.removesuffix("/v1")
    headers = {"Authorization": f"Bearer {key}"} if key else {}
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            r = await client.get(f"{root}/api/tags", headers=headers)
    except httpx.HTTPError:
        raise LLMError(f"Cannot reach Ollama at {root}. Start it or check the URL.")
    if r.status_code in (401, 403):
        raise LLMError("The Ollama server rejected the API key.")
    if r.status_code != 200:
        raise LLMError(f"Ollama returned an error ({r.status_code}).")
    try:
        items = r.json().get("models", [])
    except ValueError:
        items = []
    ids, extra = set(), set()
    for m in items:
        if not isinstance(m, dict):
            continue
        name = str(m.get("name") or m.get("model") or "")
        if not name:
            continue
        ids.add(name)
        d = m.get("details") or {}
        fam = {str(d.get("family") or "").lower(), *(str(x).lower() for x in (d.get("families") or []))}
        if fam & EMBED_FAMILIES:
            extra.add(name)
    return ids, extra


async def _ollama(conn: dict, spec: dict) -> dict:
    if conn.get("mode") != "server":
        names = await asyncio.to_thread(_run_ollama_list)
        try:
            ids, extra = await _ollama_http(conn)
        except LLMError:
            if names is None:
                raise
            ids, extra = set(), set()
        if names is not None:
            return {**split_models(set(names), spec, extra), "source": "cli"}
        return {**split_models(ids, spec, extra), "source": "api"}
    ids, extra = await _ollama_http(conn)
    return {**split_models(ids, spec, extra), "source": "api"}


def _cache_key(conn: dict) -> str:
    raw = "|".join(str(conn.get(k, "")) for k in ("provider", "key_source", "mode", "base_url", "api_key"))
    return hashlib.sha256(raw.encode()).hexdigest()


async def fetch_models(conn: dict, refresh: bool = False) -> dict:
    spec = PROVIDERS[conn["provider"]]
    ttl = spec.get("cache_ttl", settings.MODELS_CACHE_TTL)
    ck = _cache_key(conn)
    hit = _cache.get(ck)
    if hit and not refresh and time.monotonic() - hit[0] < ttl:
        return hit[1]
    models = await (_ollama(conn, spec) if _is_ollama(conn["provider"]) else _openai_style(conn, spec))
    _cache[ck] = (time.monotonic(), models)
    return models
