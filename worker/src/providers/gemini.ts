import { QuotaError, type GenerateInput, type GenerateResult, type Provider } from "./types";

// Gemini API (generateContent, REST). Free tier: no cost, but Google may use inputs to improve its products,
// which the page states in its privacy note.
export function gemini(apiKey: string, model: string): Provider {
  return {
    async generate({ system, user, history }: GenerateInput): Promise<GenerateResult> {
      const contents = [
        ...history.flatMap((t) => [
          { role: "user", parts: [{ text: `<question>\n${t.q}\n</question>` }] },
          { role: "model", parts: [{ text: t.a }] },
        ]),
        { role: "user", parts: [{ text: user }] },
      ];
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents,
          generationConfig: { maxOutputTokens: 1200, temperature: 0.1 },
        }),
      });
      if (res.status === 429 || res.status === 403) throw new QuotaError(`gemini ${res.status}`);
      if (!res.ok) throw new Error(`gemini ${res.status}`);
      const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
      const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
      return { text, usd: 0 };
    },
  };
}
