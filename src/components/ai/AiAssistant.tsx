"use client";

import { useState } from "react";

type AiContext = {
  page?: string;
  ticker?: string;
  mode?: "morning" | "overnight";
};

type ToolUsed = {
  name: string;
  arguments: Record<string, unknown>;
};

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
  tools?: ToolUsed[];
  notes?: string[];
};

type ChatResponse = {
  data?: {
    answer: string;
    tools_used: ToolUsed[];
    data_notes: string[];
  };
  error?: { code: string; message: string };
};

const TOOL_LABEL: Record<string, string> = {
  get_market_overview: "Ringkasan pasar",
  screen_stocks: "Scanner saham",
  get_stock_detail: "Detail saham",
  get_backtest: "Hasil backtest",
  calculate_risk: "Kalkulator risiko",
};

export function AiAssistant({
  context,
  suggestions,
  title = "Tanya AI",
  description = "Asisten membaca data CekSaham lewat tool dan menjelaskan hasilnya. Bukan rekomendasi beli/jual.",
}: {
  context?: AiContext;
  suggestions?: string[];
  title?: string;
  description?: string;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function ask(text: string) {
    const question = text.trim();
    if (!question || loading) return;
    setError(null);
    const nextHistory: ChatMessage[] = [...messages, { role: "user", content: question }];
    setMessages(nextHistory);
    setInput("");
    setLoading(true);
    try {
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextHistory.slice(-10).map((m) => ({ role: m.role, content: m.content })),
          context,
        }),
      });
      const payload = (await response.json()) as ChatResponse;
      if (!response.ok || !payload.data) {
        setError(payload.error?.message ?? "Gagal menghubungi asisten AI.");
        return;
      }
      setMessages([
        ...nextHistory,
        {
          role: "assistant",
          content: payload.data.answer,
          tools: payload.data.tools_used,
          notes: payload.data.data_notes,
        },
      ]);
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  const chips = suggestions ?? [];

  return (
    <section className="rounded-lg border border-line bg-card" aria-label={title}>
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-fg">{title}</h2>
          <p className="mt-0.5 max-w-2xl text-xs leading-relaxed text-muted">{description}</p>
        </div>
        {messages.length > 0 ? (
          <button
            type="button"
            onClick={() => {
              setMessages([]);
              setError(null);
            }}
            className="rounded border border-line px-2 py-1 text-xs text-muted transition-colors hover:text-fg"
          >
            Reset
          </button>
        ) : null}
      </div>

      <div className="flex flex-col gap-3 p-4">
        {messages.length === 0 && chips.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {chips.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => ask(chip)}
                disabled={loading}
                className="rounded-md border border-line bg-bg px-2.5 py-1.5 text-left text-xs text-muted transition-colors hover:border-accent/60 hover:text-fg disabled:opacity-50"
              >
                {chip}
              </button>
            ))}
          </div>
        ) : null}

        {messages.length > 0 ? (
          <div className="flex max-h-[420px] flex-col gap-3 overflow-y-auto pr-1" aria-live="polite">
            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`max-w-[92%] rounded-lg border px-3 py-2 text-sm leading-relaxed ${
                  message.role === "user"
                    ? "self-end border-accent/40 bg-accent-soft text-fg"
                    : "self-start border-line bg-bg text-fg"
                }`}
              >
                <p className="whitespace-pre-wrap break-words">{message.content}</p>
                {message.role === "assistant" && message.tools && message.tools.length > 0 ? (
                  <p className="mt-2 border-t border-line pt-1.5 text-[11px] text-faint">
                    Data dipakai:{" "}
                    {Array.from(new Set(message.tools.map((tool) => TOOL_LABEL[tool.name] ?? tool.name))).join(", ")}
                  </p>
                ) : null}
                {message.role === "assistant" && message.notes && message.notes.length > 0 ? (
                  <p className="mt-1 text-[11px] text-faint">{message.notes.join(" · ")}</p>
                ) : null}
              </div>
            ))}
            {loading ? (
              <div className="self-start rounded-lg border border-line bg-bg px-3 py-2 text-xs text-muted">
                AI sedang membaca data CekSaham...
              </div>
            ) : null}
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="rounded border border-warn/50 bg-warn/10 px-3 py-2 text-xs text-warn">
            {error}
          </p>
        ) : null}

        <form
          onSubmit={(event) => {
            event.preventDefault();
            void ask(input);
          }}
          className="flex flex-col gap-2 sm:flex-row"
        >
          <label htmlFor={`ai-input-${context?.page ?? "general"}-${context?.ticker ?? context?.mode ?? ""}`} className="sr-only">
            Pertanyaan untuk AI
          </label>
          <input
            id={`ai-input-${context?.page ?? "general"}-${context?.ticker ?? context?.mode ?? ""}`}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            maxLength={1000}
            disabled={loading}
            placeholder="Tanya soal pasar, saham, backtest, atau risiko..."
            className="min-w-0 flex-1 rounded-md border border-line bg-bg px-3 py-2 text-sm text-fg placeholder:text-faint focus:border-accent focus:outline-none disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-fg transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {loading ? "Memproses..." : "Tanya"}
          </button>
        </form>
        <p className="text-[11px] leading-relaxed text-faint">
          AI dapat keliru dan bukan rekomendasi atau jaminan keuntungan. Angka berasal dari database CekSaham; periksa
          kualitas data dan waktu data yang ditampilkan.
        </p>
      </div>
    </section>
  );
}
