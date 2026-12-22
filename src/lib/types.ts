export type DataQuality = "realtime" | "delayed_15m" | "eod" | "unknown";

export type MarketMeta = {
  source: string;
  data_quality: DataQuality;
  as_of: string;
  is_stale: boolean;
};

export type ScoreCategory =
  | "strong_potential"
  | "positive"
  | "neutral"
  | "weak"
  | "high_risk";

export type ScoreMetrics = {
  close: number | null;
  change_pct: number | null;
  rvol: number | null;
  volume_zscore: number | null;
  rsi7: number | null;
  rsi14: number | null;
  ema9: number | null;
  ema20: number | null;
  macd_hist: number | null;
  atr14: number | null;
  bb_upper: number | null;
  bb_mid: number | null;
  bb_lower: number | null;
  vwap: number | null;
  avg_value_20d: number;
  supports: number[];
  resistances: number[];
};

export type ScoreBreakdown = {
  technical: { score: number; components: Record<string, number> };
  volume_liquidity: { score: number; components: Record<string, number> };
  fundamental: { score: number; incomplete: boolean };
  ml: { score: number; enabled: boolean; reason: string };
  flags: string[];
  metrics: ScoreMetrics;
};

export type ScoredStock = {
  ticker: string;
  code: string;
  name: string;
  sector: string;
  tier: string;
  status: string;
  as_of: string;
  score: number;
  category: ScoreCategory;
  technical_score: number;
  volume_liquidity_score: number;
  fundamental_score: number;
  ml_score: number;
  eligible: boolean;
  excluded_reasons: string[];
  breakdown: ScoreBreakdown;
  scoring_config_version: string;
  meta: MarketMeta;
};

export type SnapshotItem = {
  ticker: string;
  code: string;
  name: string;
  sector: string;
  close: number;
  change_pct: number | null;
  volume: number;
  value: number;
};

export type SectorPerformance = {
  sector: string;
  avg_change_pct: number;
  count: number;
};

export type SnapshotSummary = {
  advancers: number;
  decliners: number;
  unchanged: number;
  total_stocks: number;
  regime_detail: {
    regime: string | null;
    ema50: number | null;
    return_60d: number | null;
  };
};

export type MarketSnapshot = {
  as_of: string;
  ihsg_value: number | null;
  ihsg_change_pct: number | null;
  regime: string | null;
  summary: SnapshotSummary;
  top_gainers: SnapshotItem[];
  top_losers: SnapshotItem[];
  top_volume: SnapshotItem[];
  top_value: SnapshotItem[];
  sector_performance: SectorPerformance[];
  meta: MarketMeta;
};

export type PriceBar = {
  ts: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

export type IndicatorPoint = {
  ts: string;
  vwap: number | null;
  ema9: number | null;
  ema20: number | null;
  rsi7: number | null;
  rsi14: number | null;
  macd: number | null;
  macd_signal: number | null;
  macd_hist: number | null;
  bb_upper: number | null;
  bb_mid: number | null;
  bb_lower: number | null;
  atr14: number | null;
  rvol: number | null;
  volume_zscore: number | null;
  supports: number[];
  resistances: number[];
};

export type Fundamentals = {
  as_of: string;
  per: number | null;
  pbv: number | null;
  roe: number | null;
  roa: number | null;
  der: number | null;
  eps: number | null;
  npm: number | null;
  current_ratio: number | null;
  source: string;
};

export type SignalRow = {
  id: number;
  type: "buy" | "sell";
  status: string;
  signal_price: number;
  take_profit: number | null;
  stop_loss: number | null;
  created_at: string;
  expires_at: string | null;
  reasons: string[];
};

export type StockDetail = {
  stock: {
    id: string;
    ticker: string;
    code: string;
    name: string;
    sector: string;
    tier: string;
    status: string;
  };
  latest_price: (PriceBar & { change_pct: number | null }) | null;
  latest_indicator: IndicatorPoint | null;
  latest_intraday_vwap: { vwap: number | null; ts: string } | null;
  score: ScoredStock | null;
  fundamentals: Fundamentals | null;
  signals: SignalRow[];
  meta: MarketMeta;
};

export type ScoringConfig = {
  version: string;
  weights: Record<string, number>;
  params: Record<string, unknown>;
};

export type BacktestFees = {
  buy_commission: number;
  sell_commission: number;
  levy: number;
  sales_tax: number;
};

export type BacktestStrategyConfig = {
  strategy: string;
  mode: string;
  label: string;
  fees: BacktestFees;
  slippage_pct: number;
  capital: number;
  max_positions: number;
  min_score: number;
  min_price: number;
  min_avg_value: number;
  min_history: number;
  ara_pct: number;
  arb_pct: number;
  max_volume_participation: number;
  max_gap_days: number;
  train_ratio: number;
  min_trades_significant: number;
  max_ticker_profit_share: number;
  min_profitable_tickers: number;
  min_profit_factor: number;
  max_drawdown_pct: number;
  decision_time?: string;
  exit_time?: string;
  min_trading_days?: number;
  rvol_window?: number;
};

export type BacktestTrade = {
  ticker: string;
  entry_date: string;
  exit_date: string;
  entry_time?: string | null;
  exit_time?: string | null;
  entry_price: number;
  exit_price: number;
  shares: number;
  lots: number;
  buy_value: number;
  buy_fee: number;
  sell_value: number;
  sell_fee: number;
  net_pnl: number;
  return_pct: number | null;
  score: number;
  regime: string;
  exit_reason: string;
};

export type BacktestMetrics = {
  total_trades: number;
  wins: number;
  losses: number;
  win_rate_pct: number | null;
  avg_profit: number | null;
  avg_loss: number | null;
  profit_factor: number | null;
  has_losses: boolean;
  gross_profit: number;
  gross_loss: number;
  net_pnl: number;
  total_fees: number;
  avg_return_pct: number | null;
  initial_equity: number;
  final_equity: number;
  net_return_pct: number | null;
  max_drawdown_pct: number;
  sharpe: number | null;
  trading_days: number;
};

export type BacktestRegimeMetric = {
  total_trades: number;
  win_rate_pct: number | null;
  profit_factor: number | null;
  net_pnl: number;
  avg_return_pct: number | null;
};

export type BacktestEquityPoint = {
  date: string;
  equity: number;
};

export type BacktestResult = {
  id: string;
  created_at: string;
  period_start: string | null;
  period_end: string | null;
  strategy: BacktestStrategyConfig;
  metrics: {
    overall: BacktestMetrics;
    in_sample: BacktestMetrics;
    out_of_sample: BacktestMetrics;
    per_regime: Record<string, BacktestRegimeMetric>;
    per_regime_oos: Record<string, BacktestRegimeMetric>;
    concentration: {
      distinct_tickers: number;
      profitable_tickers: number;
      top_ticker: string | null;
      top_ticker_profit_share: number | null;
      top5_profit_share: number | null;
    };
    gates: Record<string, boolean>;
    significant: boolean;
    positive_regimes_oos: number;
    notes: string[];
    equity_curve?: BacktestEquityPoint[];
  };
  trades: BacktestTrade[];
  split_date: string | null;
};

export type BacktestSummary = {
  id: string;
  created_at: string;
  period_start: string | null;
  period_end: string | null;
  strategy: Pick<BacktestStrategyConfig, "strategy" | "mode" | "label" | "capital" | "max_positions">;
  overall: BacktestMetrics;
  out_of_sample: BacktestMetrics;
  gates: Record<string, boolean>;
  significant: boolean;
};
