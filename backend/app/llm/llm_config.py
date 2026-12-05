class LLMConfig:

    BASE_URL = "http://127.0.0.1:11434"

    MODEL = "qwen2.5-coder:3b"

    REQUEST_TIMEOUT = 180

    TEMPERATURE = 0.2

    MAX_TOKENS = 512

    CONTEXT_WINDOW = 4096

    MAX_CODE_LENGTH = 6000

    MAX_QUESTION_LENGTH = 1000

    MAX_CONCURRENT_REQUESTS = 1

    KEEP_ALIVE = "15m"

    MODE_TOKEN_LIMITS = {
        "chat": 192,
        "explain": 256,
        "debug": 384,
        "optimize": 384,
        "complexity": 256,
        "review": 384,
        "hint": 512,
    }

    @classmethod
    def get_token_limit(cls, mode: str) -> int:
        return cls.MODE_TOKEN_LIMITS.get(
            mode,
            cls.MAX_TOKENS
        )