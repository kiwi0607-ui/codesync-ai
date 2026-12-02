
from threading import BoundedSemaphore

from app.execution.docker_runner import DockerRunner
from app.execution.execution_config import ExecutionConfig


execution_slots = BoundedSemaphore(
    ExecutionConfig.MAX_CONCURRENT_EXECUTIONS
)


class ExecutionBusyError(Exception):
    pass


def execute_python_code(
    code: str,
    stdin: str = ""
) -> dict:

    acquired = execution_slots.acquire(
        blocking=False
    )

    if not acquired:
        raise ExecutionBusyError(
            "Execution engine is busy. Please try again."
        )

    try:
        runner = DockerRunner()

        return runner.execute(
            code=code,
            stdin=stdin
        )

    finally:
        execution_slots.release()

