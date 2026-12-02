
from app.analysis.suggestion_engine import SuggestionEngine


def analyze_python_code(code: str) -> dict:

    engine = SuggestionEngine()

    result = engine.analyze(code)

    return result
