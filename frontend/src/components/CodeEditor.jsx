
import Editor, { loader } from "@monaco-editor/react";
import * as monaco from "monaco-editor";

// Use the locally installed Monaco instance.
loader.config({ monaco });

export default function CodeEditor({
  code,
  onChange,
  onMount,
  fontSize = 15,
  theme = "vs-dark",
  collaborative = false,
}) {
  function handleEditorMount(editor) {
    console.log("Monaco editor mounted:", editor.getModel());

    if (onMount) {
      onMount(editor);
    }
  }

  return (
    <Editor
      height="100%"
      defaultLanguage="python"
      defaultValue={collaborative ? "" : code}
      theme={theme}
      value={collaborative ? undefined : code}
      onChange={collaborative ? undefined : onChange}
      onMount={handleEditorMount}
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
