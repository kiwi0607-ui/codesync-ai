
import { useState } from "react";

import {
  Sparkles,
  BrainCircuit,
  AlertCircle,
  AlertTriangle,
  Info,
  Lightbulb,
  CheckCircle2,
  LoaderCircle,
  Clock,
} from "lucide-react";

import "./SuggestionPanel.css";

function SuggestionCard({ issue, stale, onGoToLine }) {
  const [visibleHints, setVisibleHints] = useState(0);

  const hints = issue.progressive_hints || [];

  const SeverityIcon =
    issue.severity === "error"
      ? AlertCircle
      : issue.severity === "warning"
      ? AlertTriangle
      : Info;

  return (
    <div className={`cs-issue ${issue.severity}`}>

      <div className="cs-issue-heading">
        <SeverityIcon size={16} />

        <span>
          {issue.severity.toUpperCase()}
        </span>

        <button
          className="cs-line-button"
          disabled={stale}
          onClick={() => onGoToLine?.(issue.line)}
        >
          Line {issue.line}
        </button>
      </div>

      <h4>{issue.message}</h4>

      {hints.slice(0, visibleHints).map((hint) => (
        <div className="cs-hint" key={hint.level}>
          <strong>
            Hint {hint.level}: {hint.title}
          </strong>

          <p>{hint.hint}</p>
        </div>
      ))}

      {hints.length > 0 && (
        <button
          className="cs-hint-button"
          disabled={
            stale || visibleHints >= hints.length
          }
          onClick={() =>
            setVisibleHints((previous) =>
              Math.min(previous + 1, hints.length)
            )
          }
        >
          <Lightbulb size={15} />

          {visibleHints >= hints.length
            ? "All hints revealed"
            : `Reveal hint ${visibleHints + 1}`}
        </button>
      )}

    </div>
  );
}

export default function SuggestionPanel({
  onAnalyze,
  analysis,
  analyzing = false,
  error = "",
  stale = false,
  onGoToLine,
  autoAnalysis = false,
  autoAnalysisPaused = false,
  onToggleAutoAnalysis,
}) {
  const summary = analysis?.summary;
  const complexity = analysis?.complexity;
  const suggestions = analysis?.suggestions || [];
  const qualityScore = analysis?.quality_score;

  return (
    <aside className="suggestion-panel cs-analysis-panel">

      <div className="panel-heading assistant-heading">
        <Sparkles size={17} color="#a78bfa" />
        AI ASSISTANT
      </div>

      <div className="cs-auto-analysis">

  <div className="cs-auto-description">
    <strong>Auto Analysis</strong>

    <span>
      {autoAnalysisPaused
        ? "Paused after an error"
        : autoAnalysis
        ? "Real-time analysis enabled"
        : "Manual analysis mode"}
    </span>
  </div>

  <button
    type="button"
    role="switch"
    aria-label="Automatic code analysis"
    aria-checked={autoAnalysis}
    className={`cs-auto-toggle ${
      autoAnalysis ? "active" : ""
    }`}
    onClick={onToggleAutoAnalysis}
  >
    <span className="cs-toggle-knob" />
  </button>

</div>

{autoAnalysisPaused && autoAnalysis && (
  <div className="cs-stale">
    Automatic analysis paused. Click Analyze Code
    to retry.
  </div>
)}

      <button
        className="analyze-button"
        onClick={onAnalyze}
        disabled={analyzing}
      >
        {analyzing ? (
          <LoaderCircle
            size={18}
            className="cs-spinner"
          />
        ) : (
          <BrainCircuit size={18} />
        )}

        {analyzing
          ? "Analyzing Code..."
          : "Analyze Code"}
      </button>

      {error && (
        <div className="cs-error-message">
          <AlertCircle size={16} />
          {error}
        </div>
      )}

      {analyzing && (
        <div className="cs-card">
          <h4>Analyzing Python code...</h4>
          <p>
            Checking syntax, logic, quality
            and complexity.
          </p>
        </div>
      )}

      {!analysis && !analyzing && !error && (
        <>
          <div className="cs-card">
            <span className="cs-feature-label">
              READY TO ANALYZE
            </span>

            <h4>Intelligent Code Analysis</h4>

            <p>
              Detect syntax errors, logical issues
              and code quality problems.
            </p>
          </div>

          <div className="cs-card">
            <h4>Complexity Analysis</h4>
            <p>
              Estimate time and space complexity
              using Python AST analysis.
            </p>
          </div>

          <div className="cs-card">
            <h4>Progressive Hints</h4>
            <p>
              Receive step-by-step coding hints
              without revealing complete solutions.
            </p>
          </div>
        </>
      )}

      {analysis && (
        <div className="cs-results">

          {stale ? (
            <div className="cs-stale">
              <Clock size={16} />
              Code changed. Analyze again.
            </div>
          ) : (
            <div className="cs-success">
              <CheckCircle2 size={16} />

              {analysis.syntax_valid === false
                ? "Syntax check complete"
                : "Analysis complete"}
            </div>
          )}

          {summary && (
            <div className="cs-summary">

              <div className="cs-stat error">
                <strong>{summary.errors}</strong>
                <span>Errors</span>
              </div>

              <div className="cs-stat warning">
                <strong>{summary.warnings}</strong>
                <span>Warnings</span>
              </div>

              <div className="cs-stat info">
                <strong>{summary.information}</strong>
                <span>Info</span>
              </div>

            </div>
          )}

          {qualityScore != null && (
            <div className="cs-card">
              <h4>Code Quality</h4>

              <div className="cs-quality-score">
                {qualityScore}
                <span>/100</span>
              </div>

              <div className="cs-progress">
                <div
                  style={{
                    width: `${qualityScore}%`,
                    background:
                      qualityScore >= 80
                        ? "#22c55e"
                        : qualityScore >= 60
                        ? "#f59e0b"
                        : "#ef4444",
                  }}
                />
              </div>

              <p>Rule-based quality score</p>
            </div>
          )}

          {complexity && (
            <div className="cs-card">

              <h4>Complexity Analysis</h4>

              <p>Estimated Time Complexity</p>

              <strong className="cs-complexity">
                {complexity.time_complexity}
              </strong>

              <p>Estimated Space Complexity</p>

              <strong className="cs-complexity">
                {complexity.space_complexity}
              </strong>

              <p>AST-based heuristic estimation</p>

              {(complexity.suggestions || []).map(
                (hint, index) => (
                  <div className="cs-hint" key={index}>
                    {hint}
                  </div>
                )
              )}

            </div>
          )}

          <div className="cs-section-title">
            CODE SUGGESTIONS ({suggestions.length})
          </div>

          {suggestions.length === 0 && (
            <div className="cs-card">
              <CheckCircle2
                size={22}
                color="#4ade80"
              />

              <h4>No issues detected</h4>

              <p>
                Your code passed the current
                analysis rules.
              </p>
            </div>
          )}

          {suggestions.map((issue, index) => (
            <SuggestionCard
              key={issue.id || index}
              issue={issue}
              stale={stale}
              onGoToLine={onGoToLine}
            />
          ))}

          <div className="cs-engine-label">
            Powered by CodeSync Rule-Based Engine
          </div>

        </div>
      )}

    </aside>
  );
}
