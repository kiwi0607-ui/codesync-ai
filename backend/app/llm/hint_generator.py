import json
import threading

from app.llm.llm_config import LLMConfig
from app.llm.ollama_client import OllamaClient
from app.llm.prompt_builder import PromptBuilder
from app.llm.token_manager import TokenManager


llm_slots = threading.BoundedSemaphore(
    LLMConfig.MAX_CONCURRENT_REQUESTS
)


class HintGenerator:

    def __init__(self):
        self.client = OllamaClient()

    def generate(
        self,
        code: str,
        question: str = "",
        analysis: dict | None = None,
        execution: dict | None = None,
    ) -> dict:

        try:
            prompt = PromptBuilder.build(
                code=code,
                question=question,
                mode="hint",
                analysis=analysis,
                execution=execution,
            )

        except ValueError as error:
            return {
                "success": False,
                "status": "validation_error",
                "message": str(error),
                "hints": [],
            }

        prompt += """

OUTPUT FORMAT:

Return only a valid JSON object in this format:

{
    "problem": "Short description of the problem",
    "hints": [
        {
            "level": 1,
            "title": "Identify the problem",
            "hint": "A conceptual hint"
        },
        {
            "level": 2,
            "title": "Understand the approach",
            "hint": "An approach-oriented hint"
        },
        {
            "level": 3,
            "title": "Implementation guidance",
            "hint": "A practical next step"
        }
    ]
}

Return exactly three hints.
Do not include Markdown code fences.
Do not provide the complete corrected program.
"""

        # Validate the complete prompt before AI generation.
        try:
            TokenManager.validate(
                prompt=prompt,
                mode="hint",
            )

        except ValueError as error:
            return {
                "success": False,
                "status": "validation_error",
                "message": str(error),
                "hints": [],
            }

        # Prevent concurrent AI generation.
        if not llm_slots.acquire(blocking=False):
            return {
                "success": False,
                "status": "busy",
                "message": "AI assistant is busy. Try again.",
                "hints": [],
            }

        try:
            result = self.client.generate(
                prompt=prompt,
                max_tokens=LLMConfig.get_token_limit("hint"),
                json_mode=True,
            )

        finally:
            llm_slots.release()

        # Handle AI generation failures.
        if not result.get("success"):
            return {
                "success": False,
                "status": result.get(
                    "status", "generation_error"
                ),
                "message": result.get(
                    "message",
                    "AI hint generation failed."
                ),
                "hints": [],
            }

        # Reject incomplete AI responses.
        if (
            result.get("truncated")
            or result.get("done_reason") == "length"
        ):
            return {
                "success": False,
                "status": "invalid_ai_response",
                "message": (
                    "AI hint response was incomplete. "
                    "Please try again."
                ),
                "hints": [],
            }

        # Parse and validate structured AI hints.
        try:
            parsed = self.parse_response(
                result["response"]
            )

            return {
                "success": True,
                "status": "success",
                "model": result["model"],
                "problem": parsed["problem"],
                "hints": parsed["hints"],
                "response_time": result["response_time"],
                "generated_tokens": result.get(
                    "generated_tokens", 0
                ),
                "message": "AI hints generated successfully.",
            }

        except (ValueError, TypeError, KeyError):
            return {
                "success": False,
                "status": "invalid_ai_response",
                "message": (
                    "AI returned an invalid hint format. "
                    "Please try again."
                ),
                "hints": [],
            }

    @staticmethod
    def parse_response(response: str) -> dict:

        response = response.strip()

        if response.startswith("```"):
            lines = response.splitlines()

            if lines[-1].strip() == "```":
                response = "\n".join(lines[1:-1])

        data = json.loads(response)

        if not isinstance(data, dict):
            raise ValueError("Expected a JSON object.")

        problem = data.get("problem")
        hints = data.get("hints")

        if not isinstance(problem, str):
            raise ValueError("Invalid problem description.")

        if not problem.strip():
            raise ValueError("Empty problem description.")

        if not isinstance(hints, list) or len(hints) != 3:
            raise ValueError("Exactly three hints required.")

        validated_hints = []

        for expected_level, hint in enumerate(
            hints, start=1
        ):

            if not isinstance(hint, dict):
                raise ValueError("Invalid hint object.")

            if type(hint.get("level")) is not int:
                raise ValueError("Invalid hint level.")

            if hint["level"] != expected_level:
                raise ValueError("Incorrect hint sequence.")

            title = hint.get("title")
            content = hint.get("hint")

            if not isinstance(title, str):
                raise ValueError("Invalid hint title.")

            if not isinstance(content, str):
                raise ValueError("Invalid hint content.")

            if not title.strip() or not content.strip():
                raise ValueError("Empty hint.")

            validated_hints.append({
                "level": expected_level,
                "title": title.strip(),
                "hint": content.strip(),
            })

        return {
            "problem": problem.strip(),
            "hints": validated_hints,
        }