// Small helper to call Gemini. Tries several models, returns null if all fail
// or if the time budget runs out. Never blocks a page for long.
const MODELS = [
  process.env.GEMINI_MODEL,
  "gemini-3.8-flash",
  "gemini-3.7-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash-lite",
].filter(Boolean);

export async function generateText(system, userText, maxTokens = 400, budgetMs = 5000) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const body = {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts: [{ text: userText }] }],
    generationConfig: { temperature: 0.4, maxOutputTokens: maxTokens },
  };
  const start = Date.now();
  for (const model of MODELS) {
    const left = budgetMs - (Date.now() - start);
    if (left < 1200) break;
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(left),
        }
      );
      if (!res.ok) continue;
      const json = await res.json();
      const text = (json.candidates?.[0]?.content?.parts || [])
        .map((p) => p.text || "")
        .join("")
        .trim();
      if (text) return text;
    } catch (e) {
      // timed out or failed: try the next model if there is time left
    }
  }
  return null;
}
