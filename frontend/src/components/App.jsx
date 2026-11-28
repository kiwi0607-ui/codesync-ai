
import { useState, useEffect, useRef } from "react";

import Navbar from "./components/Navbar";
import Sidebar from "./components/Sidebar";
import CodeEditor from "./components/CodeEditor";
import SuggestionPanel from "./components/SuggestionPanel";
import Terminal from "./components/Terminal";

import "./App.css";

const INITIAL_CODE = `# Welcome to CodeSync AI

def find_max(numbers):
    maximum = numbers[0]

    for num in numbers:
        if num > maximum:
            maximum = num

    return maximum

print(find_max([4, 9, 2, 7]))
`;

export default function App() {
  const [code, setCode] = useState(INITIAL_CODE);
  const [theme, setTheme] = useState("vs-dark");
  const [fontSize, setFontSize] = useState(15);
  const [connected, setConnected] = useState(false);

  const [logs, setLogs] = useState([
    "[SYSTEM] CodeSync AI initialized.",
    "[SYSTEM] Python workspace ready.",
  ]);

  const editorRef = useRef(null);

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
      addLog("Unable to connect to FastAPI backend.");
    }
  }

  useEffect(() => {
    checkBackend();
  }, []);

  function handleEditorMount(editor) {
    editorRef.current = editor;
  }

  function handleRun() {
    addLog(
      "Secure code execution will be enabled in Phase 7."
    );
  }

  function handleAnalyze() {
    const currentCode =
      editorRef.current?.getValue() || code;

    addLog(
      `Analysis requested: ${currentCode.length} characters.`
    );

    addLog(
      "Python analysis engine will be enabled in Phase 5."
    );
  }

  return (
    <div className="app">
      <Navbar
        connected={connected}
        theme={theme}
        setTheme={setTheme}
        onRun={handleRun}
        onCheckBackend={checkBackend}
      />

      <main className="workspace">
        <Sidebar />

        <section className="editor-section">
          <div className="editor-toolbar">
            <span className="editor-tab">🐍 main.py</span>

            <div className="editor-settings">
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
              code={code}
              onChange={(value) => setCode(value ?? "")}
              onMount={handleEditorMount}
              theme={theme}
              fontSize={fontSize}
            />
          </div>

          <Terminal
            logs={logs}
            onClear={() => setLogs([])}
          />
        </section>

        <SuggestionPanel onAnalyze={handleAnalyze} />
      </main>

      <footer className="status-bar">
        <span>⑂ main</span>
        <span>CodeSync AI v1.0</span>

        <div className="status-right">
          <span>UTF-8</span>
          <span>Spaces: 4</span>
          <span>Python</span>
        </div>
      </footer>
    </div>
  );
}
