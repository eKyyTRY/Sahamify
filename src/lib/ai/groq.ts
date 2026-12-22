import type { ToolDefinition } from "./tools";

export type GroqToolCall = {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
};

export type GroqMessage = {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: GroqToolCall[];
  tool_call_id?: string;
  name?: string;
};

export type GroqChatResult = {
  message: { content: string | null; tool_calls?: GroqToolCall[] };
  usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
  model: string;
};

export class GroqError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "GroqError";
    this.status = status;
  }
}

export const GROQ_MODEL = process.env.GROQ_MODEL?.trim() || "qwen/qwen3.8-27b";
const GROQ_URL = process.env.GROQ_API_URL?.trim() || "https://api.groq.com/openai/v1/chat/completions";

function modelChain(): string[] {
  const fallbacks = (process.env.GROQ_FALLBACK_MODELS ?? "openai/gpt-oss-20b")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  return Array.from(new Set([GROQ_MODEL, ...fallbacks]));
}

export function isGroqConfigured(): boolean {
  return Boolean(process.env.GROQ_API_KEY?.trim());
}

export async function groqChat(input: {
  messages: GroqMessage[];
  tools?: ToolDefinition[];
  toolChoice?: "auto" | "none" | "required";
  maxTokens?: number;
}): Promise<GroqChatResult> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw new GroqError("GROQ_API_KEY belum diisi.", 503);
  }
  const models = modelChain();
  let lastError: GroqError | null = null;
  for (let index = 0; index < models.length; index += 1) {
    const model = models[index];
    const body: Record<string, unknown> = {
      model,
      messages: input.messages,
      temperature: 0.2,
      max_tokens: input.maxTokens ?? 650,
      stream: false,
    };
    if (model.includes("gpt-oss")) {
      body.reasoning_effort = process.env.GROQ_REASONING_EFFORT?.trim() || "low";
    }
    if (input.tools && input.tools.length > 0) {
      body.tools = input.tools;
      body.tool_choice = input.toolChoice ?? "auto";
    }

    let response: Response;
    try {
      response = await fetch(GROQ_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(45000),
      });
    } catch {
      throw new GroqError("Tidak dapat terhubung ke layanan AI.", 504);
    }

    if (!response.ok) {
      let detail = "";
      try {
        detail = (await response.text()).slice(0, 300);
      } catch {
        detail = "";
      }
      lastError = new GroqError(`Groq HTTP ${response.status}${detail ? `: ${detail}` : ""}`, response.status);
      // Coba model cadangan hanya bila model utama sedang dibatasi/bermasalah sementara.
      if ((response.status === 429 || response.status >= 500) && index < models.length - 1) {
        continue;
      }
      throw lastError;
    }

    const data = (await response.json()) as {
      choices?: { message?: { content?: string | null; tool_calls?: GroqToolCall[] } }[];
      usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
    };
    const message = data.choices?.[0]?.message;
    if (!message) {
      lastError = new GroqError("Respons AI tidak berisi pesan.", 502);
      if (index < models.length - 1) continue;
      throw lastError;
    }
    return {
      message: { content: message.content ?? null, tool_calls: message.tool_calls },
      usage: data.usage,
      model,
    };
  }
  throw lastError ?? new GroqError("Layanan AI tidak tersedia.", 502);
}
