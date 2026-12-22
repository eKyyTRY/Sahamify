-- CekSaham base schema (idempotent). Fase F0-F1 + tabel fase berikutnya.

create extension if not exists pgcrypto;

create table if not exists stocks (
  id uuid primary key default gen_random_uuid(),
  ticker text not null unique,
  code text not null,
  name text not null,
  sector text not null default 'Lainnya',
  sub_sector text,
  tier text not null default 'core' check (tier in ('core', 'extended', 'index', 'excluded')),
  status text not null default 'active' check (status in ('active', 'suspended', 'delisted')),
  listing_date date,
  updated_at timestamptz not null default now()
);
create index if not exists idx_stocks_tier on stocks (tier);

create table if not exists stock_prices (
  id bigserial primary key,
  stock_id uuid not null references stocks (id) on delete cascade,
  interval text not null check (interval in ('1m', '5m', '15m', '30m', '1h', '1d')),
  ts timestamptz not null,
  open numeric(18, 4) not null,
  high numeric(18, 4) not null,
  low numeric(18, 4) not null,
  close numeric(18, 4) not null,
  adj_close numeric(18, 4),
  volume bigint not null default 0,
  source text not null default 'yahoo',
  data_quality text not null default 'eod' check (data_quality in ('realtime', 'delayed_15m', 'eod', 'unknown')),
  fetched_at timestamptz not null default now(),
  is_valid boolean not null default true,
  invalid_reason text,
  unique (stock_id, interval, ts)
);
create index if not exists idx_stock_prices_lookup on stock_prices (stock_id, interval, ts desc);
create index if not exists idx_stock_prices_ts on stock_prices (interval, ts desc);

create table if not exists technical_indicators (
  id bigserial primary key,
  stock_id uuid not null references stocks (id) on delete cascade,
  interval text not null,
  ts timestamptz not null,
  vwap numeric(18, 4),
  ema9 numeric(18, 4),
  ema20 numeric(18, 4),
  rsi7 numeric(10, 4),
  rsi14 numeric(10, 4),
  macd numeric(18, 4),
  macd_signal numeric(18, 4),
  macd_hist numeric(18, 4),
  bb_upper numeric(18, 4),
  bb_mid numeric(18, 4),
  bb_lower numeric(18, 4),
  atr14 numeric(18, 4),
  rvol numeric(12, 4),
  volume_zscore numeric(12, 4),
  support_json jsonb,
  resistance_json jsonb,
  computed_at timestamptz not null default now(),
  config_version text not null default 'ind-v1',
  unique (stock_id, interval, ts)
);
create index if not exists idx_indicators_lookup on technical_indicators (stock_id, interval, ts desc);

create table if not exists fundamentals (
  id bigserial primary key,
  stock_id uuid not null references stocks (id) on delete cascade,
  as_of date not null,
  per numeric(12, 4),
  pbv numeric(12, 4),
  roe numeric(12, 4),
  roa numeric(12, 4),
  der numeric(12, 4),
  eps numeric(18, 4),
  npm numeric(12, 4),
  current_ratio numeric(12, 4),
  source text not null default 'manual',
  unique (stock_id, as_of)
);

create table if not exists scoring_configs (
  id bigserial primary key,
  version text not null unique,
  weights_json jsonb not null,
  params_json jsonb not null default '{}'::jsonb,
  is_active boolean not null default false,
  backtest_run_id uuid,
  created_at timestamptz not null default now()
);

create table if not exists stock_scores (
  id bigserial primary key,
  stock_id uuid not null references stocks (id) on delete cascade,
  as_of timestamptz not null,
  score numeric(6, 2) not null,
  category text not null check (category in ('strong_potential', 'positive', 'neutral', 'weak', 'high_risk')),
  technical_score numeric(6, 2) not null,
  volume_liquidity_score numeric(6, 2) not null,
  fundamental_score numeric(6, 2) not null,
  ml_score numeric(6, 2) not null default 0,
  eligible boolean not null default true,
  excluded_reasons_json jsonb not null default '[]'::jsonb,
  breakdown_json jsonb not null default '{}'::jsonb,
  scoring_config_version text not null,
  data_quality text not null,
  source text not null,
  created_at timestamptz not null default now(),
  unique (stock_id, as_of, scoring_config_version)
);
create index if not exists idx_scores_asof on stock_scores (as_of desc, score desc);

