from fastapi import APIRouter, HTTPException

from app.redis.redis_client import check_redis_health


router = APIRouter(
    prefix="/redis",
    tags=["Redis"],
)


@router.get("/health")
def redis_health():

    result = check_redis_health()

    if not result["success"]:
        raise HTTPException(
            status_code=503,
            detail="Redis service is unavailable.",
        )

    return {
        "success": True,
        "status": "healthy",
        "service": "Redis",
    }