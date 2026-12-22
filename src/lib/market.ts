import type { DataQuality, MarketMeta, ScoreCategory } from "./types";

export const DATA_QUALITY_LABEL: Record<DataQuality, string> = {
  realtime: "Real-time",
  delayed_15m: "Delayed ±15 mnt",
  eod: "EOD",
  unknown: "Sumber tidak diketahui",
};

export const CATEGORY_LABEL: Record<ScoreCategory, string> = {
  strong_potential: "Strong Potential",
  positive: "Positive",
  neutral: "Neutral",
  weak: "Weak",
  high_risk: "High Risk",
};

export const FLAG_LABEL: Record<string, string> = {
  fundamental_incomplete: "Fundamental belum lengkap",
  ml_disabled: "MLScore nonaktif",
  overextended: "Harga overextended",
  rvol_below_average: "RVOL di bawah rata-rata",
};

export const REGIME_LABEL: Record<string, string> = {
  bullish: "Bullish",
  bearish: "Bearish",
  sideways: "Sideways",
};

const STALE_LIMIT_MS: Record<DataQuality, number> = {
  realtime: 5 * 60 * 1000,
  delayed_15m: 45 * 60 * 1000,
  eod: 96 * 60 * 60 * 1000,
  unknown: 0,
};

export function isStale(asOf: string, quality: DataQuality, now: Date = new Date()): boolean {
  const time = new Date(asOf).getTime();
  if (Number.isNaN(time)) return true;
  const limit = STALE_LIMIT_MS[quality];
  if (limit === 0) return true;
  return now.getTime() - time > limit;
}

/** Jam perdagangan reguler BEI dalam WIB: Senin-Jumat 09:00-16:00. */
export function isIdxMarketOpen(now: Date = new Date()): boolean {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  const weekday = get("weekday");
  if (weekday === "Sat" || weekday === "Sun") return false;
  const hour = Number(get("hour"));
  const minute = Number(get("minute"));
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return false;
  const minutes = hour * 60 + minute;
  return minutes >= 9 * 60 && minutes < 16 * 60;
}

export function buildMeta(
  source: string,
  dataQuality: string,
  asOf: string,
  now: Date = new Date(),
): MarketMeta {
  const quality: DataQuality =
    dataQuality === "realtime" ||
    dataQuality === "delayed_15m" ||
    dataQuality === "eod" ||
    dataQuality === "unknown"
      ? dataQuality
      : "unknown";
  return {
    source,
    data_quality: quality,
    as_of: asOf,
    is_stale: isStale(asOf, quality, now),
  };
}
