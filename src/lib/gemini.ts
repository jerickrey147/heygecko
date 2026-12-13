import "server-only";

const model = () => process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
export const hasGemini = () => !!process.env.GEMINI_API_KEY;

/** One grounded text generation. Returns null on any failure so callers fall back to rules. */
export async function gemini(system: string, prompt: string, temperature = 0.4): Promise<string | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model()}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature, maxOutputTokens: 900 },
      }),
      signal: AbortSignal.timeout(20000),
    });
    if (!r.ok) return null;
    const j = await r.json();
    const t = j?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("").trim();
    return t || null;
  } catch { return null; }
}
