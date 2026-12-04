
import { useState } from "react";

import {
    TerminalSquare,
    Trash2,
    LoaderCircle,
    CheckCircle2,
    AlertCircle,
    Clock,
    Sparkles,
} from "lucide-react";

import "./Terminal.css";

export default function Terminal({
    logs = [],
    onClear,
    running = false,
    stdin = "",
    setStdin,
    executionResult,
    onDebugWithAI,
    canDebugWithAI = false,
}) {
    const [activeTab, setActiveTab] = useState("output");

    const statusLabels = {
        success: "Execution successful",
        runtime_error: "Runtime error",
        timeout: "Time limit exceeded",
        output_limit: "Output limit exceeded",
        engine_error: "Execution engine error",
    };

    return (
        <section className="terminal">

            <div className="terminal-header">

                <div className="terminal-tabs">

                    <button
                        className={
                            activeTab === "output"
                                ? "terminal-tab active"
                                : "terminal-tab"
                        }
                        onClick={() => setActiveTab("output")}
                    >
                        <TerminalSquare size={15} />
                        OUTPUT
                    </button>

                    <button
                        className={
                            activeTab === "input"
                                ? "terminal-tab active"
                                : "terminal-tab"
                        }
                        onClick={() => setActiveTab("input")}
                    >
                        INPUT
                    </button>

                    <button
                        className={
                            activeTab === "logs"
                                ? "terminal-tab active"
                                : "terminal-tab"
                        }
                        onClick={() => setActiveTab("logs")}
                    >
                        LOGS
                    </button>

                </div>

                <button
                    className="icon-button"
                    title="Clear output"
                    onClick={onClear}
                    disabled={running}
                >
                    <Trash2 size={15} />
                </button>

            </div>

            <div className="terminal-content">

                {activeTab === "input" && (
                    <div className="execution-input">

                        <label htmlFor="python-stdin">
                            Standard Input (stdin)
                        </label>

                        <textarea
                            id="python-stdin"
                            value={stdin}
                            onChange={(event) =>
                                setStdin(event.target.value)
                            }
                            placeholder="Enter input values, one per line..."
                            maxLength={10000}
                            disabled={running}
                            spellCheck={false}
                        />

                        <small>
                            {stdin.length}/10000 characters
                        </small>

                    </div>
                )}

                {activeTab === "logs" && (
                    <div>
                        {logs.map((log, index) => (
                            <div
                                className="log-line"
                                key={index}
                            >
                                {log}
                            </div>
                        ))}
                    </div>
                )}

                {activeTab === "output" && (
                    <div className="execution-output">

                        {running && (
                            <div className="execution-loading">
                                <LoaderCircle
                                    size={16}
                                    className="execution-spinner"
                                />
                                Executing Python program...
                            </div>
                        )}

                        {!running && !executionResult && (
                            <div className="execution-placeholder">
                                Click Run Code to execute
                                your Python program.
                            </div>
                        )}

                        {executionResult && (
                            <>
                                <div
                                    className={
                                        executionResult.success
                                            ? "execution-status success"
                                            : "execution-status error"
                                    }
                                >
                                    {executionResult.success ? (
                                        <CheckCircle2 size={16} />
                                    ) : (
                                        <AlertCircle size={16} />
                                    )}

                                    {statusLabels[
                                        executionResult.status
                                    ] || executionResult.status}
                                </div>

                                {executionResult.stdout && (
                                    <pre className="execution-stdout">
                                        {executionResult.stdout}
                                    </pre>
                                )}

                                {executionResult.stderr && (
                                    <pre className="execution-stderr">
                                        {executionResult.stderr}
                                    </pre>
                                )}

                                {!executionResult.stdout &&
                                    !executionResult.stderr && (
                                        <div className="execution-placeholder">
                                            {executionResult.success
                                                ? "Program produced no output."
                                                : executionResult.message}
                                        </div>
                                    )}

                                <div className="execution-metrics">

                                    {executionResult.execution_time != null && (
                                        <span>
                                            <Clock size={13} />
                                            {executionResult.execution_time}s
                                        </span>
                                    )}

                                    <span>
                                        Exit code:{" "}
                                        {executionResult.exit_code ?? "N/A"}
                                    </span>

                                </div>

                                {/* Context-aware AI debugging */}

                                {executionResult.status === "runtime_error" && (
                                    <div className="debug-ai-container">

                                        <button
                                            type="button"
                                            className="debug-ai-button"
                                            onClick={onDebugWithAI}
                                            disabled={
                                                !canDebugWithAI ||
                                                running ||
                                                typeof onDebugWithAI !== "function"
                                            }
                                        >
                                            <Sparkles size={16} />
                                            Debug with AI
                                        </button>

                                        <small className="debug-ai-description">
                                            Get intelligent debugging hints
                                            based on your code and runtime error.
                                        </small>

                                    </div>
                                )}

                            </>
                        )}

                    </div>
                )}

            </div>
        </section>
    );
}
