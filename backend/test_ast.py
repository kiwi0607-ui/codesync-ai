import json

from app.analysis.ast_engine import ASTEngine

engine = ASTEngine()

code = """
import math

def calculate(numbers):
    total = 0

    for number in numbers:
        if number > 0:
            total += number

    return total

print(calculate([10, 20, 30]))
"""

result = engine.analyze(code)

print(json.dumps(result, indent=4))