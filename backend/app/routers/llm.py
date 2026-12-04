
from fastapi import APIRouter, Depends, HTTPException

from app.models.user import User
from app.routers.auth import get_current_user

from app.schemas.llm import LLMRequest, LLMResponse

from app.services.llm_service import (
    get_llm_health,
    generate_ai_assistance,
)


router = APIRouter(
    prefix="/llm",
    tags=["AI Mentor"],
)


@router.get("/health")
def llm_health(
    user: User = Depends(get_current_user),
):

    return get_llm_health()


@router.post(
    "/assist",
    response_model=LLMResponse,
)
def ai_assist(
    request: LLMRequest,
    user: User = Depends(get_current_user),
):

    if (
        not request.code.strip()
        and not request.question.strip()
    ):
        raise HTTPException(
            status_code=400,
            detail="Provide code or a programming question.",
        )

    result = generate_ai_assistance(
        code=request.code,
        question=request.question,
        mode=request.mode,
        execution=(
            request.execution.model_dump()
            if request.execution is not None
            else None
        ),
    )

    if result["status"] == "busy":
        raise HTTPException(
            status_code=429,
            detail=result["message"],
        )

    if not result["success"]:
        raise HTTPException(
            status_code=503,
            detail=result["message"],
        )

    return result
