
from typing import Literal
from pydantic import BaseModel, Field

from app.execution.execution_config import ExecutionConfig


class ExecutionRequest(BaseModel):
    code: str = Field(
        min_length=1,
        max_length=ExecutionConfig.MAX_CODE_LENGTH
    )

    stdin: str = Field(
        default="",
        max_length=ExecutionConfig.MAX_INPUT_LENGTH
    )

    language: Literal["python"] = "python"


class ExecutionResponse(BaseModel):
    success: bool
    status: Literal[
        "success",
        "runtime_error",
        "timeout",
        "output_limit",
        "engine_error"
    ]

    stdout: str
    stderr: str
    exit_code: int | None = None
    execution_time: float
    message: str
