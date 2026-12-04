
import re


class ContextBuilder:

    MAX_OUTPUT_LENGTH = 2000

    SUPPORTED_STATUSES = {
        "success",
        "runtime_error",
        "timeout",
        "output_limit",
        "engine_error",
    }

    @classmethod
    def build(cls, execution: dict | None) -> dict | None:

        if execution is None:
            return None

        if not isinstance(execution, dict):
            raise ValueError("Invalid execution context.")

        status = execution.get("status")

        if status not in cls.SUPPORTED_STATUSES:
            raise ValueError("Invalid execution status.")

        stdout = execution.get("stdout") or ""
        stderr = execution.get("stderr") or ""

        if not isinstance(stdout, str):
            raise ValueError("Invalid standard output.")

        if not isinstance(stderr, str):
            raise ValueError("Invalid error output.")

        error_type = None
        error_message = None
        line_number = None

        if status == "runtime_error":

            error_type, error_message = cls.extract_error(
                stderr
            )

            line_number = cls.extract_line_number(
                stderr
            )

        return {
            "status": status,
            "stdout": stdout[:cls.MAX_OUTPUT_LENGTH],
            "stderr": stderr[-cls.MAX_OUTPUT_LENGTH:],
            "exit_code": execution.get("exit_code"),
            "execution_time": execution.get(
                "execution_time"
            ),
            "error_type": error_type,
            "error_message": error_message,
            "line_number": line_number,
            "output_truncated": (
                len(stdout) > cls.MAX_OUTPUT_LENGTH
                or len(stderr) > cls.MAX_OUTPUT_LENGTH
            ),
        }

    @staticmethod
    def extract_error(stderr: str):

        lines = stderr.strip().splitlines()

        for line in reversed(lines):

            match = re.match(
                r"^([A-Za-z_][\w.]*(?:Error|Exception))"
                r":\s*(.*)$",
                line.strip(),
            )

            if match:
                return match.group(1), match.group(2)

        return None, None

    @staticmethod
    def extract_line_number(stderr: str):

        matches = re.findall(
            r'File "<string>", line (\d+)',
            stderr,
        )

        if matches:
            return int(matches[-1])

        return None
