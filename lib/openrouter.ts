// Calls an AI model through OpenRouter. Server only: the API key must
// never reach the browser.

const MODEL = process.env.OPENROUTER_MODEL || "anthropic/claude-haiku-5.5";

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export async function callModel(
  messages: ChatMessage[],
  options: { json?: boolean; maxTokens?: number } = {},
): Promise<string> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("Missing OPENROUTER_API_KEY");

  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "X-Title": "Career Coach Chatbot",
    },
    body: JSON.stringify({
      model: MODEL,
      messages,
      max_tokens: options.maxTokens ?? 900,
      temperature: 0.3,
      // Turn off hidden "thinking": it used up max_tokens and cut answers short.
      reasoning: { enabled: false },
      ...(options.json ? { response_format: { type: "json_object" } } : {}),
    }),
    // Give up after 30 seconds instead of hanging forever.
    signal: AbortSignal.timeout(30_000),
  });

  if (!response.ok) {
    // Log the status only; the body can echo request details.
    throw new Error(`OpenRouter returned ${response.status}`);
  }

  const data = await response.json();
  const text: unknown = data?.choices?.[0]?.message?.content;
  if (typeof text !== "string" || text.trim() === "") {
    throw new Error("OpenRouter returned an empty answer");
  }
  return text;
}
