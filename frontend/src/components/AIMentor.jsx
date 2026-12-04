
import { useState, useEffect, useRef } from "react";

import {
  BrainCircuit,
  Sparkles,
  Send,
  LoaderCircle,
  RefreshCw,
  AlertCircle,
  Lightbulb,
  Code2,
  Clock,
  Trash2,
} from "lucide-react";

import {
  getLLMHealth,
  getAIAssistance,
} from "../api/llm";

import "./AIMentor.css";

const MODES = [
  { id: "debug", label: "Debug" },
  { id: "explain", label: "Explain" },
  { id: "optimize", label: "Optimize" },
  { id: "complexity", label: "Complexity" },
  { id: "hint", label: "Hints" },
  { id: "review", label: "Review" },
  { id: "chat", label: "Chat" },
];

export default function AIMentor({ editor, debugRequest = null, onClearDebugRequest }) {
  const [mode, setMode] = useState("debug");
  const [question, setQuestion] = useState("");
  const [includeCode, setIncludeCode] = useState(true);

  const [health, setHealth] = useState("checking");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([]);
  const [error, setError] = useState("");

  const bottomRef = useRef(null);
  const pendingRef = useRef(false);
  const controllerRef = useRef(null);

  async function checkHealth() {
    setHealth("checking");

    try {
      const result = await getLLMHealth();

      setHealth(
        result.success ? "online" : "offline"
      );
    } catch {
      setHealth("offline");
    }
  }

  useEffect(() => {
    checkHealth();

    return () => {
      controllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  }, [messages, loading]);

  async function handleSend() {
    if (pendingRef.current) return;

    const runtime = debugRequest;
    if (runtime && (!editor || editor.getValue() !== runtime.code)) {
      setError("Code changed. Run it again before debugging.");
      onClearDebugRequest?.();
      return;
    }
    const requestMode = runtime ? "hint" : mode;
    const code = runtime ? runtime.code :
      includeCode && editor
        ? editor.getValue()
        : "";

    const currentQuestion = runtime ? runtime.question : question.trim();

    if (!code.trim() && !currentQuestion) {
      setError(
        "Enter a question or include your editor code."
      );
      return;
    }

    if (code.length > 6000) {
      setError(
        "Editor code exceeds the 6000-character AI limit."
      );
      return;
    }

    pendingRef.current = true;
    setLoading(true);
    setError("");

    const controller = new AbortController();
    controllerRef.current = controller;

    const requestId = crypto.randomUUID();

    setMessages((previous) => [
      ...previous,
      {
        id: requestId,
        role: "user",
        content:
          currentQuestion ||
          `Analyze my code using ${requestMode} mode.`,
        mode: requestMode,
        runtimeIncluded: Boolean(runtime),
        codeIncluded: Boolean(code.trim()),
      },
    ]);

    if (runtime) onClearDebugRequest?.();
    else setQuestion("");

    try {
      const result = await getAIAssistance(
        code,
        currentQuestion,
        requestMode,
        controller.signal,
        runtime?.execution ?? null
      );

      if (controller.signal.aborted) return;

      setMessages((previous) => [
        ...previous,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          result,
          visibleHints: 1,
        },
      ]);
    } catch (err) {
      if (controller.signal.aborted) return;

      const status = err.response?.status;
      const detail = err.response?.data?.detail;

      if (status === 401) {
        setError(
          "Your session has expired. Please log in again."
        );
      } else if (status === 429) {
        setError(
          "AI assistant is busy. Please try again."
        );
      } else if (typeof detail === "string") {
        setError(detail);
      } else if (err.code === "ECONNABORTED") {
        setError("AI response timed out.");
      } else {
        setError(
          "Unable to generate an AI response."
        );
      }
    } finally {
      if (controllerRef.current === controller) {
        pendingRef.current = false;
        setLoading(false);
        controllerRef.current = null;
      }
    }
  }

  function revealHint(messageId) {
    setMessages((previous) =>
      previous.map((message) =>
        message.id === messageId
          ? {
              ...message,
              visibleHints: Math.min(
                message.visibleHints + 1,
                message.result.hints.length
              ),
            }
          : message
      )
    );
  }

  function clearChat() {
    if (loading) return;

    setMessages([]);
    setError("");
    onClearDebugRequest?.();
  }

  return (
    <section className="ai-mentor">
      <header className="ai-mentor-header">
        <BrainCircuit size={24} />

        <div className="ai-mentor-heading">
          <h3>AI Mentor</h3>
          <span>Qwen2.5-Coder 3B</span>
        </div>

        <button
          className="ai-icon-button"
          onClick={checkHealth}
          title="Check AI connection"
          aria-label="Check AI connection"
        >
          <RefreshCw size={15} />
        </button>

        <button
          className="ai-icon-button"
          onClick={clearChat}
          disabled={loading}
          title="Clear chat"
          aria-label="Clear chat"
        >
          <Trash2 size={15} />
        </button>
      </header>

      <div className={`ai-health ${health}`}>
        <span className="ai-health-dot" />

        {health === "online"
          ? "Local AI online"
          : health === "checking"
          ? "Checking AI connection..."
          : "Local AI unavailable"}
      </div>

      <div className="ai-modes">
        {MODES.map((item) => (
          <button
            key={item.id}
            disabled={loading}
            className={
              (debugRequest ? "hint" : mode) === item.id ? "active" : ""
            }
            onClick={() => { onClearDebugRequest?.(); setMode(item.id); }}
          >
            {item.label}
          </button>
        ))}
      </div>

      <label className="ai-context">
        <Code2 size={16} />

        <span>Include editor code</span>

        <input
          type="checkbox"
          checked={Boolean(debugRequest) || includeCode}
          disabled={loading || Boolean(debugRequest)}
          onChange={(event) =>
            setIncludeCode(event.target.checked)
          }
        />
      </label>

      {debugRequest && (
        <div className="ai-context" style={{ display: "block", overflowWrap: "anywhere" }}>
          <strong>Runtime error attached</strong>
          <p>Send the executed code and error output to the local AI for progressive hints.</p>
          <pre style={{ whiteSpace: "pre-wrap", maxHeight: 100, overflow: "auto" }}>
            {debugRequest.execution.stderr}
          </pre>
          <button type="button" disabled={loading} onClick={onClearDebugRequest}>
            Remove runtime context
          </button>
        </div>
      )}
      <div className="ai-chat">
        {messages.length === 0 && (
          <div className="ai-welcome">
            <Sparkles size={32} />

            <h4>Your intelligent coding mentor</h4>

            <p>
              Ask questions, understand errors,
              improve algorithms and discover
              solutions through progressive hints.
            </p>

            <small>
              Your code is sent to the local AI
              service only when you submit a request.
            </small>
          </div>
        )}

        {messages.map((message) => (
          <div
            key={message.id}
            className={`ai-message ${message.role}`}
          >
            {message.role === "user" ? (
              <>
                <div className="ai-message-label">
                  You · {message.mode}
                </div>

                <p>{message.content}</p>

                {message.codeIncluded && (
                  <small>{message.runtimeIncluded ? "Editor and runtime context included" : "Editor context included"}</small>
                )}
              </>
            ) : (
              <>
                <div className="ai-message-label">
                  <Sparkles size={14} />
                  CodeSync AI
                </div>

                {message.result.status ===
                  "partial_success" && (
                  <div className="ai-fallback">
                    AI unavailable. Showing static
                    analysis instead.
                  </div>
                )}

                {message.result.ai_response && (
                  <div className="ai-response-text">
                    {message.result.ai_response}
                  </div>
                )}

                {message.result.problem && (
                  <p>{message.result.problem}</p>
                )}

                {!message.result.ai_available &&
                  message.result.static_analysis && (
                    <div className="ai-static-results">
                      {(
                        message.result.static_analysis
                          .suggestions || []
                      )
                        .slice(0, 5)
                        .map((issue, index) => (
                          <p key={index}>
                            Line {issue.line}:{" "}
                            {issue.message}
                          </p>
                        ))}

                      {!message.result.static_analysis
                        .suggestions?.length && (
                        <p>
                          No static issues detected.
                        </p>
                      )}
                    </div>
                  )}

                {message.result.hints
                  ?.slice(0, message.visibleHints)
                  .map((hint) => (
                    <div
                      className="ai-hint"
                      key={hint.level}
                    >
                      <div className="ai-hint-title">
                        <Lightbulb size={16} />
                        Level {hint.level} — {hint.title}
                      </div>

                      <p>{hint.hint}</p>
                    </div>
                  ))}

                {message.visibleHints <
                  (message.result.hints?.length || 0) && (
                  <button
                    className="ai-reveal-button"
                    onClick={() =>
                      revealHint(message.id)
                    }
                  >
                    Reveal next hint
                  </button>
                )}

                <div className="ai-message-footer">
                  <span>{message.result.engine}</span>

                  {message.result.response_time !=
                    null && (
                    <span>
                      <Clock size={12} />
                      {message.result.response_time}s
                    </span>
                  )}
                </div>
              </>
            )}
          </div>
        ))}

        {loading && (
          <div className="ai-loading">
            <LoaderCircle
              size={18}
              className="ai-spinner"
            />
            Analyzing your request...
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {error && (
        <div className="ai-error">
          <AlertCircle size={16} />
          {error}
        </div>
      )}

      <div className="ai-input-area">
        <textarea
          value={debugRequest ? debugRequest.question : question}
          maxLength={1000}
          disabled={loading || Boolean(debugRequest)}
          placeholder="Ask anything about your code..."
          onChange={(event) =>
            setQuestion(event.target.value)
          }
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              !event.shiftKey
            ) {
              event.preventDefault();
              handleSend();
            }
          }}
        />

        <button
          className="ai-send-button"
          disabled={loading}
          onClick={handleSend}
          aria-label="Send AI request"
        >
          {loading ? (
            <LoaderCircle
              size={18}
              className="ai-spinner"
            />
          ) : (
            <Send size={18} />
          )}
        </button>
      </div>

      <footer className="ai-footer">
        AI suggestions may contain errors.
        Verify before applying.
      </footer>
    </section>
  );
}
