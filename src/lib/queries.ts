import { query } from "./db";
import { buildMeta } from "./market";
import type {
  BacktestMetrics,
  BacktestResult,
  BacktestStrategyConfig,
  BacktestSummary,
  BacktestTrade,
  Fundamentals,
  IndicatorPoint,
  MarketMeta,
  MarketSnapshot,
  PriceBar,
  ScoreBreakdown,
  ScoreCategory,
  ScoredStock,
  ScoringConfig,
  SectorPerformance,
  SignalRow,
  SnapshotItem,
  SnapshotSummary,
  StockDetail,
} from "./types";

type Row = Record<string, unknown>;

function num(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function numRequired(value: unknown): number {
  return num(value) ?? 0;
}

function iso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  if (value === null || value === undefined || value === "") return "";
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? String(value) : date.toISOString();
}

function asJson<T>(value: unknown, fallback: T): T {
  return (value ?? fallback) as T;
}

const EMPTY_BREAKDOWN: ScoreBreakdown = {
  technical: { score: 0, components: {} },
  volume_liquidity: { score: 0, components: {} },
  fundamental: { score: 0, incomplete: true },
  ml: { score: 0, enabled: false, reason: "" },
  flags: [],
  metrics: {
    close: null,
    change_pct: null,
    rvol: null,
    volume_zscore: null,
    rsi7: null,
    rsi14: null,
    ema9: null,
    ema20: null,
    macd_hist: null,
    atr14: null,
    bb_upper: null,
    bb_mid: null,
    bb_lower: null,
    vwap: null,
    avg_value_20d: 0,
    supports: [],
    resistances: [],
  },
};

export async function getLatestSnapshot(): Promise<MarketSnapshot | null> {
  const rows = await query<Row>(
    "select * from market_snapshots order by as_of desc, id desc limit 1",
  );
  const row = rows[0];
  if (!row) return null;
  const asOf = iso(row.as_of);
  return {
    as_of: asOf,
    ihsg_value: num(row.ihsg_value),
    ihsg_change_pct: num(row.ihsg_change_pct),
    regime: row.regime === null ? null : String(row.regime),
    summary: asJson<SnapshotSummary>(row.summary_json, {
      advancers: 0,
      decliners: 0,
      unchanged: 0,
      total_stocks: 0,
      regime_detail: { regime: null, ema50: null, return_60d: null },
    }),
    top_gainers: asJson<SnapshotItem[]>(row.top_gainers_json, []),
    top_losers: asJson<SnapshotItem[]>(row.top_losers_json, []),
    top_volume: asJson<SnapshotItem[]>(row.top_volume_json, []),
    top_value: asJson<SnapshotItem[]>(row.top_value_json, []),
    sector_performance: asJson<SectorPerformance[]>(row.sector_performance_json, []),
    meta: buildMeta(String(row.source ?? "unknown"), String(row.data_quality ?? "unknown"), asOf),
  };
}

export async function getActiveScoringConfig(): Promise<ScoringConfig | null> {
  const rows = await query<Row>(
    "select version, weights_json, params_json from scoring_configs where is_active order by created_at desc limit 1",
  );
  const row = rows[0];
  if (!row) return null;
  return {
    version: String(row.version),
    weights: asJson<Record<string, number>>(row.weights_json, {}),
    params: asJson<Record<string, unknown>>(row.params_json, {}),
  };
}

function mapScoredRow(row: Row): ScoredStock {
  const asOf = iso(row.as_of);
  return {
    ticker: String(row.ticker),
    code: String(row.code),
    name: String(row.name),
    sector: String(row.sector),
    tier: String(row.tier),
    status: String(row.status),
    as_of: asOf,
    score: numRequired(row.score),
    category: row.category as ScoreCategory,
    technical_score: numRequired(row.technical_score),
    volume_liquidity_score: numRequired(row.volume_liquidity_score),
    fundamental_score: numRequired(row.fundamental_score),
    ml_score: numRequired(row.ml_score),
    eligible: Boolean(row.eligible),
    excluded_reasons: asJson<string[]>(row.excluded_reasons_json, []),
    breakdown: asJson<ScoreBreakdown>(row.breakdown_json, EMPTY_BREAKDOWN),
    scoring_config_version: String(row.scoring_config_version),
    meta: buildMeta(
      String(row.source ?? "unknown"),
      String(row.data_quality ?? "unknown"),
      asOf,
    ),
  };
}

