import asyncio
import tempfile
from pathlib import Path

from fastapi import WebSocket

# Nothing is persisted: metadata lives in memory, bytes in a temp folder
UPLOAD_DIR = Path(tempfile.mkdtemp(prefix="share_"))
files: dict[str, dict] = {}
clients: set[WebSocket] = set()


def snapshot() -> list[dict]:
    return list(reversed(files.values()))


async def broadcast() -> None:
    data = snapshot()

    async def send(ws: WebSocket):
        try:
            await asyncio.wait_for(ws.send_json(data), 2)
        except Exception:
            clients.discard(ws)

    await asyncio.gather(*(send(ws) for ws in list(clients)))
