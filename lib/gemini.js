// AI helper. Tries Groq first (free, fast), then Gemini (free) as a backup.
// Returns null if both fail or the time budget runs out, so a page never hangs.
// (File keeps the old name so other files do not need to change.)

const GROQ_MODELS = [
  process.env.GROQ_MODEL,
  "llama-3.3-70b-versatile",
  "openai/gpt-oss-120b",
  "llama-3.1-8b-instant",
].filter(Boolean);

const GEMINI_MODELS = [
  process.env.GEMINI_MODEL,
  "gemini-3.8-flash",
  "gemini-3.7-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash-lite",
].filter(Boolean);

async function callGroq(system, userText, maxTokens, timeLeft) {
  const key = process.env.GROQ_API_KEY;
  if (!key) return null;
  for (const model of GROQ_MODELS) {
    const left = timeLeft();
    if (left < 1200) break;
    try {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: system },
            { role: "user", content: userText },
          ],
          temperature: 0.3,
          max_tokens: maxTokens,
        }),
        signal: AbortSignal.timeout(Math.min(left, 8000)),
      });
      if (!res.ok) continue; // rate limit or unknown model: try the next one
      const json = await res.json();
      const text = (json.choices?.[0]?.message?.content || "").trim();
      if (text) return text;
    } catch (e) {
      // timed out or failed: try the next model
    }
  }
  return null;
}

async function callGemini(system, userText, maxTokens, timeLeft) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const body = {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts: [{ text: userText }] }],
    generationConfig: { temperature: 0.3, maxOutputTokens: maxTokens },
  };
  for (const model of GEMINI_MODELS) {
    const left = timeLeft();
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
      // try the next model
    }
  }
  return null;
}

export async function generateText(system, userText, maxTokens = 400, budgetMs = 5000) {
  const start = Date.now();
  const timeLeft = () => budgetMs - (Date.now() - start);
  const fromGroq = await callGroq(system, userText, maxTokens, timeLeft);
  if (fromGroq) return fromGroq;
  return await callGemini(system, userText, maxTokens, timeLeft);
}
