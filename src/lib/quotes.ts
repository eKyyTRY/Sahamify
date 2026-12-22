import { query } from "./db";
import { buildMeta, isIdxMarketOpen } from "./market";
import type { DataQuality, MarketMeta } from "./types";

export type LiveQuote = {
  ticker: string;
  price: number;
  previous_close: number | null;
  change_pct: number | null;
  meta: MarketMeta;
};

const YAHOO_CHART_URL = "https://query1.finance.yahoo.com/v8/finance/chart";
const DATASECTORS_BASE_URL = process.env.DATASECTORS_BASE_URL?.trim() || "https://api.datasectors.com";
const CACHE_MS = 15_000;
const cache = new Map<string, { at: number; quote: LiveQuote }>();
let dataSectorsBlockedUntil = 0;

function blockDataSectors(resetsAt: unknown): void {
  const reset = typeof resetsAt === "string" ? new Date(resetsAt).getTime() : Number.NaN;
  const until = Number.isFinite(reset) ? reset : Date.now() + 5 * 60_000;
  dataSectorsBlockedUntil = Math.max(dataSectorsBlockedUntil, until);
}

export function normalizeQuoteCode(raw: string): string | null {
  const code = raw.trim().toUpperCase().replace(/\.JK$/i, "");
  if (code === "^JKSE") return "^JKSE";
  if (!/^[A-Z0-9]{1,8}$/.test(code)) return null;
  return code;
}

export function quoteProvider(): "datasectors" | "yahoo" {
  return process.env.DATASECTORS_API_KEY?.trim() ? "datasectors" : "yahoo";
}

function yahooSymbol(code: string): string {
  return code === "^JKSE" ? "^JKSE" : `${code}.JK`;
}

function toNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) return Number(value);
  return null;
}

function pickNumber(obj: Record<string, unknown>, keys: string[]): number | null {
  for (const key of keys) {
    const value = toNumber(obj[key]);
    if (value !== null) return value;
  }
  return null;
}

function parseTime(value: unknown): Date | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return new Date(value > 1e12 ? value : value * 1000);
  }
  if (typeof value === "string" && value.trim() !== "") {
    const raw = value.trim();
    if (/^\d+$/.test(raw)) {
      const n = Number(raw);
      return new Date(n > 1e12 ? n : n * 1000);
    }
    const hasZone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(raw);
    const iso = raw.includes("T") ? raw : raw.replace(" ", "T");
    const parsed = new Date(hasZone ? iso : `${iso}+07:00`);
    if (!Number.isNaN(parsed.getTime())) return parsed;
    const fallback = new Date(raw);
    return Number.isNaN(fallback.getTime()) ? null : fallback;
  }
  return null;
}

function extractCandles(data: unknown): Record<string, unknown>[] {
  if (Array.isArray(data)) {
    return data.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object");
  }
  if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    // DataSectors membungkus candle di beberapa lapis: data.data.data.chartbit.
    for (const key of ["chartbit", "candles", "items", "results", "rows"]) {
      if (Array.isArray(obj[key])) return extractCandles(obj[key]);
    }
    for (const key of ["data", "result", "results"]) {
      if (obj[key] && typeof obj[key] === "object") {
        const found = extractCandles(obj[key]);
        if (found.length > 0) return found;
      }
    }
  }
  return [];
}

function qualityFor(asOf: Date, allowRealtime: boolean): DataQuality {
  if (!isIdxMarketOpen()) return "eod";
  if (!allowRealtime) return "delayed_15m";
  const ageMs = Date.now() - asOf.getTime();
  return ageMs <= 120_000 ? "realtime" : "delayed_15m";
}

