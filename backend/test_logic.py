
import json

from app.analysis.logic_checker import LogicChecker

checker = LogicChecker()

test_cases = [
    (
        "Division by zero",
        "x = 10 / 0",
        "ZERO_DIVISION"
    ),
    (
        "Modulo by zero",
        "x = 10 % 0",
        "ZERO_DIVISION"
    ),
    (
        "Infinite loop",
        "while True:\n    print('Hello')",
        "POTENTIAL_INFINITE_LOOP"
    ),
    (
        "Mutable default argument",
        "def add(items=[]):\n    items.append(1)",
        "MUTABLE_DEFAULT_ARGUMENT"
    ),
    (
        "Self comparison",
        "if x == x:\n    print('Equal')",
        "SELF_COMPARISON"
    ),
    (
        "Empty exception handler",
        "try:\n    x = int('abc')\nexcept:\n    pass",
        "EMPTY_EXCEPTION_HANDLER"
    ),
    (
        "Duplicate dictionary keys",
        "data = {'a': 1, 'a': 2}",
        "DUPLICATE_DICTIONARY_KEY"
    ),
    (
        "Unreachable code",
        "def test():\n    return 10\n    print('Hello')",
        "UNREACHABLE_CODE"
    ),
    (
        "Valid code",
        "def add(a, b):\n    return a + b",
        None
    ),
    (
        "Loop with exit",
        "while True:\n    break",
        None
    )
]

passed = 0

for name, code, expected_rule in test_cases:

    print("\n" + "=" * 50)
    print("TEST:", name)
    print("=" * 50)

    result = checker.check(code)

    print(json.dumps(result, indent=4))

    rules = [
        issue["rule"]
        for issue in result["issues"]
    ]

    if expected_rule is None:
        success = result["success"] and not rules
    else:
        success = (
            result["success"]
            and expected_rule in rules
        )

    if success:
        passed += 1
        print("TEST PASSED")
    else:
        print("TEST FAILED")

print("\n" + "=" * 50)
print(f"FINAL RESULT: {passed}/{len(test_cases)} tests passed")
print("=" * 50)

assert passed == len(test_cases), "Logic tests failed"


