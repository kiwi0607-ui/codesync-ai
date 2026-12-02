
from fastapi import APIRouter, Depends, HTTPException

from app.models.user import User
from app.routers.auth import get_current_user

from app.schemas.analysis import (
    AnalysisRequest,
    AnalysisResponse
)

from app.services.analysis_service import (
    analyze_python_code
)


router = APIRouter(
    prefix="/analysis",
    tags=["Analysis"]
)


@router.get("/health")
def analysis_health():

    return {
        "status": "healthy",
        "service": "CodeSync AI Analysis Engine",
        "engine": "AST and Rule-Based Analysis",
        "supported_languages": ["python"],
        "features": [
            "Syntax Error Detection",
            "Logical Error Detection",
            "Code Quality Analysis",
            "Complexity Estimation",
            "Progressive Hints"
        ]
    }


@router.post(
    "/python",
    response_model=AnalysisResponse
)
def analyze_python(
    data: AnalysisRequest,
    user: User = Depends(get_current_user)
):

    if not data.code.strip():
        raise HTTPException(
            status_code=400,
            detail="Enter Python code to analyze."
        )

    result = analyze_python_code(data.code)

    if not result.get("success"):
        raise HTTPException(
            status_code=422,
            detail=result.get(
                "message",
                "Code analysis failed."
            )
        )

    return result