function todayWib(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

async function previousCloseFromDb(code: string): Promise<number | null> {
  try {
    const rows = await query<{ ts: string; close: string | number }>(
      `select p.ts::text as ts, p.close
       from stock_prices p
       join stocks s on s.id = p.stock_id
       where (s.code = $1 or s.ticker = $1) and p.interval = '1d' and p.is_valid
       order by p.ts desc
       limit 2`,
      [code],
    );
    if (rows.length === 0) return null;
    const latestDate = rows[0].ts.slice(0, 10);
    const pick = latestDate === todayWib() && rows[1] ? rows[1] : rows[0];
    const value = Number(pick.close);
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

async function fetchDataSectorsQuote(code: string): Promise<LiveQuote | null> {
  const apiKey = process.env.DATASECTORS_API_KEY?.trim();
  if (!apiKey) return null;
  if (Date.now() < dataSectorsBlockedUntil) return null;
  // DataSectors chart-saham memakai kode saham tanpa sufiks .JK; indeks IHSG memakai simbol IHSG.
  const symbols = code === "^JKSE" ? ["IHSG"] : [code];
  for (const symbol of symbols) {
    const url = `${DATASECTORS_BASE_URL}/api/chart-saham/${encodeURIComponent(symbol)}/1m/latest?limit=2`;
    let response: Response;
    try {
      response = await fetch(url, {
        cache: "no-store",
        headers: { Accept: "application/json", "X-API-Key": apiKey },
        signal: AbortSignal.timeout(8000),
      });
    } catch {
      continue;
    }
    if (response.status === 429) {
      blockDataSectors(null);
      continue;
    }
    if (!response.ok) continue;
    const payload = (await response.json()) as {
      success?: boolean;
      data?: unknown;
      error?: string;
      quota?: { resetsAt?: string };
    };
    if (payload.success === false) {
      if (payload.error && /quota|limit/i.test(payload.error)) blockDataSectors(payload.quota?.resetsAt);
      continue;
    }
    const candles = extractCandles(payload.data)
      .map((candle) => {
        const time = parseTime(
          candle.unix_timestamp ?? candle.date ?? candle.datetime ?? candle.time ?? candle.timestamp ?? candle.ts,
        );
        const close = pickNumber(candle, ["close", "last", "price"]);
        return time && close !== null && close > 0 ? { time, close, raw: candle } : null;
      })
      .filter((item): item is { time: Date; close: number; raw: Record<string, unknown> } => item !== null)
      .sort((a, b) => b.time.getTime() - a.time.getTime());
    if (candles.length === 0) continue;
    const latest = candles[0];
    const previous =
      pickNumber(latest.raw, ["prev_close", "previous_close", "prevclose", "previousClose"]) ??
      (await previousCloseFromDb(code));
    const changePct = previous && previous > 0 ? (latest.close / previous - 1) * 100 : null;
    return {
      ticker: code,
      price: latest.close,
      previous_close: previous,
      change_pct: changePct,
      meta: buildMeta("datasectors", qualityFor(latest.time, true), latest.time.toISOString()),
    };
  }
  return null;
}

async function fetchYahooQuote(code: string): Promise<LiveQuote | null> {
  const symbol = yahooSymbol(code);
  const url = `${YAHOO_CHART_URL}/${encodeURIComponent(symbol)}?interval=1m&range=1d`;
  const response = await fetch(url, {
    cache: "no-store",
    headers: {
      Accept: "application/json",
      "User-Agent": "Mozilla/5.0",
    },
    signal: AbortSignal.timeout(8000),
  });
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`Yahoo HTTP ${response.status}`);
  }
  const payload = (await response.json()) as {
    chart?: {
      result?: {
        meta?: {
          regularMarketPrice?: number | null;
          previousClose?: number | null;
          chartPreviousClose?: number | null;
          regularMarketTime?: number | null;
        };
      }[];
    };
  };
  const meta = payload.chart?.result?.[0]?.meta;
  const price = typeof meta?.regularMarketPrice === "number" ? meta.regularMarketPrice : null;
  const time = typeof meta?.regularMarketTime === "number" ? meta.regularMarketTime : null;
  if (price === null || !Number.isFinite(price) || price <= 0 || time === null || !Number.isFinite(time)) {
    return null;
  }
  const previous = typeof meta?.previousClose === "number" ? meta.previousClose : meta?.chartPreviousClose ?? null;
  const previousClose = typeof previous === "number" && Number.isFinite(previous) && previous > 0 ? previous : null;
  const changePct = previousClose ? (price / previousClose - 1) * 100 : null;
  const asOfDate = new Date(time * 1000);
  return {
    ticker: code,
    price,
    previous_close: previousClose,
    change_pct: changePct,
    meta: buildMeta("yahoo", qualityFor(asOfDate, false), asOfDate.toISOString()),
  };
}

export async function getLiveQuote(code: string): Promise<LiveQuote | null> {
  const cached = cache.get(code);
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.quote;
  let quote: LiveQuote | null = null;
  if (quoteProvider() === "datasectors") {
    try {
      quote = await fetchDataSectorsQuote(code);
    } catch {
      quote = null;
    }
  }
  if (!quote) quote = await fetchYahooQuote(code);
  if (!quote) return null;
  cache.set(code, { at: Date.now(), quote });
  return quote;
}
