import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.routes import router
from app.core.config import FRONTEND_DIR, UPLOAD_DIR
from app.db.session import init_db

logger = logging.getLogger(__name__)

@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Storage is needed only by processing endpoints. Keep the app and its
    # static UI available when a deployment has read-only/unavailable storage.
    try:
        UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    except OSError:
        logger.exception("Could not initialize the upload directory; processing may be unavailable.")
    try:
        init_db()
    except Exception:
        logger.exception("Could not initialize the database; history and processing may be unavailable.")
    yield

app = FastAPI(
    title="SecurePixel API",
    description="Local AES-256-GCM image steganography service.",
    version="1.0.0",
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(router)
if FRONTEND_DIR.is_dir():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIR), html=True), name="frontend")
