
import { Sparkles, BrainCircuit } from "lucide-react";

export default function SuggestionPanel({ onAnalyze }) {
  return (
    <aside className="suggestion-panel">
      <div className="panel-heading assistant-heading">
        <Sparkles size={17} color="#a78bfa" />
        AI ASSISTANT
      </div>

      <button
        className="analyze-button"
        onClick={onAnalyze}
      >
        <BrainCircuit size={18} />
        Analyze Code
      </button>

      <div className="suggestion-card">
        <span className="feature-label">PLANNED FEATURE</span>
        <h4>Intelligent Code Analysis</h4>
        <p>
          Detect logical errors, identify edge cases,
          and receive personalized coding hints.
        </p>
      </div>

      <div className="suggestion-card">
        <h4>Complexity Analysis</h4>
        <p>
          Time and space complexity analysis will be
          powered by the Python analysis engine.
        </p>
      </div>

      <div className="suggestion-card">
        <h4>Progressive Hints</h4>
        <p>
          Learn to solve problems without revealing
          the complete solution immediately.
        </p>
      </div>
    </aside>
  );
}
