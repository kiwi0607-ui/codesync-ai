from app.routers import redis_health
from app.routers import llm
from app.routers.execution import router as execution_router
from app.routers.analysis import router as analysis_router
from app.routers.auth import router as auth_router
from app.routers.snapshots import router as snapshots_router
from app.routers.rooms import router as rooms_router
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(
    title="CodeSync AI",
    description="Real-time collaborative coding platform",
    version="1.0.0"
)

app.include_router(redis_health.router)
app.include_router(llm.router)
app.include_router(execution_router)
app.include_router(snapshots_router)
app.include_router(rooms_router)
app.include_router(auth_router)
app.include_router(analysis_router)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
    "http://localhost:5173",
    "http://localhost:5174",
    "http://127.0.0.1:5173",
    "http://127.0.0.1:5174",
],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def home():
    return {
        "message": "Welcome to CodeSync AI",
        "status": "running"
    }

@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "CodeSync AI Backend"
    }

@app.get("/api/v1")
def api_information():
    return {
        "project": "CodeSync AI",
        "version": "1.0.0",
        "features": [
            "Collaborative Coding",
            "AI Suggestions",
            "Code Analysis",
            "Code Execution"
        ]
    }
