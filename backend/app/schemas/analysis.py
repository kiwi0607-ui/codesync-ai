
from typing import Any, Literal

from pydantic import BaseModel, Field


class AnalysisRequest(BaseModel):

    code: str = Field(
        min_length=1,
        max_length=20000
    )

    language: Literal["python"] = "python"


class AnalysisResponse(BaseModel):

    success: bool

    syntax_valid: bool | None = None

    analysis_complete: bool = False

    language: str = "python"

    engine: str = "CodeSync Rule-Based Engine"

    summary: dict[str, int] | None = None

    structure: dict[str, Any] | None = None

    quality_score: int | None = Field(
        default=None,
        ge=0,
        le=100
    )

    complexity: dict[str, Any] | None = None

    suggestions: list[dict[str, Any]] = Field(
        default_factory=list
    )

    message: str
