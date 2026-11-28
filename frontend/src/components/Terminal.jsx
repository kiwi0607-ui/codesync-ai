
import { TerminalSquare, Trash2 } from "lucide-react";

export default function Terminal({ logs, onClear }) {
  return (
    <section className="terminal">
      <div className="terminal-header">
        <div className="terminal-title">
          <TerminalSquare size={16} />
          OUTPUT
        </div>

        <button
          className="icon-button"
          title="Clear output"
          onClick={onClear}
        >
          <Trash2 size={15} />
        </button>
      </div>

      <div className="terminal-content">
        {logs.map((log, index) => (
          <div className="log-line" key={index}>
            {log}
          </div>
        ))}
      </div>
    </section>
  );
}

