from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.utils import store

router = APIRouter()


@router.websocket("/ws")
async def live(ws: WebSocket):
    await ws.accept()
    store.clients.add(ws)
    try:
        await ws.send_json(store.snapshot())
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        pass
    finally:
        store.clients.discard(ws)
