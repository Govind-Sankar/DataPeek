from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api.datasets import router as datasets_router
from api.health import router as health_router
from core.config import CORS_ORIGINS, CORS_ORIGIN_REGEX
from services.storage_service import cleanup_expired_uploads, ensure_storage_dirs


@asynccontextmanager
async def lifespan(_app: FastAPI):
    ensure_storage_dirs()
    cleanup_expired_uploads()
    yield


app = FastAPI(
    title="DataPeek API",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_origin_regex=CORS_ORIGIN_REGEX or None,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health_router, prefix="/api")
app.include_router(datasets_router, prefix="/api")
