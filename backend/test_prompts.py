
from app.llm.prompt_builder import PromptBuilder


tests = [
    {
        "mode": "debug",
        "code": "print(10 / 0)",
        "question": "Why does this fail?",
    },
    {
        "mode": "explain",
        "code": "for i in range(5):\n    print(i)",
        "question": "Explain this loop.",
    },
    {
        "mode": "optimize",
        "code": "for i in range(n):\n    for j in range(n):\n        print(i, j)",
        "question": "Can this be optimized?",
    },
    {
        "mode": "complexity",
        "code": "for i in range(n):\n    print(i)",
        "question": "Find the time complexity.",
    },
    {
        "mode": "hint",
        "code": "def palindrome(s):\n    pass",
        "question": "Help me complete this function.",
    },
    {
        "mode": "review",
        "code": "def Calculate(a,b):\n    return a+b",
        "question": "Review my code.",
    },
    {
        "mode": "chat",
        "code": "",
        "question": "What is a Python dictionary?",
    },
]

passed = 0

for index, test in enumerate(tests, start=1):

    print("\n" + "=" * 55)
    print(f"TEST {index}: {test['mode'].upper()}")

    try:
        prompt = PromptBuilder.build(
            code=test["code"],
            question=test["question"],
            mode=test["mode"],
        )

        assert "CodeSync AI" in prompt
        assert test["question"] in prompt
        assert "CONTEXT DATA" in prompt

        print("Prompt length:", len(prompt))
        print("RESULT: PASSED")

        passed += 1

    except Exception as error:
        print("RESULT: FAILED")
        print("Error:", error)


invalid_tests = [
    {
        "name": "Invalid mode",
        "mode": "invalid",
        "code": "print(1)",
    },
    {
        "name": "Empty request",
        "mode": "debug",
        "code": "",
    },
    {
        "name": "Oversized code",
        "mode": "debug",
        "code": "x" * 7000,
    },
]

for test in invalid_tests:

    print("\n" + "=" * 55)
    print("TEST:", test["name"])

    try:
        PromptBuilder.build(
            code=test["code"],
            mode=test["mode"],
        )

        print("RESULT: FAILED")

    except ValueError as error:
        print("Validation:", error)
        print("RESULT: PASSED")
        passed += 1


print("\n" + "=" * 55)
print(f"FINAL RESULT: {passed}/10 tests passed")
