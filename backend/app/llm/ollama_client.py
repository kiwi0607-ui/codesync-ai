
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

    def generate(self, prompt: str) -> dict:

        if not prompt.strip():
            return {
                "success": False,
                "message": "Prompt cannot be empty.",
            }

        payload = {
            "model": self.model,
            "prompt": prompt,
            "stream": False,
            "keep_alive": LLMConfig.KEEP_ALIVE,
            "options": {
                "temperature": LLMConfig.TEMPERATURE,
                "num_predict": LLMConfig.MAX_TOKENS,
                "num_ctx": LLMConfig.CONTEXT_WINDOW,
            },
        }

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

            return {
                "success": True,
                "model": self.model,
                "response": answer,
                "response_time": round(
                    time.monotonic() - start_time, 2
                ),
                "prompt_tokens": data.get(
                    "prompt_eval_count", 0
                ),
                "generated_tokens": data.get(
                    "eval_count", 0
                ),
                "done_reason": data.get("done_reason"),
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