create table if not exists market_snapshots (
  id bigserial primary key,
  as_of timestamptz not null,
  ihsg_value numeric(18, 4),
  ihsg_change_pct numeric(10, 4),
  regime text,
  summary_json jsonb not null default '{}'::jsonb,
  top_gainers_json jsonb not null default '[]'::jsonb,
  top_losers_json jsonb not null default '[]'::jsonb,
  top_volume_json jsonb not null default '[]'::jsonb,
  top_value_json jsonb not null default '[]'::jsonb,
  sector_performance_json jsonb not null default '[]'::jsonb,
  data_quality text not null default 'eod',
  source text not null default 'yahoo',
  created_at timestamptz not null default now()
);
create index if not exists idx_snapshots_asof on market_snapshots (as_of desc);

create table if not exists data_ingestion_runs (
  id bigserial primary key,
  job_type text not null,
  provider text not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'running' check (status in ('running', 'success', 'partial', 'failed')),
  rows_fetched integer not null default 0,
  rows_valid integer not null default 0,
  rows_invalid integer not null default 0,
  error_message text,
  details_json jsonb not null default '{}'::jsonb
);

create table if not exists stock_predictions (
  id bigserial primary key,
  stock_id uuid not null references stocks (id) on delete cascade,
  horizon text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  prob_up numeric(6, 4) not null,
  prob_down numeric(6, 4) not null,
  confidence text not null default 'low' check (confidence in ('low', 'medium', 'high')),
  price_low numeric(18, 4),
  price_high numeric(18, 4),
  momentum text,
  top_factors_json jsonb not null default '[]'::jsonb,
  model_version text not null,
  feature_snapshot_json jsonb not null default '{}'::jsonb,
  data_quality text not null,
  as_of timestamptz not null
);
create index if not exists idx_predictions_stock on stock_predictions (stock_id, created_at desc);

create table if not exists trading_signals (
  id bigserial primary key,
  stock_id uuid not null references stocks (id) on delete cascade,
  type text not null check (type in ('buy', 'sell')),
  status text not null default 'active' check (status in ('active', 'expired', 'triggered_tp', 'triggered_sl', 'cancelled')),
  signal_price numeric(18, 4) not null,
  entry_low numeric(18, 4),
  entry_high numeric(18, 4),
  take_profit numeric(18, 4),
  stop_loss numeric(18, 4),
  score numeric(6, 2),
  prob_up numeric(6, 4),
  reasons_json jsonb not null default '[]'::jsonb,
  prediction_id bigint references stock_predictions (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  closed_at timestamptz,
  close_reason text
);
create index if not exists idx_signals_status on trading_signals (status, created_at desc);

-- Data pribadi pengguna (wajib RLS, lihat 0002_rls.sql)
create table if not exists profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  default_capital numeric(18, 2) not null default 10000000,
  risk_per_trade_pct numeric(6, 3) not null default 1.0,
  fee_config_json jsonb not null default '{"buy_commission":0.0015,"sell_commission":0.0025,"levy":0.00043,"sales_tax":0.001,"slippage":0.002}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists watchlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null default 'Watchlist',
  created_at timestamptz not null default now()
);

create table if not exists watchlist_items (
  id bigserial primary key,
  watchlist_id uuid not null references watchlists (id) on delete cascade,
  stock_id uuid not null references stocks (id) on delete cascade,
  note text,
  sort_order integer not null default 0,
  added_at timestamptz not null default now(),
  unique (watchlist_id, stock_id)
);

create table if not exists alerts (
  id bigserial primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  stock_id uuid not null references stocks (id) on delete cascade,
  alert_type text not null,
  threshold_json jsonb not null default '{}'::jsonb,
  status text not null default 'active' check (status in ('active', 'triggered', 'disabled')),
  last_triggered_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists alert_events (
  id bigserial primary key,
  alert_id bigint not null references alerts (id) on delete cascade,
  triggered_at timestamptz not null default now(),
  value_json jsonb not null default '{}'::jsonb,
  message text
);

create table if not exists portfolios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null default 'Portofolio',
  cash_balance numeric(18, 2) not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists trading_journals (
  id bigserial primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  stock_id uuid not null references stocks (id) on delete cascade,
  signal_id bigint references trading_signals (id) on delete set null,
  buy_price numeric(18, 4) not null,
  sell_price numeric(18, 4),
  lots integer not null check (lots > 0),
  buy_at timestamptz not null,
  sell_at timestamptz,
  fees numeric(18, 2) not null default 0,
  gross_pnl numeric(18, 2),
  net_pnl numeric(18, 2),
  entry_reason text,
  exit_reason text,
  tags_json jsonb not null default '[]'::jsonb,
  evaluation text,
  created_at timestamptz not null default now()
);
create index if not exists idx_journals_user on trading_journals (user_id, buy_at desc);

create table if not exists backtest_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  strategy_config_json jsonb not null,
  period_start date,
  period_end date,
  metrics_json jsonb not null default '{}'::jsonb,
  trades_json jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
