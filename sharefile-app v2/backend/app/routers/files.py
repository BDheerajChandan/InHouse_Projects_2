import socket
import time
import uuid

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import FileResponse

from app.utils import store

router = APIRouter()


@router.get("/info")
def info():
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
        try:
            s.connect(("10.255.255.255", 1))  # sends nothing, only picks the LAN interface
            return {"ip": s.getsockname()[0]}
        except OSError:
            return {"ip": "127.0.0.1"}


@router.post("/upload")
async def upload(request: Request, name: str, size: int):
    file_id = uuid.uuid4().hex
    path = store.UPLOAD_DIR / file_id
    entry = {"id": file_id, "name": name, "size": size, "received": 0, "done": False}
    store.files[file_id] = entry
    await store.broadcast()

    last = time.monotonic()
    try:
        with path.open("wb") as out:
            async for chunk in request.stream():
                out.write(chunk)
                entry["received"] += len(chunk)
                if time.monotonic() - last > 0.25:
                    last = time.monotonic()
                    await store.broadcast()
        if entry["received"] != size:
            raise HTTPException(400, "Incomplete upload")
        entry["done"] = True
    finally:
        if not entry["done"]:
            store.files.pop(file_id, None)
            path.unlink(missing_ok=True)
        await store.broadcast()
    return entry


@router.get("/download/{file_id}")
def download(file_id: str):
    entry = store.files.get(file_id)
    if not entry or not entry["done"]:
        raise HTTPException(404, "File not found")
    return FileResponse(store.UPLOAD_DIR / file_id, filename=entry["name"])


@router.delete("/files/{file_id}")
async def delete(file_id: str):
    entry = store.files.get(file_id)
    if not entry or not entry["done"]:
        raise HTTPException(404, "File not found")
    del store.files[file_id]
    (store.UPLOAD_DIR / file_id).unlink(missing_ok=True)
    await store.broadcast()
    return {"ok": True}
