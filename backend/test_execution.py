
from app.execution.docker_runner import DockerRunner

runner = DockerRunner()

tests = [
    {
        "name": "Hello World",
        "code": "print('Hello from CodeSync AI')",
        "stdin": "",
        "expected": "success",
        "output": "Hello from CodeSync AI",
    },
    {
        "name": "Mathematical Calculation",
        "code": "print(sum(range(1, 11)))",
        "stdin": "",
        "expected": "success",
        "output": "55",
    },
    {
        "name": "Standard Input",
        "code": """
a = int(input())
b = int(input())
print(a + b)
""",
        "stdin": "10\n20\n",
        "expected": "success",
        "output": "30",
    },
    {
        "name": "Runtime Error",
        "code": "print(10 / 0)",
        "stdin": "",
        "expected": "runtime_error",
    },
    {
        "name": "Syntax Error",
        "code": "if True print('Hello')",
        "stdin": "",
        "expected": "runtime_error",
    },
    {
        "name": "Infinite Loop Protection",
        "code": "while True:\n    pass",
        "stdin": "",
        "expected": "timeout",
    },
    {
        "name": "Output Limit Protection",
        "code": "print('A' * 100000)",
        "stdin": "",
        "expected": "output_limit",
    },
]

passed = 0

for index, test in enumerate(tests, start=1):

    print("\n" + "=" * 55)
    print(f"TEST {index}: {test['name']}")

    result = runner.execute(
        test["code"],
        test["stdin"],
    )

    print("Status:", result["status"])
    print("Output:", result["stdout"][:300])
    print("Error:", result["stderr"][:300])
    print("Exit code:", result["exit_code"])
    print("Time:", result["execution_time"], "seconds")

    correct = result["status"] == test["expected"]

    if "output" in test:
        correct = (
            correct
            and result["stdout"].strip() == test["output"]
        )

    if correct:
        passed += 1
        print("RESULT: PASSED")
    else:
        print("RESULT: FAILED")

print("\n" + "=" * 55)
print(f"FINAL RESULT: {passed}/{len(tests)} tests passed")
