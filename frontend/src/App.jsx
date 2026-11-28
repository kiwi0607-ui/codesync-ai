
import { useState } from "react";
import Editor from "@monaco-editor/react";
import {
  Code2,
  Users,
  Lightbulb,
  Play,
  Save,
  Terminal,
  Sparkles,
  CircleDot,
} from "lucide-react";
import "./App.css";

const starterCode = `def find_max(numbers):
    maximum = 0

    for number in numbers:
        if number > maximum:
            maximum = number

    return maximum


numbers = [-10, -5, -2]
print(find_max(numbers))`;

function App() {
  const [code, setCode] = useState(starterCode);
  const [output, setOutput] = useState(
    "Your program output will appear here."
  );
  const [backendStatus, setBackendStatus] = useState("Checking...");

  async function checkBackend() {
    try {
      const response = await fetch("http://localhost:8000/health");
      const data = await response.json();

      setBackendStatus(data.status);
    } catch {
      setBackendStatus("Disconnected");
    }
  }

  async function analyzeCode() {
    setOutput("Code analysis will be connected in Phase 5.");
  }

  return (
    <div className="app">
      <header className="navbar">
        <div className="brand">
          <Code2 size={25} />
          <span>CodeSync <b>AI</b></span>
        </div>

        <div className="room-info">
          <CircleDot size={13} />
          <span>Room: DEMO-001</span>
          <span className="online">● Online</span>
        </div>

        <div className="nav-actions">
          <button className="secondary-btn" onClick={checkBackend}>
            Check Backend
          </button>
          <button className="save-btn">
            <Save size={15} /> Save
          </button>
        </div>
      </header>

      <main className="workspace">
        <aside className="sidebar">
          <div className="side-heading">WORKSPACE</div>

          <div className="side-item active">
            <Code2 size={17} /> Code Editor
          </div>

          <div className="side-item">
            <Users size={17} /> Collaborators
          </div>

          <div className="side-item">
            <Lightbulb size={17} /> AI Suggestions
          </div>

          <div className="sidebar-bottom">
            <span>BACKEND STATUS</span>
            <strong>{backendStatus}</strong>
          </div>
        </aside>

        <section className="editor-section">
          <div className="editor-toolbar">
            <span>main.py</span>
            <span className="language">Python</span>
            <button className="run-btn" onClick={analyzeCode}>
              <Play size={14} /> Analyze
            </button>
          </div>

          <div className="editor">
            <Editor
              height="100%"
              language="python"
              theme="vs-dark"
              value={code}
              onChange={(value) => setCode(value || "")}
              options={{
                minimap: { enabled: false },
                fontSize: 15,
                automaticLayout: true,
                scrollBeyondLastLine: false,
                padding: { top: 18 },
                wordWrap: "on",
              }}
            />
          </div>

          <div className="terminal">
            <div className="terminal-heading">
              <Terminal size={16} /> OUTPUT
            </div>
            <pre>{output}</pre>
          </div>
        </section>

        <aside className="suggestion-panel">
          <div className="suggestion-title">
            <Sparkles size={19} />
            <h3>AI Mentor</h3>
          </div>

          <p className="muted">
            Your intelligent coding companion.
          </p>

          <div className="hint-card">
            <span className="hint-label">LEARNING HINT</span>
            <h4>Think about edge cases</h4>
            <p>
              What happens when all the numbers in your list are negative?
              Does your initial maximum value handle that situation?
            </p>
          </div>

          <div className="hint-card">
            <span className="hint-label">OPTIMIZATION</span>
            <h4>Initialization strategy</h4>
            <p>
              Consider how you can initialize your maximum using the
              actual input rather than a fixed number.
            </p>
          </div>

          <div className="mentor-footer">
            <Lightbulb size={16} />
            <span>Hints, not complete solutions.</span>
          </div>
        </aside>
      </main>
    </div>
  );
}

export default App;
