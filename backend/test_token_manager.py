from app.llm.token_manager import TokenManager
from app.llm.prompt_builder import PromptBuilder


def test_empty_text():

    assert TokenManager.estimate_tokens("") == 0

    print("PASS: Empty text")


def test_normal_prompt():

    prompt = PromptBuilder.build(
        code="print('Hello World')",
        mode="explain",
    )

    result = TokenManager.inspect(prompt, "explain")

    assert result["fits_context"] is True

    print("PASS: Normal prompt")
    print(result)


def test_large_prompt():

    prompt = "x" * 30000

    result = TokenManager.inspect(prompt, "debug")

    assert result["fits_context"] is False

    print("PASS: Oversized prompt detected")


def test_mode_budgets():

    assert TokenManager.get_input_budget("chat") == 3648

    assert TokenManager.get_input_budget("debug") == 3456

    assert TokenManager.get_input_budget("hint") == 3328

    print("PASS: Mode-specific budgets")


def test_validation():

    try:

        TokenManager.validate("x" * 30000, "debug")

    except ValueError:

        print("PASS: Oversized prompt rejected")

        return

    raise AssertionError("Validation failed")


def test_runtime_context():

    prompt = PromptBuilder.build(
        code="print(10/0)",
        mode="debug",
        execution={
            "status": "runtime_error",
            "error_type": "ZeroDivisionError",
            "error_message": "division by zero",
            "line_number": 1,
        },
    )

    assert "execution_context" in prompt

    assert "ZeroDivisionError" in prompt

    assert TokenManager.inspect(
        prompt, "debug"
    )["fits_context"]

    print("PASS: Runtime context preserved")


if __name__ == "__main__":

    test_empty_text()
    test_normal_prompt()
    test_large_prompt()
    test_mode_budgets()
    test_validation()
    test_runtime_context()

    print("\nALL 6 TESTS PASSED")