import useSaveStatus from "./hooks/useSaveStatus";
import SaveStatus from "./components/SaveStatus";
import RoomManager from "./components/RoomManager";
import { Users } from "lucide-react";
import { useAuth } from "./context/AuthContext";
import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";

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

  // Use the authenticated user's username
  const [username, setUsername] = useState(
    user?.username || "Developer"
  );

  const [logs, setLogs] = useState([
    "[SYSTEM] CodeSync AI initialized.",
    "[SYSTEM] Collaborative workspace ready.",
  ]);

  const { status, users, synced } = useCollaboration(
    editor,
    roomId,
    username
  );

  const saveStatus = useSaveStatus(
    roomId,
    status,
    synced
  );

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

  function handleJoin(newRoom, newUsername) {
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

  function handleRun() {
    addLog(
      "Secure code execution will be enabled in Phase 7."
    );
  }

  function handleAnalyze() {
    const code = editor?.getValue() ?? "";

    addLog(
      `Analysis requested: ${code.length} characters.`
    );

    addLog(
      "AI analysis will be enabled in Phase 5."
    );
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

              {/* Dashboard navigation button */}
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
            onClear={() => setLogs([])}
          />
        </section>

        <SuggestionPanel onAnalyze={handleAnalyze} />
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