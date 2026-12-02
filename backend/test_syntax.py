
import json

from app.analysis.syntax_checker import SyntaxChecker

checker = SyntaxChecker()

test_cases = {
    "Valid Python Code": """
def add(a, b):
    return a + b

print(add(10, 20))
""",

    "Missing Colon": """
if 10 > 5
    print("Greater")
""",

    "Unclosed Parenthesis": """
print("Hello"
""",

    "Indentation Error": """
def greet():
print("Hello")
""",

    "Unterminated String": """
print("Hello)
""",

    "Return Outside Function": """
return 10
"""
}

passed = 0

for name, code in test_cases.items():

    print("\n" + "=" * 50)
    print("TEST:", name)
    print("=" * 50)

    result = checker.check(code)

    print(json.dumps(result, indent=4))

    expected_valid = name == "Valid Python Code"

    if result["valid"] == expected_valid:
        passed += 1
        print("TEST PASSED")
    else:
        print("TEST FAILED")

print("\n" + "=" * 50)
print(f"FINAL RESULT: {passed}/{len(test_cases)} tests passed")
print("=" * 50)
