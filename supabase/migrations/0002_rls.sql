-- Row Level Security untuk CekSaham.
-- Data pasar: baca publik (anon + authenticated), tulis hanya service role (tanpa policy tulis).
-- Data pribadi: hanya pemilik (auth.uid()).

alter table stocks enable row level security;
alter table stock_prices enable row level security;
alter table technical_indicators enable row level security;
alter table fundamentals enable row level security;
alter table stock_scores enable row level security;
alter table market_snapshots enable row level security;
alter table stock_predictions enable row level security;
alter table trading_signals enable row level security;
alter table scoring_configs enable row level security;
alter table data_ingestion_runs enable row level security;

alter table profiles enable row level security;
alter table watchlists enable row level security;
alter table watchlist_items enable row level security;
alter table alerts enable row level security;
alter table alert_events enable row level security;
alter table portfolios enable row level security;
alter table trading_journals enable row level security;
alter table backtest_results enable row level security;

-- Data pasar: publik boleh membaca.
drop policy if exists "public read stocks" on stocks;
create policy "public read stocks" on stocks for select to anon, authenticated using (true);
drop policy if exists "public read stock_prices" on stock_prices;
create policy "public read stock_prices" on stock_prices for select to anon, authenticated using (true);
drop policy if exists "public read technical_indicators" on technical_indicators;
create policy "public read technical_indicators" on technical_indicators for select to anon, authenticated using (true);
drop policy if exists "public read fundamentals" on fundamentals;
create policy "public read fundamentals" on fundamentals for select to anon, authenticated using (true);
drop policy if exists "public read stock_scores" on stock_scores;
create policy "public read stock_scores" on stock_scores for select to anon, authenticated using (true);
drop policy if exists "public read market_snapshots" on market_snapshots;
create policy "public read market_snapshots" on market_snapshots for select to anon, authenticated using (true);
drop policy if exists "public read stock_predictions" on stock_predictions;
create policy "public read stock_predictions" on stock_predictions for select to anon, authenticated using (true);
drop policy if exists "public read trading_signals" on trading_signals;
create policy "public read trading_signals" on trading_signals for select to anon, authenticated using (true);

-- Data pribadi: hanya pemilik.
drop policy if exists "profiles owner all" on profiles;
create policy "profiles owner all" on profiles for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "watchlists owner all" on watchlists;
create policy "watchlists owner all" on watchlists for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "watchlist_items owner all" on watchlist_items;
create policy "watchlist_items owner all" on watchlist_items for all to authenticated
  using (exists (select 1 from watchlists w where w.id = watchlist_id and w.user_id = auth.uid()))
  with check (exists (select 1 from watchlists w where w.id = watchlist_id and w.user_id = auth.uid()));

drop policy if exists "alerts owner all" on alerts;
create policy "alerts owner all" on alerts for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "alert_events owner all" on alert_events;
create policy "alert_events owner all" on alert_events for all to authenticated
  using (exists (select 1 from alerts a where a.id = alert_id and a.user_id = auth.uid()))
  with check (exists (select 1 from alerts a where a.id = alert_id and a.user_id = auth.uid()));

drop policy if exists "portfolios owner all" on portfolios;
create policy "portfolios owner all" on portfolios for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "trading_journals owner all" on trading_journals;
create policy "trading_journals owner all" on trading_journals for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "backtest_results owner all" on backtest_results;
create policy "backtest_results owner all" on backtest_results for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