export async function getScannerScores(): Promise<ScoredStock[]> {
  const rows = await query<Row>(`
    with latest_score as (
      select distinct on (ss.stock_id)
        ss.as_of, ss.score, ss.category, ss.technical_score, ss.volume_liquidity_score,
        ss.fundamental_score, ss.ml_score, ss.eligible, ss.excluded_reasons_json,
        ss.breakdown_json, ss.scoring_config_version, ss.data_quality, ss.source,
        st.ticker, st.code, st.name, st.sector, st.tier, st.status
      from stock_scores ss
      join stocks st on st.id = ss.stock_id
      order by ss.stock_id, ss.as_of desc, ss.created_at desc
    )
    select * from latest_score
    order by score desc, ticker asc
  `);
  return rows.map(mapScoredRow);
}

export type ScannerFilter = {
  view: "eligible" | "excluded" | "all";
  sector?: string;
  category?: string;
  q?: string;
};

export function filterScores(rows: ScoredStock[], filters: ScannerFilter): ScoredStock[] {
  const needle = filters.q?.trim().toLowerCase();
  return rows.filter((row) => {
    if (filters.view === "eligible" && !row.eligible) return false;
    if (filters.view === "excluded" && row.eligible) return false;
    if (filters.sector && row.sector !== filters.sector) return false;
    if (filters.category && row.category !== filters.category) return false;
    if (needle) {
      const haystack = `${row.ticker} ${row.code} ${row.name}`.toLowerCase();
      if (!haystack.includes(needle)) return false;
    }
    return true;
  });
}

function mapIndicatorRow(row: Row): IndicatorPoint {
  return {
    ts: iso(row.ts),
    vwap: num(row.vwap),
    ema9: num(row.ema9),
    ema20: num(row.ema20),
    rsi7: num(row.rsi7),
    rsi14: num(row.rsi14),
    macd: num(row.macd),
    macd_signal: num(row.macd_signal),
    macd_hist: num(row.macd_hist),
    bb_upper: num(row.bb_upper),
    bb_mid: num(row.bb_mid),
    bb_lower: num(row.bb_lower),
    atr14: num(row.atr14),
    rvol: num(row.rvol),
    volume_zscore: num(row.volume_zscore),
    supports: asJson<number[]>(row.support_json, []),
    resistances: asJson<number[]>(row.resistance_json, []),
  };
}

function mapPriceRow(row: Row): PriceBar & { source: string; data_quality: string } {
  return {
    ts: iso(row.ts),
    open: numRequired(row.open),
    high: numRequired(row.high),
    low: numRequired(row.low),
    close: numRequired(row.close),
    volume: numRequired(row.volume),
    source: String(row.source ?? "unknown"),
    data_quality: String(row.data_quality ?? "unknown"),
  };
}

