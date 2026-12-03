import Anthropic from "@anthropic-ai/sdk";
import { QuotaError, type GenerateInput, type GenerateResult, type Provider } from "./types";

// Claude Sonnet 5.5: $2 per million input tokens, $10 per million output tokens (thinking counts as output).
const USD_IN = 2 / 1e6;
const USD_OUT = 10 / 1e6;

export function anthropic(apiKey: string, model: string): Provider {
  const client = new Anthropic({ apiKey });
  return {
    async generate({ system, user, history }: GenerateInput): Promise<GenerateResult> {
      try {
        const msg = await client.messages.create({
          model,
          max_tokens: 1200,
          system,
          output_config: { effort: "low" },
          messages: [
            ...history.flatMap((t) => [
              { role: "user" as const, content: `<question>\n${t.q}\n</question>` },
              { role: "assistant" as const, content: t.a },
            ]),
            { role: "user", content: user },
          ],
        });
        const text = msg.content.map((b) => (b.type === "text" ? b.text : "")).join("");
        return { text, usd: msg.usage.input_tokens * USD_IN + msg.usage.output_tokens * USD_OUT, model };
      } catch (e) {
        if (e instanceof Anthropic.RateLimitError) throw new QuotaError("anthropic 429");
        throw e;
      }
    },
  };
}
