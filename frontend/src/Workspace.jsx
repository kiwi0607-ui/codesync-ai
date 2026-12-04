import AIMentor from "./components/AIMentor";
import "./components/AssistantPanel.css";
import useAutoAnalysis from "./hooks/useAutoAnalysis";
import useCodeDiagnostics from "./hooks/useCodeDiagnostics";
import useSaveStatus from "./hooks/useSaveStatus";
import SaveStatus from "./components/SaveStatus";
import RoomManager from "./components/RoomManager";

import { Users } from "lucide-react";
import { useAuth } from "./context/AuthContext";
import { useNavigate } from "react-router-dom";
import { useState, useEffect, useRef } from "react";

import { analyzePythonCode } from "./api/analysis";
import { executePythonCode } from "./api/execution";

import Navbar from "./components/Navbar";
import Sidebar from "./components/Sidebar";
import CodeEditor from "./components/CodeEditor";
import SuggestionPanel from "./components/SuggestionPanel";
import Terminal from "./components/Terminal";
import CollaborationBar from "./components/CollaborationBar";
import RemoteCursorStyles from "./components/RemoteCursorStyles";

import useCollaboration from "./hooks/useCollaboration";

import "./App.css";

export default function Workspace() {
  const [showRoomManager, setShowRoomManager] = useState(false);
  const [editor, setEditor] = useState(null);
  const [theme, setTheme] = useState("vs-dark");
  const [fontSize, setFontSize] = useState(15);
  const [connected, setConnected] = useState(false);
  // Python execution states
  const [running, setRunning] = useState(false);
  const [stdin, setStdin] = useState("");
  const [executionResult, setExecutionResult] = useState(null);

  const [executionSnapshot, setExecutionSnapshot] = useState(null);
  const [executionStale, setExecutionStale] = useState(false);
  const [debugRequest, setDebugRequest] = useState(null);
  const debugRequestId = useRef(0);

  const executionPending = useRef(false);
  const executionRequestId = useRef(0);

  // AI analysis states
  const [analysis, setAnalysis] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState("");
  const [analyzedCode, setAnalyzedCode] = useState(null);
  const [analysisStale, setAnalysisStale] = useState(false);
  const [autoAnalysis, setAutoAnalysis] = useState(true);
  const [autoAnalysisPaused, setAutoAnalysisPaused] = useState(false);
  const [activeAssistant, setActiveAssistant] = useState("static");

  const analysisRequestId = useRef(0);
  const analysisPending = useRef(false);

  const { user } = useAuth();
  const navigate = useNavigate();

  const [roomId, setRoomId] = useState(() => {
    const params = new URLSearchParams(
      window.location.search
    );

    const room = params.get("room");

    return room && /^[A-Za-z0-9_-]{1,64}$/.test(room)
      ? room
      : "codesync-demo";
  });

  const [username, setUsername] = useState(
    user?.username || "Developer"
  );

  const [logs, setLogs] = useState([
    "[SYSTEM] CodeSync AI initialized.",
    "[SYSTEM] Collaborative workspace ready.",
  ]);

  // Real-time collaboration
  const { status, users, synced } = useCollaboration(
    editor,
    roomId,
    username
  );

  // PostgreSQL autosave status
  const saveStatus = useSaveStatus(
    roomId,
    status,
    synced
  );

  // Monaco inline diagnostics
  useCodeDiagnostics(
    editor,
    analysis,
    analysisStale,
    analyzing
  );

  useAutoAnalysis({
    editor,
    enabled: autoAnalysis && !autoAnalysisPaused,
    synced,
    connected: connected && status === "connected",
    analyzing,
    roomId,
    analyzedCode,
    onAnalyze: handleAnalyze,
    delay: 1500,
  });

  function addLog(message) {
    setLogs((previous) => [
      ...previous,
      `[${new Date().toLocaleTimeString()}] ${message}`,
    ]);
  }

  async function checkBackend() {
    try {
      const response = await fetch(
        "http://localhost:8000/health"
      );

      if (!response.ok) {
        throw new Error("Backend unavailable");
      }

      const data = await response.json();

      setConnected(data.status === "healthy");
      addLog(`Backend status: ${data.status}`);
    } catch {
      setConnected(false);
      addLog("FastAPI backend unavailable.");
    }
  }

  useEffect(() => {
    checkBackend();
  }, []);

  useEffect(() => {
    addLog(`Collaboration server: ${status}`);
  }, [status]);

  // Detect changes after analysis
  useEffect(() => {
    if (!editor) return;

    function checkStaleAnalysis() {
      setAnalysisStale(
        analyzedCode !== null &&
        editor.getValue() !== analyzedCode
      );
    }

    checkStaleAnalysis();

    const subscription =
      editor.onDidChangeModelContent(
        checkStaleAnalysis
      );

    return () => subscription.dispose();

  }, [editor, analyzedCode]);

  // Clear analysis when switching rooms
  useEffect(() => {
    analysisRequestId.current += 1;
    analysisPending.current = false;

    setAnalysis(null);
    setAnalysisError("");
    setAnalyzedCode(null);
    setAnalysisStale(false);
    setAnalyzing(false);

    return () => {
      analysisRequestId.current += 1;
      analysisPending.current = false;
    };

  }, [roomId, editor]);

  useEffect(() => {
    executionRequestId.current += 1;

    setExecutionResult(null);
    setExecutionSnapshot(null);
    setExecutionStale(false);
    setDebugRequest(null);
    setStdin("");
    setRunning(executionPending.current);

    return () => {
        executionRequestId.current += 1;
    };
  }, [roomId, editor]);

  // Compare the current collaborative document with the executed snapshot.
  useEffect(() => {
    if (!editor || !executionSnapshot) return;

    function checkStaleExecution() {
      const stale = editor.getValue() !== executionSnapshot.code;
      setExecutionStale(stale);
      if (stale) setDebugRequest(null);
    }

    checkStaleExecution();
    const subscription = editor.onDidChangeModelContent(checkStaleExecution);
    return () => subscription.dispose();
  }, [editor, executionSnapshot]);

  const canDebugWithAI = Boolean(
    editor && synced && status === "connected" && !running &&
    executionResult?.status === "runtime_error" &&
    executionSnapshot?.roomId === roomId &&
    executionSnapshot?.editor === editor &&
    executionSnapshot.code.length <= 6000 &&
    !executionStale && editor.getValue() === executionSnapshot.code
  );

  function handleDebugWithAI() {
    if (!canDebugWithAI || executionPending.current ||
        editor.getValue() !== executionSnapshot.code) {
      addLog("[AI] Run the current code again before debugging.");
      return;
    }

    setDebugRequest({
      id: ++debugRequestId.current,
      roomId,
      code: executionSnapshot.code,
      question: "Explain this runtime error and give me progressive debugging hints.",
      mode: "hint",
      execution: {
        status: executionResult.status,
        stdout: "",
        stderr: (executionResult.stderr || "").slice(-20000),
        exit_code: executionResult.exit_code ?? null,
        execution_time: executionResult.execution_time ?? null,
      },
    });
    setActiveAssistant("ai");
  }

  function handleJoin(newRoom, newUsername) {
    // Invalidate previous analysis requests
    analysisRequestId.current += 1;
    analysisPending.current = false;

    setAnalysis(null);
    setAnalysisError("");
    setAnalyzedCode(null);
    setAnalysisStale(false);
    setAnalyzing(false);

    if (newRoom !== roomId) {
      executionRequestId.current += 1;
      setExecutionResult(null);
      setExecutionSnapshot(null);
      setExecutionStale(false);
      setDebugRequest(null);
    }

    setRoomId(newRoom);
    setUsername(newUsername);

    const url = new URL(window.location.href);

    url.searchParams.set("room", newRoom);

    window.history.replaceState(
      window.history.state,
      "",
      url
    );

    addLog(`Joined room: ${newRoom}`);
  }

  
  async function handleRun() {
      if (executionPending.current) return;

      if (!editor) {
          addLog("[ERROR] Editor is not ready.");
          return;
      }

      if (!synced || status !== "connected") {
          addLog("[ERROR] Wait for the editor to synchronize.");
          return;
      }

      const code = editor.getValue();

      if (!code.trim()) {
          addLog("[ERROR] Enter Python code to execute.");
          return;
      }

      if (code.length > 20000) {
          addLog("[ERROR] Code exceeds the execution limit.");
          return;
      }

      if (stdin.length > 10000) {
          addLog("[ERROR] Standard input is too long.");
          return;
      }

      const requestId = ++executionRequestId.current;

      executionPending.current = true;

      setRunning(true);
      setExecutionResult(null);
      setExecutionSnapshot(null);
      setExecutionStale(false);
      setDebugRequest(null);

      addLog("[EXECUTION] Running Python program...");

      try {
          const result = await executePythonCode(code, stdin);

          if (requestId !== executionRequestId.current) {
              return;
          }

          setExecutionResult(result);
          setExecutionSnapshot({ code, roomId, editor });
          setExecutionStale(editor.getValue() !== code);

          if (result.status === "success") {
              addLog("[SUCCESS] Program executed successfully.");
          } else {
              addLog(`[EXECUTION] ${result.message}`);
          }

          addLog(
              `Execution time: ${result.execution_time} seconds`
          );

      } catch (error) {
          if (requestId !== executionRequestId.current) {
              return;
          }

          let message = "Unable to execute Python code.";

          if (error.response?.status === 401) {
              message = "Session expired. Please log in again.";
          } else if (error.response?.status === 429) {
              message = "Execution engine is busy. Try again.";
          } else if (
              typeof error.response?.data?.detail === "string"
          ) {
              message = error.response.data.detail;
          } else if (!error.response) {
              message = "Execution server unavailable or timed out.";
          }

          setExecutionResult({
              success: false,
              status: "engine_error",
              stdout: "",
              stderr: message,
              exit_code: null,
              execution_time: null,
              message,
          });

          addLog(`[ERROR] ${message}`);

      } finally {
          executionPending.current = false;

          // No new execution can start while executionPending is true.
          setRunning(false);
      }
  }


  // Intelligent code analysis
  async function handleAnalyze() {
    if (analysisPending.current) return;

    if (!editor || !synced || status !== "connected") {
      setAnalysisError(
        "Wait for the collaborative editor to synchronize."
      );
      return;
    }

    const code = editor.getValue();

    if (!code.trim()) {
      setAnalysisError(
        "Enter Python code to analyze."
      );
      return;
    }

    if (code.length > 20000) {
      setAnalysisError(
        "Code exceeds the 20,000-character analysis limit."
      );
      return;
    }

    const requestId = ++analysisRequestId.current;

    analysisPending.current = true;

    setAutoAnalysisPaused(false);
    setAnalyzing(true);
    setAnalysisError("");
    setAnalysis(null);
    setAnalyzedCode(null);
    setAnalysisStale(false);

    addLog(
      `Analyzing ${code.length} characters of Python code...`
    );

    try {
      const result = await analyzePythonCode(code);

      if (requestId !== analysisRequestId.current) {
        return;
      }

      setAnalysis(result);
      setAnalyzedCode(code);

      setAnalysisStale(
        editor.getValue() !== code
      );

      addLog("Code analysis completed.");

      const summary = result.summary;

      if (summary) {
        addLog(
          `Analysis: ${summary.errors} errors, ` +
          `${summary.warnings} warnings, ` +
          `${summary.information} informational issues.`
        );
      }

      if (result.complexity) {
        addLog(
          "Estimated time complexity: " +
          result.complexity.time_complexity
        );
      }

    } catch (error) {
      if (requestId !== analysisRequestId.current) {
        return;
      }

      let message =
        "Code analysis failed. Try again.";

      if (error.response?.status === 401) {
        message =
          "Session expired. Please log in again.";

      } else if (error.response?.status === 403) {
        message =
          "Authentication failed. Please log in again.";

      } else if (
        typeof error.response?.data?.detail === "string"
      ) {
        message = error.response.data.detail;

      } else if (!error.response) {
        message =
          "Unable to connect to the analysis server.";
      }

      setAnalysisError(message);
      setAutoAnalysisPaused(true);
      addLog(`Analysis failed: ${message}`);

    } finally {
      if (requestId === analysisRequestId.current) {
        analysisPending.current = false;
        setAnalyzing(false);
      }
    }
  }

  // Navigate to the detected issue
  function handleGoToLine(line) {
    if (!editor || analysisStale) return;

    if (editor.getValue() !== analyzedCode) return;

    const model = editor.getModel();

    if (!model) return;

    const targetLine = Math.max(
      1,
      Math.min(
        Math.trunc(Number(line) || 1),
        model.getLineCount()
      )
    );

    editor.revealLineInCenter(targetLine);

    editor.setPosition({
      lineNumber: targetLine,
      column: 1,
    });

    editor.focus();
  }

  return (
    <div className="app">

      {showRoomManager && (
        <RoomManager
          roomId={roomId}
          onClose={() => setShowRoomManager(false)}
        />
      )}

      <RemoteCursorStyles users={users} />

      <Navbar
        connected={connected}
        theme={theme}
        setTheme={setTheme}
        onRun={handleRun}
        onCheckBackend={checkBackend}
        running={running}
      />

      <CollaborationBar
        roomId={roomId}
        username={username}
        status={status}
        users={users}
        onJoin={handleJoin}
      />

      <main className="workspace">

        <Sidebar />

        <section className="editor-section">

          <div className="editor-toolbar">

            <span className="editor-tab">
              🐍 main.py
            </span>

            <div className="editor-settings">

              <SaveStatus status={saveStatus} />

              <button
                onClick={() => setShowRoomManager(true)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "7px",
                  background: "#29274d",
                  color: "#c7d2fe",
                  border: "1px solid #424078",
                  borderRadius: "6px",
                  padding: "7px 12px",
                  cursor: "pointer",
                }}
              >
                <Users size={16} />
                Members
              </button>

              <button
                onClick={() => navigate("/dashboard")}
                style={{
                  background: "#29274d",
                  color: "#c7d2fe",
                  border: "1px solid #424078",
                  borderRadius: "6px",
                  padding: "7px 12px",
                  cursor: "pointer",
                }}
              >
                ← Dashboard
              </button>

              <label>Font size</label>

              <select
                value={fontSize}
                onChange={(e) =>
                  setFontSize(Number(e.target.value))
                }
              >
                {[12, 14, 15, 16, 18, 20].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>

            </div>
          </div>

          <div className="editor-container">
            <CodeEditor
              collaborative={true}
              onMount={setEditor}
              theme={theme}
              fontSize={fontSize}
            />
          </div>

          <Terminal
            logs={logs}
            running={running}
            stdin={stdin}
            setStdin={setStdin}
            executionResult={executionResult}
            onDebugWithAI={handleDebugWithAI}
            canDebugWithAI={canDebugWithAI}
            onClear={() => {
                setLogs([]);
                setExecutionResult(null);
                setExecutionSnapshot(null);
                setExecutionStale(false);
                setDebugRequest(null);
            }}
          />

        </section>

        
<aside className="assistant-panel">

  <div className="assistant-tabs">

    <button
      className={
        activeAssistant === "static" ? "active" : ""
      }
      onClick={() => setActiveAssistant("static")}
    >
      Static Analysis
    </button>

    <button
      className={
        activeAssistant === "ai" ? "active" : ""
      }
      onClick={() => setActiveAssistant("ai")}
    >
      AI Mentor
    </button>

  </div>

  <div
    className="assistant-content"
    hidden={activeAssistant !== "static"}
  >
    <SuggestionPanel
      onAnalyze={handleAnalyze}
      analysis={analysis}
      analyzing={analyzing}
      error={analysisError}
      stale={analysisStale}
      onGoToLine={handleGoToLine}
      autoAnalysis={autoAnalysis}
      autoAnalysisPaused={autoAnalysisPaused}
      onToggleAutoAnalysis={() => {
        setAutoAnalysis((previous) => !previous);
        setAutoAnalysisPaused(false);
      }}
    />
  </div>

  <div
    className="assistant-content"
    hidden={activeAssistant !== "ai"}
  >
    <AIMentor
      key={roomId}
      editor={synced && status === "connected" ? editor : null}
      debugRequest={canDebugWithAI ? debugRequest : null}
      onClearDebugRequest={() => setDebugRequest(null)}
    />
  </div>

</aside>


      </main>

      <footer className="status-bar">

        <span>Room: {roomId}</span>

        <span>
          {synced
            ? "Document synchronized"
            : "Sync pending"}
        </span>

        <div className="status-right">
          <span>{users.length} online</span>
          <span>UTF-8</span>
          <span>Python</span>
        </div>

      </footer>

    </div>
  );
}