export async function getStockDetail(input: string): Promise<StockDetail | null> {
  const raw = decodeURIComponent(input).trim().toUpperCase();
  const stockRows = await query<Row>(
    "select id, ticker, code, name, sector, tier, status from stocks where upper(ticker) = $1 or upper(code) = $1 limit 1",
    [raw],
  );
  const stockRow = stockRows[0];
  if (!stockRow) return null;
  const stock = {
    id: String(stockRow.id),
    ticker: String(stockRow.ticker),
    code: String(stockRow.code),
    name: String(stockRow.name),
    sector: String(stockRow.sector),
    tier: String(stockRow.tier),
    status: String(stockRow.status),
  };

  const priceRows = await query<Row>(
    `select ts, open, high, low, close, volume, source, data_quality
     from stock_prices
     where stock_id = $1 and interval = '1d' and is_valid
     order by ts desc limit 2`,
    [stock.id],
  );
  const latest = priceRows[0] ? mapPriceRow(priceRows[0]) : null;
  const prev = priceRows[1] ? mapPriceRow(priceRows[1]) : null;
  const changePct =
    latest && prev && prev.close > 0 ? (latest.close / prev.close - 1) * 100 : null;

  const indicatorRows = await query<Row>(
    `select * from technical_indicators
     where stock_id = $1 and interval = '1d'
     order by ts desc limit 1`,
    [stock.id],
  );
  const latestIndicator = indicatorRows[0] ? mapIndicatorRow(indicatorRows[0]) : null;

  const intradayRows = await query<Row>(
    `select ts, vwap from technical_indicators
     where stock_id = $1 and interval = '5m'
     order by ts desc limit 1`,
    [stock.id],
  );
  const latestIntradayVwap = intradayRows[0]
    ? { vwap: num(intradayRows[0].vwap), ts: iso(intradayRows[0].ts) }
    : null;

  const scoreRows = await query<Row>(
    `select as_of, score, category, technical_score, volume_liquidity_score, fundamental_score,
            ml_score, eligible, excluded_reasons_json, breakdown_json, scoring_config_version,
            data_quality, source
     from stock_scores
     where stock_id = $1
     order by as_of desc, created_at desc
     limit 1`,
    [stock.id],
  );
  const score = scoreRows[0]
    ? mapScoredRow({
        ...scoreRows[0],
        ticker: stock.ticker,
        code: stock.code,
        name: stock.name,
        sector: stock.sector,
        tier: stock.tier,
        status: stock.status,
      })
    : null;

  const fundRows = await query<Row>(
    `select as_of, per, pbv, roe, roa, der, eps, npm, current_ratio, source
     from fundamentals where stock_id = $1 order by as_of desc limit 1`,
    [stock.id],
  );
  const fundamentals: Fundamentals | null = fundRows[0]
    ? {
        as_of: iso(fundRows[0].as_of),
        per: num(fundRows[0].per),
        pbv: num(fundRows[0].pbv),
        roe: num(fundRows[0].roe),
        roa: num(fundRows[0].roa),
        der: num(fundRows[0].der),
        eps: num(fundRows[0].eps),
        npm: num(fundRows[0].npm),
        current_ratio: num(fundRows[0].current_ratio),
        source: String(fundRows[0].source),
      }
    : null;

  const signalRows = await query<Row>(
    `select id, type, status, signal_price, take_profit, stop_loss, created_at, expires_at, reasons_json
     from trading_signals where stock_id = $1 order by created_at desc limit 10`,
    [stock.id],
  );
  const signals: SignalRow[] = signalRows.map((row) => ({
    id: Number(row.id),
    type: row.type as "buy" | "sell",
    status: String(row.status),
    signal_price: numRequired(row.signal_price),
    take_profit: num(row.take_profit),
    stop_loss: num(row.stop_loss),
    created_at: iso(row.created_at),
    expires_at: row.expires_at ? iso(row.expires_at) : null,
    reasons: asJson<string[]>(row.reasons_json, []),
  }));

  const meta: MarketMeta = latest
    ? buildMeta(latest.source, latest.data_quality, latest.ts)
    : { source: "tidak tersedia", data_quality: "unknown", as_of: "", is_stale: true };

  return {
    stock,
    latest_price: latest
      ? {
          ts: latest.ts,
          open: latest.open,
          high: latest.high,
          low: latest.low,
          close: latest.close,
          volume: latest.volume,
          change_pct: changePct,
        }
      : null,
    latest_indicator: latestIndicator,
    latest_intraday_vwap: latestIntradayVwap,
    score,
    fundamentals,
    signals,
    meta,
  };
}

export type ChartInterval = "1d" | "5m";

export async function getChartData(
  stockId: string,
  interval: ChartInterval,
  limit = 180,
): Promise<{ bars: PriceBar[]; indicators: IndicatorPoint[]; meta: MarketMeta | null }> {
  const safeLimit = Math.max(20, Math.min(limit, 400));
  const priceRows = await query<Row>(
    `select ts, open, high, low, close, volume, source, data_quality
     from stock_prices
     where stock_id = $1 and interval = $2 and is_valid
     order by ts desc limit $3`,
    [stockId, interval, safeLimit],
  );
  const barsDesc = priceRows.map(mapPriceRow);
  const bars = barsDesc
    .slice()
    .reverse()
    .map(({ source: _source, data_quality: _quality, ...bar }) => bar);

  const indicatorRows = await query<Row>(
    `select * from technical_indicators
     where stock_id = $1 and interval = $2
     order by ts desc limit $3`,
    [stockId, interval, safeLimit],
  );
  const indicators = indicatorRows.map(mapIndicatorRow).reverse();

  const newest = barsDesc[0];
  const meta = newest ? buildMeta(newest.source, newest.data_quality, newest.ts) : null;
  return { bars, indicators, meta };
}

