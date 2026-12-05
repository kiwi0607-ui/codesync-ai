import json
import time
import urllib.request

OLLAMA_URL = "http://127.0.0.1:11434/api/generate"
MODEL = "qwen2.5-coder:3b"

TEST_CASES = [
    {
        "name": "Simple Explanation",
        "prompt": "Explain a Python for loop in 50 words."
    },
    {
        "name": "Runtime Debugging",
        "prompt": (
            "Analyze this Python code:\n"
            "a = 10\n"
            "b = 0\n"
            "print(a / b)\n"
            "Explain the error and provide three short "
            "debugging hints without giving the full solution."
        )
    },
    {
        "name": "Complexity Analysis",
        "prompt": (
            "Analyze the time complexity of this code:\n"
            "for i in range(n):\n"
            "    for j in range(n):\n"
            "        print(i, j)\n"
            "Explain your answer briefly."
        )
    }
]


def benchmark(test):
    payload = {
        "model": MODEL,
        "prompt": test["prompt"],
        "stream": False,
        "keep_alive": "5m",
        "options": {
            "temperature": 0.2,
            "num_predict": 512,
            "num_ctx": 4096
        }
    }

    request = urllib.request.Request(
        OLLAMA_URL,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST"
    )

    start = time.perf_counter()

    try:
        with urllib.request.urlopen(
            request, timeout=180
        ) as response:
            result = json.loads(response.read())

        elapsed = time.perf_counter() - start

        tokens = result.get("eval_count", 0)
        eval_time = result.get("eval_duration", 0) / 1e9
        load_time = result.get("load_duration", 0) / 1e9
        prompt_time = (
            result.get("prompt_eval_duration", 0) / 1e9
        )

        speed = tokens / eval_time if eval_time > 0 else 0

        print("\n" + "=" * 55)
        print("TEST:", test["name"])
        print("=" * 55)

        print(f"Response Time: {elapsed:.2f} seconds")
        print(f"Model Load Time: {load_time:.2f} seconds")
        print(f"Prompt Processing: {prompt_time:.2f} seconds")
        print(f"Generation Time: {eval_time:.2f} seconds")
        print(f"Generated Tokens: {tokens}")
        print(f"Generation Speed: {speed:.2f} tokens/sec")
        print(f"Completion Reason: {result.get('done_reason')}")

        print("\nAI RESPONSE:")
        print(result.get("response", ""))

        return elapsed

    except Exception as error:
        print(f"Benchmark failed: {error}")
        return None


def main():
    print("CodeSync AI - LLM Performance Benchmark")
    print(f"Model: {MODEL}")

    results = []

    for test in TEST_CASES:
        elapsed = benchmark(test)

        if elapsed is not None:
            results.append(elapsed)

    print("\n" + "=" * 55)
    print("BENCHMARK SUMMARY")
    print("=" * 55)

    print(f"Successful Tests: {len(results)}/{len(TEST_CASES)}")

    if results:
        print(
            f"Average Response Time: "
            f"{sum(results) / len(results):.2f} seconds"
        )
        print(f"Fastest Response: {min(results):.2f} seconds")
        print(f"Slowest Response: {max(results):.2f} seconds")


if __name__ == "__main__":
    main()