import { env } from '../../config/env';

/**
 * Server-side model adapter (spec §16). The API key never reaches a browser.
 * `AI_PROVIDER=mock` gives a deterministic reply for development and tests
 * (refused in staging and production by the env check).
 */
export interface ModelCall {
  apiKey: string;
  model: string;
  system: string;
  user: string;
}
export interface ModelReply {
  text: string;
  inputTokens: number;
  outputTokens: number;
  provider: string;
  model: string;
}

export async function callModel(c: ModelCall): Promise<ModelReply> {
  if (env.AI_PROVIDER === 'mock') {
    return {
      text: `DRAFT SUMMARY (test model). Figures used: ${c.user.slice(0, 400)}`,
      inputTokens: Math.ceil((c.system.length + c.user.length) / 4),
      outputTokens: 50,
      provider: 'mock',
      model: 'mock',
    };
  }
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${c.apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: c.model,
      temperature: 0.2,
      max_tokens: 400,
      messages: [
        { role: 'system', content: c.system },
        { role: 'user', content: c.user },
      ],
    }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`AI provider answered ${res.status}`);
  const json = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };
  return {
    text: json.choices?.[0]?.message?.content?.trim() ?? '',
    inputTokens: json.usage?.prompt_tokens ?? 0,
    outputTokens: json.usage?.completion_tokens ?? 0,
    provider: 'openai',
    model: c.model,
  };
}
