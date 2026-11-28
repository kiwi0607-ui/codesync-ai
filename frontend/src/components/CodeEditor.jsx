
import Editor from "@monaco-editor/react";

export default function CodeEditor({
  code,
  onChange,
  onMount,
  fontSize = 15,
  theme = "vs-dark",
  collaborative = false,
}) {
  return (
    <Editor
      height="100%"
      language="python"
      theme={theme}
      value={collaborative ? undefined : code}
      onChange={collaborative ? undefined : onChange}
      onMount={onMount}
      loading={<div>Loading CodeSync Editor...</div>}
      options={{
        fontSize,
        fontFamily: "Consolas, monospace",
        fontLigatures: true,
        minimap: { enabled: true },
        automaticLayout: true,
        scrollBeyondLastLine: false,
        wordWrap: "on",
        lineNumbers: "on",
        tabSize: 4,
        insertSpaces: true,
        formatOnPaste: true,
        autoClosingBrackets: "always",
        autoClosingQuotes: "always",
        bracketPairColorization: {
          enabled: true,
        },
        padding: {
          top: 16,
          bottom: 16,
        },
        cursorBlinking: "smooth",
        smoothScrolling: true,
        renderLineHighlight: "all",
        folding: true,
        glyphMargin: true,
      }}
    />
  );
}
