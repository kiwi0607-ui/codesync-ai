
import api from "./client";

export async function getLLMHealth() {
    const response = await api.get("/llm/health", {
        timeout: 10000,
    });

    return response.data;
}

export async function getAIAssistance(
    code = "",
    question = "",
    mode = "debug",
    signal,
    execution = null
) {
    const payload = {
        code,
        question,
        mode,
        language: "python",
    };

    if (execution !== null) {
        payload.execution = execution;
    }

    const response = await api.post(
        "/llm/assist",
        payload,
        {
            timeout: 210000,
            signal,
        }
    );

    return response.data;
}
