
import json

from app.analysis.quality_checker import QualityChecker

checker = QualityChecker()

test_cases = [
    (
        "Unused import",
        "import math\nprint('Hello')",
        "UNUSED_IMPORT"
    ),
    (
        "Function naming",
        "def CalculateSum():\n    pass",
        "FUNCTION_NAMING"
    ),
    (
        "Class naming",
        "class student_details:\n    pass",
        "CLASS_NAMING"
    ),
    (
        "Long function",
        "def process():\n" + "    pass\n" * 55,
        "LONG_FUNCTION"
    ),
    (
        "Excessive parameters",
        "def process(a,b,c,d,e,f):\n    pass",
        "TOO_MANY_PARAMETERS"
    ),
    (
        "Missing docstring",
        "def calculate():\n    return 10",
        "MISSING_DOCSTRING"
    ),
    (
        "Bare except",
        "try:\n    print(10)\nexcept:\n    pass",
        "BARE_EXCEPT"
    ),
    (
        "Long line",
        "message = '" + "a" * 100 + "'",
        "LONG_LINE"
    ),
    (
        "Wildcard import",
        "from math import *",
        "WILDCARD_IMPORT"
    ),
    (
        "Clean code",
        'def add(a, b):\n'
        '    """Return the sum of two numbers."""\n'
        '    return a + b',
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
        success = (
            result["success"]
            and not rules
            and result["quality_score"] == 100
        )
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

assert passed == len(test_cases), "Quality tests failed"
