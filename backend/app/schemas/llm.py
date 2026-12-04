
from typing import Any, Literal

from pydantic import BaseModel, Field

from app.llm.llm_config import LLMConfig

class ExecutionContext(BaseModel):

    status: Literal[
        "success",
        "runtime_error",
        "timeout",
        "output_limit",
        "engine_error",
    ]

    stdout: str = Field(default="", max_length=20000)
    stderr: str = Field(default="", max_length=20000)

    exit_code: int | None = None
    execution_time: float | None = Field(
        default=None,
        ge=0
    )
class LLMRequest(BaseModel):
    execution: ExecutionContext | None = None

    code: str = Field(
        default="",
        max_length=LLMConfig.MAX_CODE_LENGTH
    )

    question: str = Field(
        default="",
        max_length=LLMConfig.MAX_QUESTION_LENGTH
    )

    language: Literal["python"] = "python"

    mode: Literal[
        "debug",
        "explain",
        "optimize",
        "complexity",
        "hint",
        "review",
        "chat",
    ] = "debug"


class AIHint(BaseModel):

    level: int = Field(ge=1, le=3)
    title: str
    hint: str


class LLMResponse(BaseModel):
    execution_context: dict[str, Any] | None = None
    static_analysis: dict[str, Any] | None = None
    execution_context: dict[str, Any] | None = None

    success: bool
    status: str

    engine: str = "Unavailable"
    mode: str = "debug"
    language: str = "python"

    model: str | None = None

    static_analysis: dict[str, Any] | None = None

    ai_available: bool = False
    ai_response: str | None = None

    problem: str | None = None

    hints: list[AIHint] = Field(
        default_factory=list
    )

    response_time: float | None = None
    generated_tokens: int = 0

    message: str
