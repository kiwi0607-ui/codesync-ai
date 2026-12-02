
import ast


class SyntaxChecker:

    def generate_hint(self, message: str) -> str:
        message = message.lower()

        if "expected ':'" in message:
            return (
                "Check whether a colon is missing "
                "after a function, loop, or condition."
            )

        if "was never closed" in message:
            return (
                "Check for an unclosed parenthesis, "
                "bracket, or brace."
            )

        if "unmatched" in message:
            return (
                "Check whether your opening and "
                "closing brackets match."
            )

        if "unterminated string" in message:
            return (
                "Check whether your string has "
                "matching quotation marks."
            )

        if "expected an indented block" in message:
            return (
                "Indent the statements inside "
                "your function, loop, or condition."
            )

        if "unexpected indent" in message:
            return (
                "Remove unnecessary indentation "
                "from this line."
            )

        if "inconsistent use of tabs and spaces" in message:
            return (
                "Use consistent indentation. "
                "Prefer four spaces per indentation level."
            )

        if "outside function" in message:
            return (
                "Check whether this statement "
                "belongs inside a function."
            )

        if "outside loop" in message or "not properly in loop" in message:
            return (
                "Check whether this statement "
                "belongs inside a loop."
            )

        return (
            "Review the highlighted line and nearby "
            "statements for incorrect Python syntax."
        )

    def check(self, code: str) -> dict:

        try:
            tree = ast.parse(code)

            # Validate additional syntax and scope rules.
            # Compiling does not execute the code.
            compile(tree, "<codesync>", "exec")

            return {
                "valid": True,
                "errors": [],
                "message": "No syntax errors detected."
            }

        except SyntaxError as error:

            return {
                "valid": False,
                "errors": [
                    {
                        "type": type(error).__name__,
                        "severity": "error",
                        "message": error.msg,
                        "line": error.lineno or 1,
                        "column": error.offset or 1,
                        "end_line": (
                            error.end_lineno
                            or error.lineno
                            or 1
                        ),
                        "end_column": error.end_offset,
                        "hint": self.generate_hint(error.msg)
                    }
                ],
                "message": "Syntax error detected."
            }
