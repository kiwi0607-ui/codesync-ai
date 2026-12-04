
from app.llm.ollama_client import OllamaClient

client = OllamaClient()

print("=" * 60)
print("TEST 1: Ollama Health Check")
print("=" * 60)

health = client.health_check()

print(health)

if not health["success"]:
    print("Health check failed.")
    raise SystemExit(1)

print("RESULT: PASSED")

tests = [
    {
        "name": "Python Debugging",
        "prompt": (
            "Explain why print(10 / 0) raises an error. "
            "Give a short debugging hint without "
            "providing corrected code."
        ),
    },
    {
        "name": "Complexity Analysis",
        "prompt": (
            "Explain the time complexity of two nested "
            "loops that each run n times. "
            "Answer in three sentences."
        ),
    },
    {
        "name": "Progressive Coding Hint",
        "prompt": (
            "A beginner wants to check whether a string "
            "is a palindrome in Python. "
            "Provide three progressive hints. "
            "Do not provide the complete solution."
        ),
    },
]

passed = 1

for index, test in enumerate(tests, start=2):

    print("\n" + "=" * 60)
    print(f"TEST {index}: {test['name']}")
    print("=" * 60)

    result = client.generate(test["prompt"])

    if result["success"]:

        print("Model:", result["model"])
        print("Response:", result["response"])
        print("Time:", result["response_time"], "seconds")
        print("Generated tokens:", result["generated_tokens"])
        print("Done reason:", result["done_reason"])

        passed += 1
        print("RESULT: PASSED")

    else:
        print("Error:", result["message"])
        print("RESULT: FAILED")

print("\n" + "=" * 60)
print(f"FINAL RESULT: {passed}/4 tests passed")
