
import subprocess
import threading
import time
import uuid

from app.execution.execution_config import ExecutionConfig


class DockerRunner:

    def execute(self, code: str, stdin: str = "") -> dict:

        config = ExecutionConfig

        if not code.strip():
            raise ValueError("Python code cannot be empty.")

        if len(code) > config.MAX_CODE_LENGTH:
            raise ValueError("Code exceeds maximum length.")

        if len(stdin) > config.MAX_INPUT_LENGTH:
            raise ValueError("Input exceeds maximum length.")

        container_name = f"codesync-{uuid.uuid4().hex}"

        command = [
            "docker", "run",
            "--rm",
            "-i",
            "--name", container_name,
            "--pull", "never",
            "--network", "none",
            "--memory", config.MEMORY_LIMIT,
            "--memory-swap", config.MEMORY_LIMIT,
            "--cpus", config.CPU_LIMIT,
            "--pids-limit", str(config.PIDS_LIMIT),
            "--read-only",
            "--cap-drop", "ALL",
            "--security-opt", "no-new-privileges",
            "--user", "65534:65534",
            "--log-driver", "none",
            config.DOCKER_IMAGE,
            "python", "-I", "-B", "-u", "-c", code,
        ]

        stdout = bytearray()
        stderr = bytearray()

        output_limit = threading.Event()
        output_lock = threading.Lock()

        start_time = time.monotonic()
        process = None

        def read_output(stream, destination):
            try:
                while True:
                    chunk = stream.read1(4096)

                    if not chunk:
                        break

                    with output_lock:
                        remaining = max(
                            0,
                            config.MAX_OUTPUT_LENGTH
                            - len(stdout)
                            - len(stderr)
                        )

                        destination.extend(chunk[:remaining])

                        if len(chunk) > remaining:
                            output_limit.set()

            except (OSError, ValueError):
                pass

        def write_input(stream):
            try:
                stream.write(stdin.encode("utf-8"))
                stream.flush()
            except (BrokenPipeError, OSError, ValueError):
                pass
            finally:
                stream.close()

        def make_result(status, exit_code=None, message=""):
            return {
                "success": status == "success",
                "status": status,
                "stdout": stdout.decode(
                    "utf-8", errors="replace"
                ),
                "stderr": stderr.decode(
                    "utf-8", errors="replace"
                ),
                "exit_code": exit_code,
                "execution_time": round(
                    time.monotonic() - start_time, 3
                ),
                "message": message,
            }

        try:
            process = subprocess.Popen(
                command,
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                shell=False,
            )

            threads = [
                threading.Thread(
                    target=read_output,
                    args=(process.stdout, stdout),
                    daemon=True,
                ),
                threading.Thread(
                    target=read_output,
                    args=(process.stderr, stderr),
                    daemon=True,
                ),
                threading.Thread(
                    target=write_input,
                    args=(process.stdin,),
                    daemon=True,
                ),
            ]

            for thread in threads:
                thread.start()

            status = None

            while process.poll() is None:

                if output_limit.is_set():
                    status = "output_limit"
                    break

                if (
                    time.monotonic() - start_time
                    >= config.TIMEOUT_SECONDS
                ):
                    status = "timeout"
                    break

                time.sleep(0.05)

            if status is not None:
                process.kill()
                process.wait(timeout=5)

            for thread in threads:
                thread.join(timeout=1)

            if output_limit.is_set():
                return make_result(
                    "output_limit",
                    message="Maximum output limit exceeded.",
                )

            if status == "timeout":
                return make_result(
                    "timeout",
                    message="Execution time limit exceeded.",
                )

            exit_code = process.returncode

            if exit_code == 0:
                return make_result(
                    "success",
                    exit_code,
                    "Program executed successfully.",
                )

            if exit_code in (125, 126, 127):
                return make_result(
                    "engine_error",
                    exit_code,
                    "Docker execution failed.",
                )

            return make_result(
                "runtime_error",
                exit_code,
                "Program finished with an error.",
            )

        except FileNotFoundError:
            return make_result(
                "engine_error",
                message="Docker CLI was not found.",
            )

        except (OSError, subprocess.SubprocessError):
            return make_result(
                "engine_error",
                message="Execution engine unavailable.",
            )

        finally:
            if process is not None:
                if process.poll() is None:
                    process.kill()

                    try:
                        process.wait(timeout=5)
                    except subprocess.TimeoutExpired:
                        pass

                try:
                    subprocess.run(
                        [
                            "docker", "rm", "-f",
                            container_name
                        ],
                        stdout=subprocess.DEVNULL,
                        stderr=subprocess.DEVNULL,
                        timeout=config.DOCKER_COMMAND_TIMEOUT,
                        shell=False,
                    )
                except (
                    OSError,
                    subprocess.SubprocessError
                ):
                    pass
