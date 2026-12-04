
from app.llm.context_builder import ContextBuilder


tests = [
    {
        "name": "Division by zero",
        "execution": {
            "status": "runtime_error",
            "stdout": "",
            "stderr": (
                'Traceback (most recent call last):\n'
                '  File "<string>", line 3, in <module>\n'
                'ZeroDivisionError: division by zero'
            ),
            "exit_code": 1,
            "execution_time": 0.45,
        },
        "expected_error": "ZeroDivisionError",
        "expected_line": 3,
    },
    {
        "name": "Undefined variable",
        "execution": {
            "status": "runtime_error",
            "stderr": (
                'File "<string>", line 5, in <module>\n'
                "NameError: name 'x' is not defined"
            ),
        },
        "expected_error": "NameError",
        "expected_line": 5,
    },
    {
        "name": "Index error",
        "execution": {
            "status": "runtime_error",
            "stderr": (
                'File "<string>", line 2, in <module>\n'
                'IndexError: list index out of range'
            ),
        },
        "expected_error": "IndexError",
        "expected_line": 2,
    },
    {
        "name": "Successful execution",
        "execution": {
            "status": "success",
            "stdout": "Hello World",
            "exit_code": 0,
        },
        "expected_error": None,
        "expected_line": None,
    },
    {
        "name": "Execution timeout",
        "execution": {
            "status": "timeout",
            "stderr": "Execution timed out",
        },
        "expected_error": None,
        "expected_line": None,
    },
]

passed = 0

for index, test in enumerate(tests, start=1):

    print("\n" + "=" * 60)
    print(f"TEST {index}: {test['name']}")

    result = ContextBuilder.build(
        test["execution"]
    )

    print("Context:", result)

    if (
        result["error_type"] == test["expected_error"]
        and result["line_number"] == test["expected_line"]
    ):
        print("RESULT: PASSED")
        passed += 1
    else:
        print("RESULT: FAILED")


print("\nTEST 6: Empty context")

if ContextBuilder.build(None) is None:
    print("RESULT: PASSED")
    passed += 1
else:
    print("RESULT: FAILED")


print("\nTEST 7: Output truncation")

result = ContextBuilder.build({
    "status": "success",
    "stdout": "x" * 5000,
})

if (
    len(result["stdout"]) == 2000
    and result["output_truncated"]
):
    print("RESULT: PASSED")
    passed += 1
else:
    print("RESULT: FAILED")


print("\nTEST 8: Invalid execution status")

try:
    ContextBuilder.build({
        "status": "invalid"
    })

    print("RESULT: FAILED")

except ValueError:
    print("RESULT: PASSED")
    passed += 1


print("\n" + "=" * 60)
print(f"FINAL RESULT: {passed}/8 tests passed")