export async function getHealthSummary() {
  const snapshotRows = await query<Row>(
    "select as_of, data_quality, source from market_snapshots order by as_of desc, id desc limit 1",
  );
  const countRows = await query<Row>(`
    select
      (select count(*) from stocks where tier <> 'index')::int as stocks,
      (select count(*) from stock_prices where interval = '1d' and is_valid)::int as daily_bars,
      (select count(*) from stock_prices where interval = '5m' and is_valid)::int as intraday_bars,
      (select count(*) from stock_scores)::int as scores,
      (select count(*) from trading_signals where status = 'active')::int as active_signals
  `);
  const runRows = await query<Row>(
    "select job_type, status, started_at, finished_at from data_ingestion_runs order by started_at desc limit 5",
  );
  const snapshot = snapshotRows[0];
  return {
    snapshot: snapshot
      ? {
          as_of: iso(snapshot.as_of),
          data_quality: String(snapshot.data_quality),
          source: String(snapshot.source),
        }
      : null,
    counts: {
      stocks: numRequired(countRows[0]?.stocks),
      daily_bars: numRequired(countRows[0]?.daily_bars),
      intraday_bars: numRequired(countRows[0]?.intraday_bars),
      scores: numRequired(countRows[0]?.scores),
      active_signals: numRequired(countRows[0]?.active_signals),
    },
    recent_runs: runRows.map((row) => ({
      job_type: String(row.job_type),
      status: String(row.status),
      started_at: iso(row.started_at),
      finished_at: row.finished_at ? iso(row.finished_at) : null,
    })),
  };
}

type BacktestRow = {
  id: string;
  created_at: Date | string;
  period_start: Date | string | null;
  period_end: Date | string | null;
  strategy_config_json: unknown;
  metrics_json: unknown;
  trades_json: unknown;
};

function toDateOnly(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const text = String(value);
  return text.length >= 10 ? text.slice(0, 10) : text;
}

function mapBacktestSummary(row: BacktestRow): BacktestSummary {
  const strategy = asJson<Record<string, unknown>>(row.strategy_config_json, {});
  const metrics = asJson<Record<string, unknown>>(row.metrics_json, {});
  const overall = asJson<BacktestMetrics>(metrics.overall, {} as BacktestMetrics);
  const oos = asJson<BacktestMetrics>(metrics.out_of_sample, {} as BacktestMetrics);
  return {
    id: String(row.id),
    created_at: iso(row.created_at),
    period_start: toDateOnly(row.period_start),
    period_end: toDateOnly(row.period_end),
    strategy: {
      strategy: String(strategy.strategy ?? ""),
      mode: String(strategy.mode ?? ""),
      label: String(strategy.label ?? ""),
      capital: numRequired(strategy.capital),
      max_positions: numRequired(strategy.max_positions),
    },
    overall,
    out_of_sample: oos,
    gates: asJson<Record<string, boolean>>(metrics.gates, {}),
    significant: Boolean(metrics.significant),
  };
}

export async function listBacktests(limit = 10, mode?: string): Promise<BacktestSummary[]> {
  const safeLimit = Math.min(Math.max(limit, 1), 50);
  const rows = await query<BacktestRow>(
    `select id, created_at, period_start::text as period_start, period_end::text as period_end, strategy_config_json, metrics_json, trades_json
     from backtest_results
     where ($2::text is null or strategy_config_json->>'mode' = $2)
     order by created_at desc limit $1`,
    [safeLimit, mode ?? null],
  );
  return rows.map(mapBacktestSummary);
}

export async function getBacktest(id: string): Promise<BacktestResult | null> {
  const rows = await query<BacktestRow>(
    `select id, created_at, period_start::text as period_start, period_end::text as period_end, strategy_config_json, metrics_json, trades_json
     from backtest_results where id = $1 limit 1`,
    [id],
  );
  const row = rows[0];
  if (!row) return null;
  const strategy = asJson<BacktestStrategyConfig>(row.strategy_config_json, {} as BacktestStrategyConfig);
  const metrics = asJson<BacktestResult["metrics"]>(row.metrics_json, {} as BacktestResult["metrics"]);
  const trades = asJson<BacktestTrade[]>(row.trades_json, []);
  const equity = Array.isArray(metrics.equity_curve) ? metrics.equity_curve : undefined;
  const splitDate =
    equity && equity.length > 0 && typeof strategy.train_ratio === "number"
      ? equity[Math.min(Math.max(Math.floor(equity.length * strategy.train_ratio), 0), equity.length - 1)]?.date ?? null
      : null;
  return {
    id: String(row.id),
    created_at: iso(row.created_at),
    period_start: toDateOnly(row.period_start),
    period_end: toDateOnly(row.period_end),
    strategy,
    metrics: { ...metrics, equity_curve: equity },
    trades,
    split_date: splitDate,
  };
}

export async function getLatestBacktest(mode?: string): Promise<BacktestResult | null> {
  const rows = await query<BacktestRow>(
    `select id, created_at, period_start::text as period_start, period_end::text as period_end, strategy_config_json, metrics_json, trades_json
     from backtest_results
     where ($1::text is null or strategy_config_json->>'mode' = $1)
     order by created_at desc limit 1`,
    [mode ?? null],
  );
  const row = rows[0];
  if (!row) return null;
  return getBacktest(String(row.id));
}
