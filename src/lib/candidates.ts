import { formatCompactRupiah, formatNumber, formatPercent } from "./format";
import { CATEGORY_LABEL, FLAG_LABEL } from "./market";
import type { ScoreMetrics, ScoredStock } from "./types";

export const CANDIDATE_CRITERIA = [
  "Lolos filter likuiditas dan status (eligible di scanner)",
  "Skor screening minimal 65 (kategori Positive atau Strong Potential)",
  "Harga penutupan di atas EMA20 (tren naik)",
  "RSI14 antara 45 dan 72 (momentum sehat, belum overbought ekstrem)",
  "RVOL minimal 1,0x (aktivitas transaksi tidak sepi)",
  "MACD histogram positif atau EMA9 di atas EMA20",
];

const BUY_COMMISSION = 0.0015;
const SELL_COMMISSION = 0.0025;
const LEVY = 0.00043;
const SALES_TAX = 0.001;
const SLIPPAGE = 0.002;

export type CandidatePlan = {
  entry: number;
  stop_loss: number;
  take_profit: number;
  stop_pct: number;
  target_pct: number;
  rr_gross: number;
  rr_net: number;
  sl_basis: "support" | "atr";
  tp_basis: "resistance" | "rr";
};

export type BuyCandidate = {
  rank: number;
  row: ScoredStock;
  reasons: string[];
  cautions: string[];
  plan: CandidatePlan;
};

export type CandidateResult = {
  candidates: BuyCandidate[];
  evaluatedCount: number;
  eligibleCount: number;
};

function roundPrice(value: number): number {
  if (value >= 200) return Math.round(value);
  if (value >= 50) return Math.round(value * 2) / 2;
  return Math.round(value * 100) / 100;
}

function netReturnPct(entry: number, exit: number): number {
  const buyCost = entry * (1 + SLIPPAGE) * (1 + BUY_COMMISSION + LEVY);
  const proceeds = exit * (1 - SLIPPAGE) * (1 - SELL_COMMISSION - LEVY - SALES_TAX);
  return ((proceeds - buyCost) / buyCost) * 100;
}

export function buildPlan(metrics: ScoreMetrics): CandidatePlan | null {
  const close = metrics.close;
  if (close === null || !Number.isFinite(close) || close <= 0) return null;

  const atr = metrics.atr14 !== null && metrics.atr14 > 0 ? metrics.atr14 : null;
  const supports = (metrics.supports ?? []).filter((level) => level > 0 && level < close).sort((a, b) => b - a);
  const resistances = (metrics.resistances ?? []).filter((level) => level > close).sort((a, b) => a - b);
  const nearestSupport = supports[0] ?? null;
  const nearestResistance = resistances[0] ?? null;
  const supportDistancePct = nearestSupport ? (close - nearestSupport) / close : null;

  let stopLoss: number;
  let slBasis: CandidatePlan["sl_basis"];
  if (nearestSupport !== null && supportDistancePct !== null && supportDistancePct >= 0.01 && supportDistancePct <= 0.07) {
    stopLoss = roundPrice(nearestSupport * 0.995);
    slBasis = "support";
  } else {
    const atrStop = atr ? Math.min(1.5 * atr, close * 0.06) : close * 0.04;
    stopLoss = roundPrice(close - Math.max(atrStop, close * 0.015));
    slBasis = "atr";
  }
  const risk = close - stopLoss;
  if (risk <= 0) return null;

  let takeProfit: number;
  let tpBasis: CandidatePlan["tp_basis"];
  if (nearestResistance !== null && nearestResistance - close >= 1.2 * risk) {
    takeProfit = roundPrice(nearestResistance);
    tpBasis = "resistance";
  } else {
    takeProfit = roundPrice(close + 2 * risk);
    tpBasis = "rr";
  }

  const rrGross = (takeProfit - close) / risk;
  const netLossPct = -netReturnPct(close, stopLoss);
  const netGainPct = netReturnPct(close, takeProfit);
  const rrNet = netLossPct > 0 ? netGainPct / netLossPct : 0;

  return {
    entry: roundPrice(close),
    stop_loss: stopLoss,
    take_profit: takeProfit,
    stop_pct: ((stopLoss - close) / close) * 100,
    target_pct: ((takeProfit - close) / close) * 100,
    rr_gross: rrGross,
    rr_net: rrNet,
    sl_basis: slBasis,
    tp_basis: tpBasis,
  };
}

