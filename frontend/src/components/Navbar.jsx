
import {
  Code2,
  Play,
  Sun,
  Moon,
  Wifi,
  WifiOff,
  Users,
} from "lucide-react";

export default function Navbar({
  connected,
  theme,
  setTheme,
  onRun,
  onCheckBackend,
}) {
  return (
    <header className="navbar">
      <div className="brand">
        <Code2 size={26} color="#818cf8" />
        <span>CodeSync <b>AI</b></span>
      </div>

      <div className="nav-actions">
        <button
          className="backend-status"
          onClick={onCheckBackend}
        >
          {connected ? (
            <Wifi size={16} color="#4ade80" />
          ) : (
            <WifiOff size={16} color="#f87171" />
          )}
          {connected ? "API Online" : "Check API"}
        </button>

        <button
          className="icon-button"
          title="Collaboration coming in Phase 3"
          disabled
        >
          <Users size={18} />
        </button>

        <button
          className="icon-button"
          title="Change editor theme"
          onClick={() =>
            setTheme(
              theme === "vs-dark" ? "light" : "vs-dark"
            )
          }
        >
          {theme === "vs-dark" ? (
            <Sun size={18} />
          ) : (
            <Moon size={18} />
          )}
        </button>

        <button className="run-button" onClick={onRun}>
          <Play size={16} />
          Run Code
        </button>
      </div>
    </header>
  );
}


