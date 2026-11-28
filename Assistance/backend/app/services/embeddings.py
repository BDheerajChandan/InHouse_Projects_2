# backend/app/services/embeddings.py
import math

import httpx

from app.services import providers
from app.services.errors import LLMError


async def embed(conn: dict, model: str, text: str) -> list[float]:
    base_url, key = providers.resolve(conn)
    headers = {"Content-Type": "application/json"}
    if key:
        headers["Authorization"] = f"Bearer {key}"
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(60, connect=10)) as client:
            r = await client.post(
                f"{base_url}/embeddings", json={"model": model, "input": text[:2000]}, headers=headers
            )
    except httpx.HTTPError:
        raise LLMError("The embedding provider is unreachable or timed out.")
    if r.status_code != 200:
        raise LLMError(f"The embedding request failed ({r.status_code}).")
    try:
        vec = r.json()["data"][0]["embedding"]
        return [float(x) for x in vec]
    except (KeyError, IndexError, TypeError, ValueError):
        raise LLMError("The embedding provider returned a malformed response.")


def cosine(a: list[float], b: list[float]) -> float:
    if not a or len(a) != len(b):
        return 0.0
    na, nb = math.sqrt(sum(x * x for x in a)), math.sqrt(sum(x * x for x in b))
    return sum(x * y for x, y in zip(a, b)) / (na * nb) if na and nb else 0.0
