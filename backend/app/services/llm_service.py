
from app.llm.hybrid_engine import HybridEngine
from app.llm.ollama_client import OllamaClient


def get_llm_health() -> dict:

    client = OllamaClient()

    return client.health_check()


def generate_ai_assistance(
    code: str = "",
    question: str = "",
    mode: str = "debug",
    execution: dict | None = None,
):
    engine = HybridEngine()

    return engine.analyze(
        code=code,
        question=question,
        mode=mode,
        execution=execution,
    )