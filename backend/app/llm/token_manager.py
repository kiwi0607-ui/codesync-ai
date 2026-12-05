import math

from app.llm.llm_config import LLMConfig


class TokenManager:

    SAFETY_MARGIN = 256

    @staticmethod
    def estimate_tokens(text: str) -> int:

        if not text:
            return 0

        byte_length = len(text.encode("utf-8"))

        return math.ceil(byte_length / 3)

    @classmethod
    def get_input_budget(cls, mode: str) -> int:

        output_tokens = LLMConfig.get_token_limit(mode)

        return max(
            0,
            LLMConfig.CONTEXT_WINDOW
            - output_tokens
            - cls.SAFETY_MARGIN
        )

    @classmethod
    def inspect(
        cls,
        prompt: str,
        mode: str = "debug",
    ) -> dict:

        estimated_tokens = cls.estimate_tokens(prompt)

        input_budget = cls.get_input_budget(mode)

        output_tokens = LLMConfig.get_token_limit(mode)

        remaining_tokens = input_budget - estimated_tokens

        return {
            "fits_context": estimated_tokens <= input_budget,

            "estimated_prompt_tokens": estimated_tokens,

            "input_budget": input_budget,

            "reserved_output_tokens": output_tokens,

            "safety_margin": cls.SAFETY_MARGIN,

            "remaining_tokens": remaining_tokens,

            "context_window": LLMConfig.CONTEXT_WINDOW,

            "utilization_percent": round(
                estimated_tokens / max(input_budget, 1) * 100,
                2,
            ),
        }

    @classmethod
    def validate(
        cls,
        prompt: str,
        mode: str = "debug",
    ) -> dict:

        result = cls.inspect(prompt, mode)

        if not result["fits_context"]:

            raise ValueError(
                "AI context budget exceeded. "
                "Select a smaller section of code "
                "or shorten the programming question."
            )

        return result