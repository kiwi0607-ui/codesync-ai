import time

from app.llm.hybrid_engine import HybridEngine


engine = HybridEngine()

SAMPLE_CODE = """
def calculate_total(numbers):
    total = 0
    for number in numbers:
        total += number
    return total

print(calculate_total([1, 2, 3]))
"""

TEST_CASES = [
    {
        "mode": "chat",
        "code": "",
        "question": "What is a Python list?",
    },
    {
        "mode": "explain",
        "code": SAMPLE_CODE,
        "question": "Explain this code briefly.",
    },
    {
        "mode": "debug",
        "code": "a = 10\nb = 0\nprint(a / b)",
        "question": "Identify the error.",
    },
    {
        "mode": "optimize",
        "code": SAMPLE_CODE,
        "question": "Suggest performance improvements.",
    },
    {
        "mode": "complexity",
        "code": SAMPLE_CODE,
        "question": "Explain time and space complexity.",
    },
    {
        "mode": "review",
        "code": SAMPLE_CODE,
        "question": "Review this code.",
    },
    {
        "mode": "hint",
        "code": "a = 10\nb = 0\nprint(a / b)",
        "question": "Give three debugging hints.",
    },
]

passed = 0
failed = 0
total_time = 0

print("=" * 55)
print("CODESYNC AI - FINAL INTEGRATION TEST")
print("=" * 55)

for test in TEST_CASES:

    mode = test["mode"]

    print(f"\nTesting mode: {mode.upper()}")

    start = time.monotonic()

    try:
        result = engine.analyze(
            code=test["code"],
            question=test["question"],
            mode=mode,
        )

        elapsed = round(time.monotonic() - start, 2)
        total_time += elapsed

        assert result.get("success"), result.get("message")

        assert result.get("ai_available"), (
            "AI unavailable or AST fallback returned."
        )

        if mode == "hint":

            hints = result.get("hints", [])

            assert len(hints) == 3, (
                "Expected exactly three hints."
            )

            assert [h["level"] for h in hints] == [1, 2, 3]

            for hint in hints:
                assert hint["hint"].strip()

            print("Three progressive hints validated.")

        else:

            assert result.get("ai_response", "").strip(), (
                "Empty AI response."
            )

            print("Response:", result["ai_response"])

        print("Engine:", result.get("engine"))
        print("Tokens:", result.get("generated_tokens"))
        print("Time:", elapsed, "seconds")
        print("STATUS: PASS")

        passed += 1

    except Exception as error:

        print("STATUS: FAIL")
        print("Reason:", str(error))

        failed += 1

print("\n" + "=" * 55)
print("FINAL TEST SUMMARY")
print("=" * 55)

print("Total tests:", len(TEST_CASES))
print("Passed:", passed)
print("Failed:", failed)
print("Measured response time:", round(total_time, 2))

if failed == 0:
    print("ALL 7 AI MODES PASSED")
else:
    print("SOME TESTS REQUIRE ATTENTION")