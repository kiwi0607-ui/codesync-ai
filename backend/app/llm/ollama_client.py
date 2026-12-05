import json
import socket
import time

from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

from app.llm.llm_config import LLMConfig


class OllamaClient:

    def __init__(self):
        self.base_url = LLMConfig.BASE_URL
        self.model = LLMConfig.MODEL

    def health_check(self) -> dict:

        try:
            with urlopen(
                f"{self.base_url}/api/tags",
                timeout=5
            ) as response:

                data = json.loads(response.read())

            models = [
                model["name"]
                for model in data.get("models", [])
            ]

            available = self.model in models

            return {
                "success": available,
                "status": (
                    "healthy" if available
                    else "model_not_found"
                ),
                "model": self.model,
                "available_models": models,
            }

        except Exception:
            return {
                "success": False,
                "status": "unavailable",
                "model": self.model,
                "message": "Ollama service is unavailable.",
            }

    def generate(
    self,
    prompt: str,
    max_tokens: int | None = None,
    json_mode: bool = False,
) -> dict:

        if not prompt.strip():
            return {
                "success": False,
                "message": "Prompt cannot be empty.",
            }

        token_limit = (
            LLMConfig.MAX_TOKENS
            if max_tokens is None
            else max_tokens
        )

        if (
            type(token_limit) is not int
            or token_limit < 1
            or token_limit > LLMConfig.MAX_TOKENS
        ):
            return {
                "success": False,
                "message": "Invalid output token limit.",
            }

        payload = {
            "model": self.model,
            "prompt": prompt,
            "stream": False,
            "keep_alive": LLMConfig.KEEP_ALIVE,
            "options": {
                "temperature": LLMConfig.TEMPERATURE,
                "num_predict": token_limit,
                "num_ctx": LLMConfig.CONTEXT_WINDOW,
            },
        }

        if json_mode:
            payload["format"] = "json"

        request = Request(
            f"{self.base_url}/api/generate",
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Content-Type": "application/json"
            },
            method="POST",
        )

        start_time = time.monotonic()

        try:
            with urlopen(
                request,
                timeout=LLMConfig.REQUEST_TIMEOUT
            ) as response:

                data = json.loads(response.read())

            answer = data.get("response", "").strip()

            if not answer:
                return {
                    "success": False,
                    "message": "AI returned an empty response.",
                }

            generated_tokens = data.get("eval_count", 0)
            prompt_tokens = data.get("prompt_eval_count", 0)

            generation_time = (
                data.get("eval_duration", 0) / 1e9
            )

            load_time = (
                data.get("load_duration", 0) / 1e9
            )

            prompt_time = (
                data.get("prompt_eval_duration", 0) / 1e9
            )

            tokens_per_second = (
                generated_tokens / generation_time
                if generation_time > 0
                else 0
            )

            done_reason = data.get("done_reason")

            if done_reason == "length":
                return {
                    "success": False,
                    "status": "truncated_response",
                    "model": self.model,
                    "truncated": True,
                    "done_reason": done_reason,
                    "prompt_tokens": prompt_tokens,
                    "generated_tokens": generated_tokens,
                    "response_time": round(
                        time.monotonic() - start_time, 2
                    ),
                    "message": (
                        "AI response exceeded its output limit. "
                        "Please request a shorter explanation."
                    ),
                }

            return {
                "success": True,
                "model": self.model,
                "response": answer,

                "response_time": round(
                    time.monotonic() - start_time, 2
                ),

                "prompt_tokens": prompt_tokens,
                "generated_tokens": generated_tokens,
                "done_reason": done_reason,

                "truncated": done_reason == "length",

                "performance": {
                    "model_load_time": round(load_time, 3),
                    "prompt_processing_time": round(
                        prompt_time, 3
                    ),
                    "generation_time": round(
                        generation_time, 3
                    ),
                    "tokens_per_second": round(
                        tokens_per_second, 2
                    ),
                    "max_tokens": token_limit,
                },

                "message": "AI response generated successfully.",
            }

        except HTTPError as error:
            return {
                "success": False,
                "message": (
                    f"Ollama returned HTTP {error.code}."
                ),
            }

        except (TimeoutError, socket.timeout):
            return {
                "success": False,
                "message": "AI generation timed out.",
            }

        except URLError:
            return {
                "success": False,
                "message": (
                    "Cannot connect to Ollama. "
                    "Ensure Ollama is running."
                ),
            }

        except Exception:
            return {
                "success": False,
                "message": "AI generation failed.",
            }