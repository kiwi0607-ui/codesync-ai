
from unittest.mock import patch

from app.llm.hybrid_engine import HybridEngine


engine = HybridEngine()

tests = [
    {
        "name": "Hybrid Debugging",
        "code": "print(10 / 0)",
        "question": "Why does this fail?",
        "mode": "debug",
    },
    {
        "name": "Code Explanation",
        "code": "for i in range(5):\n    print(i)",
        "question": "Explain this code.",
        "mode": "explain",
    },
    {
        "name": "Complexity Analysis",
        "code": (
            "def process(n):\n"
            "    for i in range(n):\n"
            "        for j in range(n):\n"
            "            print(i, j)"
        ),
        "question": "Explain the time complexity.",
        "mode": "complexity",
    },
    {
        "name": "Progressive Hints",
        "code": "def palindrome(s):\n    pass",
        "question": "Guide me using two pointers.",
        "mode": "hint",
    },
    {
        "name": "General Coding Question",
        "code": "",
        "question": "What is a Python dictionary?",
        "mode": "chat",
    },
]

passed = 0

for index, test in enumerate(tests, start=1):

    print("\n" + "=" * 60)
    print(f"TEST {index}: {test['name']}")
    print("=" * 60)

    result = engine.analyze(
        code=test["code"],
        question=test["question"],
        mode=test["mode"],
    )

    print("Status:", result["status"])
    print("Engine:", result.get("engine"))
    print("AI available:", result.get("ai_available"))

    static = result.get("static_analysis")

    if static:
        print("AST Summary:", static.get("summary"))
        print("Quality Score:", static.get("quality_score"))
        print("Complexity:", static.get("complexity"))

    if result.get("ai_response"):
        print("\nAI Response:")
        print(result["ai_response"])

    if result.get("hints"):
        print("\nProgressive Hints:")

        for hint in result["hints"]:
            print(
                f"Level {hint['level']}: "
                f"{hint['hint']}"
            )

    print("Response Time:", result.get("response_time"))

    correct = (
        result.get("success")
        and result.get("ai_available")
    )

    if test["code"]:
        correct = correct and bool(
            static and static.get("success")
        )

    if test["mode"] == "hint":
        correct = correct and len(
            result.get("hints", [])
        ) == 3
    else:
        correct = correct and bool(
            result.get("ai_response")
        )

    if correct:
        print("RESULT: PASSED")
        passed += 1
    else:
        print("RESULT: FAILED")


print("\n" + "=" * 60)
print("TEST 6: Invalid Request")

result = engine.analyze(
    code="",
    question="",
)

if result["status"] == "validation_error":
    print("RESULT: PASSED")
    passed += 1
else:
    print("RESULT: FAILED")


print("\n" + "=" * 60)
print("TEST 7: AST Fallback")

with patch.object(
    engine.llm_client,
    "generate",
    return_value={
        "success": False,
        "message": "Simulated Ollama failure",
    },
):

    result = engine.analyze(
        code="print(10 / 0)",
        question="Find the error.",
        mode="debug",
    )

    print("Status:", result["status"])
    print("Engine:", result["engine"])

    if (
        result["success"]
        and result["status"] == "partial_success"
        and result["engine"] == "AST Fallback"
        and not result["ai_available"]
    ):
        print("RESULT: PASSED")
        passed += 1
    else:
        print("RESULT: FAILED")


print("\n" + "=" * 60)
print(f"FINAL RESULT: {passed}/7 tests passed")

