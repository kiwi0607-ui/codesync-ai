
import { useEffect, useRef } from "react";

export default function useAutoAnalysis({
  editor,
  enabled,
  synced,
  connected,
  analyzing,
  roomId,
  analyzedCode,
  onAnalyze,
  delay = 1500,
}) {
  const callbackRef = useRef(onAnalyze);

  useEffect(() => {
    callbackRef.current = onAnalyze;
  }, [onAnalyze]);

  useEffect(() => {
    if (
      !editor ||
      !enabled ||
      !synced ||
      !connected ||
      analyzing
    ) {
      return;
    }

    let timer = null;

    function scheduleAnalysis() {
      clearTimeout(timer);

      const code = editor.getValue();

      if (
        !code.trim() ||
        code.length > 20000 ||
        code === analyzedCode
      ) {
        return;
      }

      timer = setTimeout(() => {
        if (editor.getValue() === code) {
          callbackRef.current();
        }
      }, delay);
    }

    const subscription =
      editor.onDidChangeModelContent(
        scheduleAnalysis
      );

    scheduleAnalysis();

    return () => {
      clearTimeout(timer);
      subscription.dispose();
    };

  }, [
    editor,
    enabled,
    synced,
    connected,
    analyzing,
    roomId,
    analyzedCode,
    delay,
  ]);
}
