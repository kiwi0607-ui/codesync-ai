
from fastapi import APIRouter, Depends, HTTPException

from app.models.user import User
from app.routers.auth import get_current_user

from app.schemas.execution import (
    ExecutionRequest,
    ExecutionResponse,
)

from app.services.execution_service import (
    execute_python_code,
    ExecutionBusyError,
)

from app.execution.execution_config import ExecutionConfig


router = APIRouter(
    prefix="/execution",
    tags=["Execution"]
)


@router.get("/health")
def execution_health():

    return {
        "status": "configured",
        "service": "CodeSync Execution Engine",
        "engine": "Docker",
        "supported_languages": ["python"],
        "timeout": ExecutionConfig.TIMEOUT_SECONDS,
        "memory_limit": ExecutionConfig.MEMORY_LIMIT,
        "max_concurrent_executions":
            ExecutionConfig.MAX_CONCURRENT_EXECUTIONS,
    }


@router.post(
    "/python",
    response_model=ExecutionResponse
)
def execute_python(
    data: ExecutionRequest,
    user: User = Depends(get_current_user)
):

    if not data.code.strip():
        raise HTTPException(
            status_code=400,
            detail="Python code cannot be empty."
        )

    try:
        return execute_python_code(
            code=data.code,
            stdin=data.stdin
        )

    except ExecutionBusyError as error:
        raise HTTPException(
            status_code=429,
            detail=str(error)
        )

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )
