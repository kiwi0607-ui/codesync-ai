
from app.llm.hint_generator import HintGenerator


generator = HintGenerator()

tests = [
    {
        "name": "Division by zero",
        "code": "a = 10\nb = 0\nprint(a / b)",
        "question": "Help me debug this program.",
    },
    {
        "name": "Palindrome problem",
        "code": "def palindrome(s):\n    pass",
        "question": "Help me solve this using two pointers.",
    },
    {
        "name": "Nested loops",
        "code": (
            "for i in range(n):\n"
            "    for j in range(n):\n"
            "        print(i, j)"
        ),
        "question": "Help me understand the complexity.",
    },
]

passed = 0

for index, test in enumerate(tests, start=1):

    print("\n" + "=" * 60)
    print(f"TEST {index}: {test['name']}")
    print("=" * 60)

    result = generator.generate(
        code=test["code"],
        question=test["question"],
    )

    if result["success"]:

        print("Model:", result["model"])
        print("Problem:", result["problem"])

        for hint in result["hints"]:
            print(
                f"\nLevel {hint['level']}: "
                f"{hint['title']}"
            )
            print(hint["hint"])

        print(
            "\nResponse time:",
            result["response_time"],
            "seconds"
        )

        print("RESULT: PASSED")
        passed += 1

    else:
        print("Status:", result["status"])
        print("Error:", result["message"])
        print("RESULT: FAILED")


print("\n" + "=" * 60)
print("TEST 4: Empty request validation")

result = generator.generate(
    code="",
    question="",
)

if result["status"] == "validation_error":
    print("RESULT: PASSED")
    passed += 1
else:
    print("RESULT: FAILED")


print("\n" + "=" * 60)
print("TEST 5: Invalid AI response validation")

try:
    generator.parse_response(
        '{"problem": "Test", "hints": []}'
    )

    print("RESULT: FAILED")

except ValueError:
    print("RESULT: PASSED")
    passed += 1


print("\n" + "=" * 60)
print(f"FINAL RESULT: {passed}/5 tests passed")
