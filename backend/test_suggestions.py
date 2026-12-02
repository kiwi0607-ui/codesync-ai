
import json

from app.analysis.suggestion_engine import SuggestionEngine

engine = SuggestionEngine()

test_cases = [
    (
        "Clean code",
        'def add(a, b):\n'
        '    """Return the sum."""\n'
        '    return a + b',
        lambda r: (
            r["success"]
            and r["syntax_valid"]
            and r["summary"]["total_issues"] == 0
            and r["quality_score"] == 100
        )
    ),
    (
        "Syntax error",
        "if x > 10\n    print(x)",
        lambda r: (
            r["success"]
            and not r["syntax_valid"]
            and not r["analysis_complete"]
            and r["summary"]["errors"] == 1
        )
    ),
    (
        "Division by zero",
        "result = 10 / 0",
        lambda r: (
            r["syntax_valid"]
            and r["summary"]["errors"] >= 1
        )
    ),
    (
        "Code quality issues",
        "import math\ndef Calculate():\n    pass",
        lambda r: (
            r["success"]
            and r["quality_score"] < 100
            and r["summary"]["warnings"] >= 2
        )
    ),
    (
        "Complexity analysis",
        "for i in range(n):\n"
        "    for j in range(n):\n"
        "        print(i, j)",
        lambda r: (
            r["success"]
            and r["complexity"]["time_complexity"]
            == "O(n^2)"
        )
    ),
    (
        "Progressive hints",
        "result = 10 / 0",
        lambda r: (
            len(r["suggestions"]) > 0
            and len(
                r["suggestions"][0]["progressive_hints"]
            ) == 3
        )
    ),
    (
        "Issue prioritization",
        "import math\nresult = 10 / 0",
        lambda r: (
            r["suggestions"][0]["severity"] == "error"
        )
    ),
    (
        "Empty code",
        "",
        lambda r: not r["success"]
    ),
    (
        "Input length limit",
        "#" * 20001,
        lambda r: not r["success"]
    ),
    (
        "Combined analysis",
        "import math\n"
        "def Calculate(items=[]):\n"
        "    for i in range(n):\n"
        "        for j in range(n):\n"
        "            print(i, j)\n"
        "    return 10 / 0",
        lambda r: (
            r["success"]
            and r["analysis_complete"]
            and r["summary"]["errors"] >= 1
            and r["summary"]["warnings"] >= 3
            and r["complexity"]["time_complexity"]
            == "O(n^2)"
            and r["quality_score"] < 100
        )
    )
]

passed = 0

for name, code, validate in test_cases:

    print("\n" + "=" * 50)
    print("TEST:", name)
    print("=" * 50)

    result = engine.analyze(code)

    print(json.dumps(result, indent=4))

    try:
        success = validate(result)
    except (KeyError, TypeError, IndexError):
        success = False

    if success:
        passed += 1
        print("TEST PASSED")
    else:
        print("TEST FAILED")

print("\n" + "=" * 50)
print(f"FINAL RESULT: {passed}/{len(test_cases)} tests passed")
print("=" * 50)

assert passed == len(test_cases), "Suggestion tests failed"
