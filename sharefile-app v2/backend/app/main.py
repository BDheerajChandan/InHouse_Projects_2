import shutil
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.routers import files, live
from app.utils.store import UPLOAD_DIR


@asynccontextmanager
async def lifespan(_: FastAPI):
    yield
    shutil.rmtree(UPLOAD_DIR, ignore_errors=True)


app = FastAPI(lifespan=lifespan)
app.include_router(files.router, prefix="/api")
app.include_router(live.router, prefix="/api")
