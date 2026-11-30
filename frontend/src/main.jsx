import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import * as monaco from "monaco-editor";
import { loader } from "@monaco-editor/react";

import EditorWorker from "monaco-editor/esm/vs/editor/editor.worker?worker";

import "./index.css";
import App from "./App.jsx";

self.MonacoEnvironment = {
  getWorker() {
    return new EditorWorker();
  },
};

loader.config({ monaco });

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);