import { buildBuyCandidates, CANDIDATE_CRITERIA } from "@/lib/candidates";
import { CATEGORY_LABEL, FLAG_LABEL, REGIME_LABEL } from "@/lib/market";
import {
  filterScores,
  getLatestBacktest,
  getLatestSnapshot,
  getScannerScores,
  getStockDetail,
} from "@/lib/queries";
import { calculateRisk } from "@/lib/risk";
import type { MarketMeta, ScoreCategory, ScoredStock } from "@/lib/types";

export type ToolDefinition = {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
};

export const TOOL_DEFINITIONS: ToolDefinition[] = [
  {
    type: "function",
    function: {
      name: "get_market_overview",
      description: "Ringkasan pasar: IHSG, regime, breadth, top gainers/losers, sektor.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "screen_stocks",
      description: "Saring saham dari scanner berdasarkan view, sektor, kategori, atau kata kunci.",
      parameters: {
        type: "object",
        properties: {
          view: { type: "string", enum: ["eligible", "excluded", "all"], description: "Default eligible." },
          sector: { type: "string", description: "Nama sektor persis, mis. 'Keuangan'." },
          category: {
            type: "string",
            enum: ["strong_potential", "positive", "neutral", "weak", "high_risk"],
          },
          query: { type: "string", description: "Cari kode atau nama saham." },
          limit: { type: "integer", minimum: 1, maximum: 25, description: "Default 10." },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_stock_detail",
      description: "Detail saham: harga, indikator, skor, support/resistance, fundamental, metadata.",
      parameters: {
        type: "object",
        properties: {
          ticker: { type: "string", description: "Kode saham, mis. BBCA atau BBCA.JK." },
        },
        required: ["ticker"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_buy_candidates",
      description:
        "Daftar saham kandidat beli hasil screening (eligible, skor minimal 65, harga di atas EMA20, RSI14 45-72, RVOL minimal 1) beserta alasan dan level referensi entry/stop loss/target.",
      parameters: {
        type: "object",
        properties: {
          limit: { type: "integer", minimum: 1, maximum: 15, description: "Default 5." },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_backtest",
      description: "Hasil backtest terbaru. morning=Mode A (pagi-sore), overnight=Mode B (sore-pagi).",
      parameters: {
        type: "object",
        properties: {
          mode: { type: "string", enum: ["morning", "overnight"], description: "Default overnight." },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "calculate_risk",
      description: "Hitung lot, biaya, breakeven, P/L saat SL/TP, dan risk/reward.",
      parameters: {
        type: "object",
        properties: {
          capital: { type: "number", description: "Modal dalam rupiah." },
          entry: { type: "number", description: "Harga entry dalam rupiah." },
          stop_loss: { type: "number", description: "Harga stop loss (harus di bawah entry)." },
          take_profit: { type: "number", description: "Harga target (opsional)." },
          risk_per_trade_pct: { type: "number", description: "Persentase modal yang dirisikkan per trade. Default 1." },
        },
        required: ["capital", "entry", "stop_loss"],
        additionalProperties: false,
      },
    },
  },
];

function withMeta(meta: MarketMeta) {
  const asOf = new Date(meta.as_of);
  const asOfWib = Number.isNaN(asOf.getTime())
    ? meta.as_of
    : `${new Intl.DateTimeFormat("id-ID", {
        timeZone: "Asia/Jakarta",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(asOf)} WIB`;
  return { ...meta, as_of_wib: asOfWib };
}

function formatRp(value: number): string {
  const sign = value < 0 ? "-" : "";
  return `${sign}Rp${Math.abs(value).toLocaleString("id-ID", { maximumFractionDigits: 2 })}`;
}

function formatPct(value: number): string {
  return `${value.toLocaleString("id-ID", { maximumFractionDigits: 2 })}%`;
}

function formatPctSigned(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "-";
  const digits = value !== 0 && Math.abs(value) < 0.01 ? 4 : 2;
  const text = Math.abs(value).toLocaleString("id-ID", { maximumFractionDigits: digits });
  if (value > 0) return `+${text}%`;
  if (value < 0) return `-${text}%`;
  return "0%";
}

function formatNumber(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "-";
  return value.toLocaleString("id-ID", { maximumFractionDigits: digits });
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) return Number(value);
  return null;
}

function compactItem(item: {
  ticker: string;
  code: string;
  name: string;
  sector: string;
  close: number;
  change_pct: number | null;
  volume: number;
  value: number;
}) {
  return {
    ticker: item.code,
    name: item.name,
    sector: item.sector,
    close: item.close,
    change_pct: item.change_pct,
    change_pct_text: formatPctSigned(item.change_pct),
    volume: item.volume,
    value: item.value,
  };
}

function compactScoreRow(row: ScoredStock) {
  return {
    ticker: row.code,
    name: row.name,
    sector: row.sector,
    score: row.score,
    category: CATEGORY_LABEL[row.category],
    eligible: row.eligible,
    close: row.breakdown.metrics.close,
    change_pct: row.breakdown.metrics.change_pct,
    change_pct_text: formatPctSigned(row.breakdown.metrics.change_pct),
    rvol: row.breakdown.metrics.rvol,
    excluded_reasons: row.excluded_reasons,
    flags: row.breakdown.flags.map((flag) => FLAG_LABEL[flag] ?? flag),
  };
}

async function toolMarketOverview() {
  const snapshot = await getLatestSnapshot();
  if (!snapshot) return { error: "Snapshot pasar belum tersedia." };
  const regimeLabel = snapshot.regime ? (REGIME_LABEL[snapshot.regime] ?? snapshot.regime) : null;
  const changeText = formatPctSigned(snapshot.ihsg_change_pct);
  const strongest = snapshot.sector_performance[0];
  const weakest = snapshot.sector_performance[snapshot.sector_performance.length - 1];
  const ringkasan = [
    `IHSG: ${formatNumber(snapshot.ihsg_value)} (${changeText}).`,
    `Regime pasar: ${regimeLabel ?? "belum cukup data"}${snapshot.summary.regime_detail.ema50 !== null ? ` (EMA50 ${formatNumber(snapshot.summary.regime_detail.ema50)}; return 60 hari ${formatNumber(snapshot.summary.regime_detail.return_60d !== null ? snapshot.summary.regime_detail.return_60d * 100 : null)}%)` : ""}.`,
    `Breadth: ${snapshot.summary.advancers} naik, ${snapshot.summary.decliners} turun, ${snapshot.summary.unchanged} tidak berubah dari ${snapshot.summary.total_stocks} saham.`,
    strongest
      ? `Sektor terkuat: ${strongest.sector} (${formatPctSigned(strongest.avg_change_pct)}); terlemah: ${weakest.sector} (${formatPctSigned(weakest.avg_change_pct)}).`
      : "Data sektor belum tersedia.",
  ];
  return {
    as_of: snapshot.as_of,
    ihsg_value: snapshot.ihsg_value,
    ihsg_change_pct: snapshot.ihsg_change_pct,
    ihsg_change_pct_text: changeText,
    regime: snapshot.regime,
    regime_label: regimeLabel,
    regime_detail: snapshot.summary.regime_detail,
    breadth: {
      advancers: snapshot.summary.advancers,
      decliners: snapshot.summary.decliners,
      unchanged: snapshot.summary.unchanged,
      total_stocks: snapshot.summary.total_stocks,
    },
    top_gainers: snapshot.top_gainers.slice(0, 3).map(compactItem),
    top_losers: snapshot.top_losers.slice(0, 3).map(compactItem),
    top_value: snapshot.top_value.slice(0, 3).map(compactItem),
    sector_performance: snapshot.sector_performance.map((s) => ({
      sector: s.sector,
      avg_change_pct: s.avg_change_pct,
      count: s.count,
    })),
    ringkasan,
    meta: withMeta(snapshot.meta),
  };
}

async function toolScreenStocks(args: Record<string, unknown>) {
  const rows = await getScannerScores();
  if (rows.length === 0) return { error: "Skor scanner belum tersedia." };
  const snapshot = await getLatestSnapshot();
  const sectors = Array.from(new Set(rows.map((row) => row.sector))).sort();
  const rawSector = typeof args.sector === "string" ? args.sector.trim() : "";
  let sector = "";
  if (rawSector) {
    const match = sectors.find((s) => s.toLowerCase() === rawSector.toLowerCase());
    if (!match) {
      return { error: `Sektor '${rawSector}' tidak ditemukan.`, available_sectors: sectors };
    }
    sector = match;
  }
  const rawCategory = typeof args.category === "string" ? args.category.trim() : "";
  let category: ScoreCategory | undefined;
  if (rawCategory) {
    if (!(rawCategory in CATEGORY_LABEL)) {
      return { error: `Kategori '${rawCategory}' tidak valid.`, valid_categories: Object.keys(CATEGORY_LABEL) };
    }
    category = rawCategory as ScoreCategory;
  }
  const view = args.view === "excluded" || args.view === "all" ? args.view : "eligible";
  const query = typeof args.query === "string" ? args.query.trim().slice(0, 60) : "";
  const limit = Math.min(Math.max(Math.trunc(asNumber(args.limit) ?? 10), 1), 25);

  const filtered = filterScores(rows, {
    view,
    sector: sector || undefined,
    category,
    q: query || undefined,
  });
  const shown = filtered.slice(0, limit);
  return {
    filters: { view, sector: sector || null, category: category ?? null, query: query || null },
    total_scored: rows.length,
    eligible_count: rows.filter((r) => r.eligible).length,
    excluded_count: rows.filter((r) => !r.eligible).length,
    matched: filtered.length,
    returned: shown.length,
    ringkasan: [
      `Menampilkan ${shown.length} dari ${filtered.length} saham yang cocok (total ${rows.length} saham berskor: ${rows.filter((r) => r.eligible).length} eligible, ${rows.filter((r) => !r.eligible).length} excluded).`,
      ...shown.slice(0, 5).map(
        (r) =>
          `${r.code} (${r.name}, ${r.sector}): skor ${formatNumber(r.score, 2)} ${CATEGORY_LABEL[r.category]}, harga ${formatNumber(r.breakdown.metrics.close)} (${formatPctSigned(r.breakdown.metrics.change_pct)}), RVOL ${formatNumber(r.breakdown.metrics.rvol)}, eligible ${r.eligible ? "ya" : "tidak"}.`,
      ),
    ],
    available_sectors: sectors,
    rows: shown.map(compactScoreRow),
    meta: snapshot?.meta ? withMeta(snapshot.meta) : rows[0]?.meta ? withMeta(rows[0].meta) : null,
  };
}

async function toolStockDetail(args: Record<string, unknown>) {
  const raw = typeof args.ticker === "string" ? args.ticker.trim() : "";
  if (!raw) return { error: "Parameter ticker wajib diisi." };
  const code = raw.toUpperCase().replace(/\.JK$/i, "");
  const detail = await getStockDetail(code);
  if (!detail) return { error: `Saham ${code} tidak ditemukan di universe.` };
  const ind = detail.latest_indicator;
  const ringkasan: string[] = [];
  if (detail.latest_price) {
    ringkasan.push(
      `Harga terakhir ${code}: ${formatNumber(detail.latest_price.close)} (${formatPctSigned(detail.latest_price.change_pct)}) per ${detail.latest_price.ts}.`,
    );
  }
  if (detail.score) {
    ringkasan.push(
      `Skor rule-based: ${formatNumber(detail.score.score, 2)} (${CATEGORY_LABEL[detail.score.category]}), eligible: ${detail.score.eligible ? "ya" : "tidak"}. Technical ${formatNumber(detail.score.technical_score, 2)}, Volume & Likuiditas ${formatNumber(detail.score.volume_liquidity_score, 2)}, Fundamental ${formatNumber(detail.score.fundamental_score, 2)}.`,
    );
    if (!detail.score.eligible && detail.score.excluded_reasons.length > 0) {
      ringkasan.push(`Alasan excluded: ${detail.score.excluded_reasons.join("; ")}.`);
    }
  }
  if (ind) {
    ringkasan.push(
      `Indikator: RSI14 ${formatNumber(ind.rsi14)}, RSI7 ${formatNumber(ind.rsi7)}, RVOL ${formatNumber(ind.rvol)}, VWAP ${formatNumber(ind.vwap)}, EMA9 ${formatNumber(ind.ema9)}, EMA20 ${formatNumber(ind.ema20)}, MACD hist ${formatNumber(ind.macd_hist, 4)}, ATR14 ${formatNumber(ind.atr14)}.`,
    );
  }
  if (detail.signals.length > 0) {
    ringkasan.push(`Sinyal aktif: ${detail.signals.slice(0, 3).map((s) => `${s.type} (${s.status})`).join(", ")}.`);
  }
  return {
    stock: detail.stock,
    ringkasan,
    latest_price: detail.latest_price
      ? {
          ts: detail.latest_price.ts,
          close: detail.latest_price.close,
          change_pct: detail.latest_price.change_pct,
          volume: detail.latest_price.volume,
        }
      : null,
    indicator: ind
      ? {
          ts: ind.ts,
          vwap: ind.vwap,
          ema9: ind.ema9,
          ema20: ind.ema20,
          rsi7: ind.rsi7,
          rsi14: ind.rsi14,
          macd_hist: ind.macd_hist,
          atr14: ind.atr14,
          rvol: ind.rvol,
          supports: ind.supports,
          resistances: ind.resistances,
        }
      : null,
    latest_intraday_vwap: detail.latest_intraday_vwap,
    score: detail.score
      ? {
          score: detail.score.score,
          category: CATEGORY_LABEL[detail.score.category],
          eligible: detail.score.eligible,
          excluded_reasons: detail.score.excluded_reasons,
          as_of: detail.score.as_of,
          scoring_config_version: detail.score.scoring_config_version,
          technical_score: detail.score.technical_score,
          volume_liquidity_score: detail.score.volume_liquidity_score,
          fundamental_score: detail.score.fundamental_score,
          ml_score: detail.score.ml_score,
          components: {
            technical: detail.score.breakdown.technical.components,
            volume_liquidity: detail.score.breakdown.volume_liquidity.components,
            fundamental: detail.score.breakdown.fundamental,
            ml: detail.score.breakdown.ml,
          },
          flags: detail.score.breakdown.flags.map((flag) => FLAG_LABEL[flag] ?? flag),
        }
      : null,
    fundamentals: detail.fundamentals,
    signals: detail.signals.slice(0, 3),
    meta: withMeta(detail.meta),
  };
}

const GATE_LABEL: Record<string, string> = {
  oos_profit_factor_gt_1_3: "profit factor OOS > 1,3",
  oos_net_return_positive: "net return OOS positif",
  oos_max_drawdown_lt_15_pct: "max drawdown OOS < 15%",
  positive_in_at_least_2_regimes: "positif di minimal 2 regime",
  not_concentrated: "tidak terkonsentrasi pada satu saham",
  significant_sample: "sampel signifikan",
};

async function toolBuyCandidates(args: Record<string, unknown>) {
  const rows = await getScannerScores();
  if (rows.length === 0) return { error: "Skor scanner belum tersedia." };
  const result = buildBuyCandidates(rows);
  const limit = Math.min(Math.max(Math.trunc(asNumber(args.limit) ?? 5), 1), 15);
  const shown = result.candidates.slice(0, limit);
  const snapshot = await getLatestSnapshot();
  const ringkasan = [
    `Ada ${result.candidates.length} saham yang memenuhi kriteria kandidat dari ${result.eligibleCount} saham eligible.`,
    ...shown.map(
      (c) =>
        `${c.rank}. ${c.row.code} (${c.row.name}, ${c.row.sector}): skor ${formatNumber(c.row.score, 2)}, harga ${formatRp(c.plan.entry)} (${formatPctSigned(c.row.breakdown.metrics.change_pct)}), RVOL ${formatNumber(c.row.breakdown.metrics.rvol, 2)}x, RSI ${formatNumber(c.row.breakdown.metrics.rsi14, 1)}. Level referensi: SL ${formatRp(c.plan.stop_loss)} (${formatPct(c.plan.stop_pct)}), target ${formatRp(c.plan.take_profit)} (${formatPct(c.plan.target_pct)}), RR bersih ${formatNumber(c.plan.rr_net, 2)}:1. Alasan: ${c.reasons.slice(0, 3).join("; ")}.`,
    ),
    "Catatan: ini hasil screening berbasis data EOD, bukan rekomendasi atau sinyal terverifikasi; backtest belum lolos gate.",
  ];
  return {
    criteria: CANDIDATE_CRITERIA,
    total_candidates: result.candidates.length,
    eligible_count: result.eligibleCount,
    returned: shown.length,
    ringkasan,
    candidates: shown.map((c) => ({
      rank: c.rank,
      ticker: c.row.code,
      name: c.row.name,
      sector: c.row.sector,
      score: c.row.score,
      category: CATEGORY_LABEL[c.row.category],
      close: c.row.breakdown.metrics.close,
      change_pct: c.row.breakdown.metrics.change_pct,
      rvol: c.row.breakdown.metrics.rvol,
      rsi14: c.row.breakdown.metrics.rsi14,
      reasons: c.reasons,
      cautions: c.cautions,
      plan: c.plan,
    })),
    meta: snapshot?.meta ? withMeta(snapshot.meta) : withMeta(rows[0].meta),
  };
}

async function toolBacktest(args: Record<string, unknown>) {
  const mode = args.mode === "morning" ? "morning" : "overnight";
  const strategyMode = mode === "morning" ? "morning_intraday" : "overnight_close_to_open";
  const result = await getLatestBacktest(strategyMode);
  if (!result) {
    return {
      error:
        mode === "morning"
          ? "Belum ada hasil backtest Mode A. Jalankan npm run worker:backtest -- --mode morning."
          : "Belum ada hasil backtest Mode B. Jalankan npm run worker:backtest -- --mode overnight.",
    };
  }
  const { metrics, strategy } = result;
  const pick = (m: typeof metrics.overall) => ({
    total_trades: m.total_trades,
    win_rate_pct: m.win_rate_pct,
    profit_factor: m.profit_factor,
    net_return_pct: m.net_return_pct,
    max_drawdown_pct: m.max_drawdown_pct,
    net_pnl: m.net_pnl,
    avg_profit: m.avg_profit,
    avg_loss: m.avg_loss,
    total_fees: m.total_fees,
    sharpe: m.sharpe,
  });
  const metricsText = (label: string, m: typeof metrics.overall) =>
    `${label}: ${m.total_trades} trade, win rate ${formatNumber(m.win_rate_pct)}%, profit factor ${formatNumber(m.profit_factor)}, net return ${formatPctSigned(m.net_return_pct)}, max drawdown ${formatNumber(m.max_drawdown_pct)}%, net P/L ${formatRp(m.net_pnl)}, total biaya ${formatRp(m.total_fees)}.`;
  const gateKeys = Object.keys(metrics.gates).filter((k) => k !== "all_passed");
  const passed = gateKeys.filter((k) => metrics.gates[k]).map((k) => GATE_LABEL[k] ?? k);
  const failed = gateKeys.filter((k) => !metrics.gates[k]).map((k) => GATE_LABEL[k] ?? k);
  const ringkasan = [
    `Backtest ${strategy.label} (${mode === "morning" ? "Mode A" : "Mode B"}), periode ${result.period_start} s.d. ${result.period_end}, in-sample sampai ${result.split_date}.`,
    metricsText("Keseluruhan", metrics.overall),
    metricsText("Out-of-sample", metrics.out_of_sample),
    `Status gate: ${metrics.gates.all_passed ? "SEMUA LOLOS" : "BELUM LOLOS SEMUA"}. Lolos: ${passed.join(", ") || "tidak ada"}. Belum lolos: ${failed.join(", ") || "tidak ada"}.`,
    `Biaya: komisi beli ${formatPct(strategy.fees.buy_commission * 100)}, komisi jual ${formatPct(strategy.fees.sell_commission * 100)}, levy ${formatPct(strategy.fees.levy * 100)}, pajak penjualan ${formatPct(strategy.fees.sales_tax * 100)}, slippage ${formatPct(strategy.slippage_pct * 100)} per sisi. Modal ${formatRp(strategy.capital)}, maks ${strategy.max_positions} posisi, min skor ${strategy.min_score}, min rata-rata nilai transaksi ${formatRp(strategy.min_avg_value)}.`,
    `Konsentrasi: ${metrics.concentration.distinct_tickers} saham berbeda, ${metrics.concentration.profitable_tickers} profitabel, saham teratas ${metrics.concentration.top_ticker ?? "-"} (${formatNumber(metrics.concentration.top_ticker_profit_share !== null ? metrics.concentration.top_ticker_profit_share * 100 : null)}%). Sampel signifikan: ${metrics.significant ? "ya" : "tidak"}.`,
  ];
  return {
    id: result.id,
    ringkasan,
    created_at: result.created_at,
    period_start: result.period_start,
    period_end: result.period_end,
    split_date: result.split_date,
    strategy: {
      mode: strategy.mode,
      label: strategy.label,
      fees: strategy.fees,
      slippage_pct: strategy.slippage_pct,
      capital: strategy.capital,
      max_positions: strategy.max_positions,
      min_score: strategy.min_score,
      min_avg_value: strategy.min_avg_value,
      decision_time: strategy.decision_time ?? null,
      exit_time: strategy.exit_time ?? null,
    },
    overall: pick(metrics.overall),
    out_of_sample: pick(metrics.out_of_sample),
    per_regime_oos: metrics.per_regime_oos,
    concentration: metrics.concentration,
    gates: metrics.gates,
    significant: metrics.significant,
    notes: metrics.notes,
    recent_trades: result.trades.slice(-3).map((t) => ({
      ticker: t.ticker,
      entry_date: t.entry_date,
      exit_date: t.exit_date,
      entry_time: t.entry_time ?? null,
      exit_time: t.exit_time ?? null,
      entry_price: t.entry_price,
      exit_price: t.exit_price,
      net_pnl: t.net_pnl,
      return_pct: t.return_pct,
      regime: t.regime,
    })),
    meta: withMeta({
      source: "backtest_results",
      data_quality: "eod",
      as_of: result.created_at,
      is_stale: false,
    }),
  };
}

async function toolCalculateRisk(args: Record<string, unknown>) {
  const capital = asNumber(args.capital);
  const entry = asNumber(args.entry);
  const stopLoss = asNumber(args.stop_loss);
  const takeProfit = asNumber(args.take_profit);
  const riskPct = asNumber(args.risk_per_trade_pct);
  if (capital === null || entry === null || stopLoss === null) {
    return { error: "capital, entry, dan stop_loss wajib berupa angka." };
  }
  try {
    const result = calculateRisk({
      capital,
      entry,
      stop_loss: stopLoss,
      take_profit: takeProfit,
      risk_per_trade_pct: riskPct ?? undefined,
    });
    const ringkasan = [
      `Ukuran posisi: ${result.lots} lot (${result.shares} lembar) = ${formatRp(result.position_value)} (${formatPct(result.position_pct_of_capital)} dari modal).`,
      `Total beli termasuk biaya: ${formatRp(result.buy_total)} (biaya beli ${formatRp(result.buy_fee)}).`,
      `Harga breakeven: ${formatRp(result.breakeven_price)} (${formatPct(result.breakeven_pct)} di atas entry).`,
      `Jika stop loss: P/L bersih ${formatRp(result.stop.net_pnl)} (${formatPct(result.stop.net_return_pct)} dari nilai beli; ${formatPct(result.stop.loss_pct_of_capital)} dari total modal).`,
      result.target
        ? `Jika take profit: P/L bersih ${formatRp(result.target.net_pnl)} (${formatPct(result.target.net_return_pct)} dari nilai beli).`
        : "Take profit tidak diisi.",
      result.rr_net !== null
        ? `Risk/reward bersih: ${result.rr_net.toLocaleString("id-ID")} : 1 (gross ${result.rr_gross?.toLocaleString("id-ID")} : 1).`
        : "Risk/reward belum dapat dihitung tanpa take profit.",
      ...result.warnings.map((warning) => `Peringatan: ${warning}`),
    ];
    return { ...result, ringkasan };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Gagal menghitung risiko." };
  }
}

export async function executeTool(name: string, args: Record<string, unknown>): Promise<unknown> {
  switch (name) {
    case "get_market_overview":
      return toolMarketOverview();
    case "screen_stocks":
      return toolScreenStocks(args);
    case "get_stock_detail":
      return toolStockDetail(args);
    case "get_buy_candidates":
      return toolBuyCandidates(args);
    case "get_backtest":
      return toolBacktest(args);
    case "calculate_risk":
      return toolCalculateRisk(args);
    default:
      return { error: `Tool '${name}' tidak dikenal.` };
  }
}
