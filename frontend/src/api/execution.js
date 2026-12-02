
import api from "./client";

export async function executePythonCode(code, stdin = "") {
    const response = await api.post(
        "/execution/python",
        {
            code,
            stdin,
            language: "python",
        },
        {
            timeout: 45000,
        }
    );

    return response.data;
}
