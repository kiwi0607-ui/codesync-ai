
import { useEffect } from "react";
import * as monaco from "monaco-editor";

const MARKER_OWNER = "codesync-ai";

function getSeverity(severity) {
  switch (severity) {
    case "error":
      return monaco.MarkerSeverity.Error;

    case "warning":
      return monaco.MarkerSeverity.Warning;

    case "info":
      return monaco.MarkerSeverity.Info;

    default:
      return monaco.MarkerSeverity.Hint;
  }
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(value, max));
}

function createMarker(issue, model) {
  const lineCount = model.getLineCount();

  const startLineNumber = clamp(
    Math.trunc(Number(issue.line) || 1),
    1,
    lineCount
  );

  const startColumn = clamp(
    Math.trunc(Number(issue.column) || 1),
    1,
    model.getLineMaxColumn(startLineNumber)
  );

  const endLineNumber = clamp(
    Math.trunc(
      Number(issue.end_line) || startLineNumber
    ),
    startLineNumber,
    lineCount
  );

  const endColumn = clamp(
    Math.trunc(Number(issue.end_column) ||
      model.getLineMaxColumn(endLineNumber)),
    endLineNumber === startLineNumber
      ? startColumn
      : 1,
    model.getLineMaxColumn(endLineNumber)
  );

  const message = [
    issue.message || "Code issue detected.",
    issue.hint ? `Hint: ${issue.hint}` : ""
  ]
    .filter(Boolean)
    .join("\n\n");

  return {
    severity: getSeverity(issue.severity),

    message,

    startLineNumber,
    startColumn,
    endLineNumber,
    endColumn,

    source: "CodeSync AI",

    code: String(
      issue.rule || issue.type || "ANALYSIS"
    )
  };
}

export default function useCodeDiagnostics(
  editor,
  analysis,
  stale,
  analyzing
) {
  useEffect(() => {
    if (!editor) return;

    const model = editor.getModel();

    if (!model || model.isDisposed()) return;

    function clearMarkers() {
      if (!model.isDisposed()) {
        monaco.editor.setModelMarkers(
          model,
          MARKER_OWNER,
          []
        );
      }
    }

    clearMarkers();

    if (!analysis || stale || analyzing) {
      return;
    }

    const suggestions = analysis.suggestions || [];

    const markers = suggestions.map((issue) =>
      createMarker(issue, model)
    );

    monaco.editor.setModelMarkers(
      model,
      MARKER_OWNER,
      markers
    );

    // Remove outdated markers immediately after editing.
    const subscription =
      editor.onDidChangeModelContent(() => {
        clearMarkers();
      });

    return () => {
      subscription.dispose();
      clearMarkers();
    };

  }, [editor, analysis, stale, analyzing]);
}
