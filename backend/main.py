from contextlib import asynccontextmanager
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api import analytics, auth, equipment, laboratories, maintenance, users
from app.core.config import get_settings
from app.core.database import Base, SessionLocal, engine
from app.services.seed_service import seed_demo_data


settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Initialize database schema and seed demo data on startup."""
    Base.metadata.create_all(bind=engine)
    if os.getenv("LABLEDGER_SKIP_SEED") != "1":
        db = SessionLocal()
        try:
            seed_demo_data(db)
        finally:
            db.close()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    description="Laboratory Equipment Management & Maintenance Tracking Platform for Engineering Colleges",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve uploaded fault photographs
app.mount("/uploads", StaticFiles(directory=str(settings.upload_path)), name="uploads")

# Register API routers
app.include_router(auth.router)
app.include_router(users.router)
app.include_router(laboratories.router)
app.include_router(equipment.router)
app.include_router(maintenance.router)
app.include_router(analytics.router)


@app.get("/api/health", tags=["Health"])
def health_check():
    return {"status": "ok", "service": settings.APP_NAME}
