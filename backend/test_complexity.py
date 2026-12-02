
import json

from app.analysis.complexity_analyzer import ComplexityAnalyzer

analyzer = ComplexityAnalyzer()

test_cases = [
    (
        "Constant complexity",
        "x = 10\nprint(x)",
        "O(1)"
    ),
    (
        "Linear complexity",
        "for i in range(n):\n    print(i)",
        "O(n)"
    ),
    (
        "Quadratic complexity",
        "for i in range(n):\n"
        "    for j in range(n):\n"
        "        print(i, j)",
        "O(n^2)"
    ),
    (
        "Cubic complexity",
        "for i in range(n):\n"
        "    for j in range(n):\n"
        "        for k in range(n):\n"
        "            print(i, j, k)",
        "O(n^3)"
    ),
    (
        "Sequential loops",
        "for i in range(n):\n"
        "    print(i)\n"
        "for j in range(n):\n"
        "    print(j)",
        "O(n)"
    ),
    (
        "Logarithmic complexity",
        "while n > 1:\n"
        "    n //= 2",
        "O(log n)"
    ),
    (
        "Sorting complexity",
        "numbers = sorted(data)",
        "O(n log n)"
    ),
    (
        "Sorting inside loop",
        "for i in range(n):\n"
        "    numbers = sorted(data)",
        "O(n^2 log n)"
    ),
    (
        "Fixed range loop",
        "for i in range(10):\n"
        "    print(i)",
        "O(1)"
    ),
    (
        "Recursive function",
        "def factorial(n):\n"
        "    if n <= 1:\n"
        "        return 1\n"
        "    return n * factorial(n - 1)",
        "Unknown"
    ),
    (
        "List comprehension",
        "result = [i for i in range(n)]",
        "O(n)"
    ),
    (
        "Unknown while loop",
        "while condition:\n"
        "    process()",
        "Unknown"
    )
]

passed = 0

for name, code, expected in test_cases:

    print("\n" + "=" * 50)
    print("TEST:", name)
    print("=" * 50)

    result = analyzer.analyze(code)

    print(json.dumps(result, indent=4))

    actual = result.get("time_complexity")

    if result["success"] and actual == expected:
        passed += 1
        print("TEST PASSED")
    else:
        print("TEST FAILED")
        print("Expected:", expected)
        print("Actual:", actual)

print("\n" + "=" * 50)
print(f"FINAL RESULT: {passed}/{len(test_cases)} tests passed")
print("=" * 50)

assert passed == len(test_cases), "Complexity tests failed"
