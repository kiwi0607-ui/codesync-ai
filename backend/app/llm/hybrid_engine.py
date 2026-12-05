from app.llm.token_manager import TokenManager
from app.llm.context_builder import ContextBuilder
from app.analysis.suggestion_engine import SuggestionEngine

from app.llm.llm_config import LLMConfig
from app.llm.ollama_client import OllamaClient
from app.llm.prompt_builder import PromptBuilder
from app.llm.hint_generator import HintGenerator, llm_slots


class HybridEngine:

    def __init__(self):
        self.static_engine = SuggestionEngine()
        self.llm_client = OllamaClient()
        self.hint_generator = HintGenerator()

    def analyze(
        self,
        code: str = "",
        question: str = "",
        mode: str = "debug",
        execution: dict | None = None,
    ) -> dict:

        try:
            execution_context = ContextBuilder.build(
                execution
            )

            if execution_context is not None and not code.strip():
                raise ValueError(
                    "Execution context requires source code."
                )

            PromptBuilder.build(
                code=code,
                question=question,
                mode=mode,
                execution=execution_context,
            )

        except ValueError as error:
            return {
                "success": False,
                "status": "validation_error",
                "message": str(error),
            }

        static_analysis = None

        if code.strip():
            static_analysis = self.static_engine.analyze(
                code
            )

        if mode == "hint":

            ai_result = self.hint_generator.generate(
                code=code,
                question=question,
                analysis=static_analysis,
                execution=execution_context,
            )

        else:

            prompt = PromptBuilder.build(
                code=code,
                question=question,
                mode=mode,
                analysis=static_analysis,
                execution=execution_context,
            )
            try:
                TokenManager.validate(
                    prompt=prompt,
                    mode=mode,
                )

            except ValueError as error:
                return {
                    "success": False,
                    "status": "validation_error",
                    "message": str(error),
                }

            if not llm_slots.acquire(blocking=False):

                ai_result = {
                    "success": False,
                    "status": "busy",
                    "message": (
                        "AI assistant is busy. "
                        "Please try again."
                    ),
                }

            else:
                try:
                    ai_result = self.llm_client.generate(
                        prompt=prompt,
                        max_tokens=LLMConfig.get_token_limit(mode),
                    )
                finally:
                    llm_slots.release()
        if ai_result.get("status") == "validation_error":
            return {
                "success": False,
                "status": "validation_error",
                "message": ai_result.get(
                    "message",
                    "Invalid AI request."
                ),
            }
        ai_success = ai_result.get("success", False)

        static_success = bool(
            static_analysis
            and static_analysis.get("success")
        )

        if ai_success:
            status = "success"
            engine = "Hybrid AST + LLM"
            if not static_success:
                engine = "LLM"

        elif static_success:
            status = "partial_success"
            engine = "AST Fallback"

        else:
            status = ai_result.get(
                "status", "generation_error"
            )
            engine = "Unavailable"

        return {
            "success": ai_success or static_success,
            "status": status,
            "engine": engine,
            "mode": mode,
            "language": "python",
            "model": LLMConfig.MODEL,
            "static_analysis": static_analysis,
            "execution_context": execution_context,
            "ai_available": ai_success,
            "ai_response": (
                ai_result.get("response")
                if ai_success else None
            ),
            "problem": (
                ai_result.get("problem")
                if ai_success else None
            ),
            "hints": (
                ai_result.get("hints", [])
                if ai_success else []
            ),
            "response_time": ai_result.get(
                "response_time"
            ),
            "generated_tokens": ai_result.get(
                "generated_tokens", 0
            ),
            "message": ai_result.get(
                "message",
                "Analysis completed."
            ),
        }
