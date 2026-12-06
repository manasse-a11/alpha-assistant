type GeminiInput = Record<string, any>;

function imagePart(data: string, mimeType?: string) {
  const match = data.match(/^data:([^;]+);base64,(.+)$/s);
  return { mimeType: mimeType || match?.[1] || "application/octet-stream", data: match?.[2] || data };
}
function responseText(payload: any) {
  return (payload?.candidates?.[0]?.content?.parts || []).map((part: any) => part.text || "").join("").trim();
}

export async function runGemini(modelId: string, input: GeminiInput) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("Missing GEMINI_API_KEY. Add a Gemini API key in Vercel project settings.");
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  let contents: any[] = [];
  let systemInstruction: any;

  if (input.task === "query" && typeof input.image === "string") {
    contents = [{ role: "user", parts: [
      { text: String(input.question || "Describe this image accurately.") },
      { inlineData: imagePart(input.image) },
    ] }];
  } else if (modelId.includes("audio") && typeof input.audio === "string") {
    contents = [{ role: "user", parts: [
      { text: "Transcribe the speech in this audio accurately. Return only the spoken words." },
      { inlineData: { mimeType: input.mimeType || "audio/webm", data: input.audio } },
    ] }];
  } else {
    const messages = Array.isArray(input.messages) ? input.messages : [];
    const system = messages.find((message: any) => message.role === "system")?.content;
    if (system) systemInstruction = { parts: [{ text: String(system) }] };
    contents = messages.filter((message: any) => message.role !== "system").map((message: any) => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: String(message.content || "") }],
    }));
  }

  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent?key=" + encodeURIComponent(key),
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        contents,
        ...(systemInstruction ? { systemInstruction } : {}),
        generationConfig: { maxOutputTokens: Number(input.max_tokens || 1200), temperature: 0.5 },
      }),
      signal: AbortSignal.timeout(50_000),
    },
  );
  const payload = await response.json().catch(() => ({})) as any;
  if (!response.ok) {
    const message = String(payload?.error?.message || "Gemini request failed.");
    throw new Error("Gemini API (" + response.status + "): " + message.slice(0, 400));
  }
  const text = responseText(payload);
  if (!text) throw new Error("Gemini returned no text.");
  if (input.task === "query") return { answer: text };
  if (modelId.includes("audio")) return { text, word_count: text.split(/\s+/).filter(Boolean).length };
  return { response: text };
}