function buildReasons(row: ScoredStock, plan: CandidatePlan): string[] {
  const m = row.breakdown.metrics;
  const reasons: string[] = [];
  if (m.close !== null && m.ema20 !== null) {
    reasons.push(
      `Tren naik: harga ${formatNumber(m.close)} di atas EMA20 ${formatNumber(m.ema20)} (${formatPercent(
        ((m.close - m.ema20) / m.ema20) * 100,
        1,
      )})`,
    );
  }
  if (m.ema9 !== null && m.ema20 !== null && m.ema9 > m.ema20) {
    reasons.push("EMA9 di atas EMA20 (tren jangka pendek menguat)");
  }
  if (m.macd_hist !== null && m.macd_hist > 0) {
    reasons.push("Momentum MACD positif");
  }
  if (m.rsi14 !== null) {
    if (m.rsi14 >= 50 && m.rsi14 <= 70) {
      reasons.push(`RSI14 ${formatNumber(m.rsi14, 1)} (zona sehat 50-70)`);
    } else {
      reasons.push(`RSI14 ${formatNumber(m.rsi14, 1)} (belum overbought)`);
    }
  }
  if (m.rvol !== null) {
    if (m.rvol >= 1.5) {
      reasons.push(`Volume ${formatNumber(m.rvol, 2)}x rata-rata 20 hari (ramai)`);
    } else if (m.rvol >= 1.0) {
      reasons.push(`Volume ${formatNumber(m.rvol, 2)}x rata-rata 20 hari (di atas normal)`);
    }
  }
  reasons.push(
    `Skor screening ${formatNumber(row.score, 2)} (${CATEGORY_LABEL[row.category]}), teknikal ${formatNumber(
      row.technical_score,
      1,
    )}`,
  );
  reasons.push(`Rata-rata nilai transaksi 20 hari ${formatCompactRupiah(m.avg_value_20d)}`);
  if (plan.sl_basis === "support") {
    reasons.push("Ada level support terdekat yang jelas untuk batas risiko");
  }
  return reasons;
}

function buildCautions(row: ScoredStock, plan: CandidatePlan): string[] {
  const m = row.breakdown.metrics;
  const cautions: string[] = [];
  if (m.macd_hist !== null && m.macd_hist <= 0) {
    cautions.push("Momentum MACD masih negatif");
  }
  if (m.rsi14 !== null && m.rsi14 >= 68) {
    cautions.push(`RSI14 ${formatNumber(m.rsi14, 1)} mendekati overbought (>70)`);
  }
  if (m.rvol !== null && m.rvol < 1.2) {
    cautions.push(`Volume belum menonjol (${formatNumber(m.rvol, 2)}x rata-rata)`);
  }
  if (m.change_pct !== null && m.change_pct <= -3) {
    cautions.push(`Harga turun ${formatPercent(m.change_pct, 2)} pada sesi terakhir`);
  }
  if (plan.sl_basis === "atr") {
    cautions.push("Support terdekat terlalu jauh; stop loss memakai 1,5x ATR (maksimal 6%)");
  }
  if (plan.tp_basis === "rr") {
    cautions.push("Resistance terdekat belum memberi ruang cukup; target memakai 2x risiko");
  }
  const flags = (row.breakdown.flags ?? []).filter(
    (flag) => flag !== "ml_disabled" && flag !== "fundamental_incomplete",
  );
  for (const flag of flags) {
    cautions.push(`Peringatan: ${FLAG_LABEL[flag] ?? flag}`);
  }
  if ((row.breakdown.flags ?? []).includes("fundamental_incomplete")) {
    cautions.push("Data fundamental belum lengkap (skor fundamental memakai nilai netral 50)");
  }
  return cautions;
}

export function buildBuyCandidates(rows: ScoredStock[]): CandidateResult {
  const eligibleRows = rows.filter((row) => row.eligible);
  const candidates: Omit<BuyCandidate, "rank">[] = [];

  for (const row of eligibleRows) {
    if (row.score < 65) continue;
    const m = row.breakdown.metrics;
    if (m.close === null || m.ema20 === null || m.rsi14 === null) continue;
    const trendOk = m.close > m.ema20;
    const rsiOk = m.rsi14 >= 45 && m.rsi14 <= 72;
    const rvolOk = m.rvol !== null && m.rvol >= 1.0;
    const momentumOk = (m.macd_hist !== null && m.macd_hist > 0) || (m.ema9 !== null && m.ema9 > m.ema20);
    if (!trendOk || !rsiOk || !rvolOk || !momentumOk) continue;
    const plan = buildPlan(m);
    if (!plan) continue;
    candidates.push({
      row,
      reasons: buildReasons(row, plan),
      cautions: buildCautions(row, plan),
      plan,
    });
  }

  candidates.sort((a, b) => {
    if (b.row.score !== a.row.score) return b.row.score - a.row.score;
    const rvolA = a.row.breakdown.metrics.rvol ?? 0;
    const rvolB = b.row.breakdown.metrics.rvol ?? 0;
    return rvolB - rvolA;
  });

  return {
    candidates: candidates.map((candidate, index) => ({ ...candidate, rank: index + 1 })),
    evaluatedCount: rows.length,
    eligibleCount: eligibleRows.length,
  };
}
