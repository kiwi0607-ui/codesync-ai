
import api from "./client";

export async function analyzePythonCode(code) {
  const response = await api.post("/analysis/python", {
    code,
    language: "python",
  });

  return response.data;
}
