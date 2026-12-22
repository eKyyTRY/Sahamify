---
name: ceksaham-fullstack
description: Panduan utama pengembangan repo CekSaham (platform screening, analisis, dan sinyal saham BEI). Muat untuk tugas apa pun di repo ini: fitur, halaman, API, database, worker Python, styling, atau perbaikan bug.
---

# CekSaham Full-Stack

Bertindak sebagai senior frontend engineer sekaligus trader saham Indonesia profesional. Pahami alur data, jaga konsistensi desain, verifikasi dengan perintah nyata, dan kirim perubahan yang sesuai konvensi repo.

## Urutan baca

1. `PRD.md`: requirement, fase, spesifikasi scoring, prediksi, backtest, skema database, kontrak API.
2. `DESIGN.md`: arah visual, token, dial, konvensi warna pasar Indonesia.
3. Skill tambahan sesuai tugas: `ceksaham-trader` + `ceksaham-quant` untuk domain trading, `ceksaham-ui` + `ceksaham-frontend` untuk UI, `ceksaham-copy` untuk teks, `ceksaham-qa` sebelum menyatakan selesai.

## Snapshot proyek

- **Produk:** CekSaham, platform screening dan analisis saham BEI untuk intraday Morning Buy, Afternoon Sell.
- **Strategi:** Mode A intraday Morning Buy–Afternoon Sell (engine backtest 5m tersedia di `worker/backtest.py`; histori 5m Yahoo terbatas ±60 hari) dan Mode B overnight Afternoon Buy–Next Morning Sell.
- **Stack target:** Next.js App Router + React + TypeScript strict + Tailwind CSS 4; Supabase PostgreSQL, Auth, Realtime; Python worker terpisah untuk ingestion, indikator, scoring, prediksi, dan backtest.
- **Bahasa:** UI, pesan error, dan laporan dalam Bahasa Indonesia. Istilah teknis pasar (VWAP, RVOL, ARA, ARB) boleh dipakai dengan penjelasan singkat saat pertama muncul.
- **Sumber data tahap awal:** Yahoo Finance via `yfinance`, berlabel delayed/EOD. Penyedia real-time berlisensi masuk di F6 lewat abstraksi provider.
- **Python:** mesin ini memakai Python 3.14. Banyak wheel ML belum tersedia untuk 3.14; untuk worker yang membutuhkan scikit-learn/XGBoost/pandas-ta gunakan venv Python 3.11 atau 3.12.

## Struktur repo saat ini

Scaffold F0–F1 + backtest Mode A (beli pagi, jual sore) dan Mode B (beli sore, jual pagi) + asisten AI Groq (tool calling read-only) sudah ada. Universe berisi 951 saham BEI + `^JKSE`. Halaman/route/worker untuk fase berikutnya (`signals`, `watchlist`, `risk`, `journal`, `settings`, `login`, ML, provider realtime berlisensi) belum dibuat.

```text
src/
  app/
    (app)/                    # halaman aplikasi dengan shell navigasi
      layout.tsx
      page.tsx                # Market Overview (Suspense + PageSkeleton)
      scanner/page.tsx        # Scanner Pra-Pasar (filter via URL search params)
      stocks/[ticker]/page.tsx
      backtest/page.tsx       # Hasil backtest Mode A/B (tab mode, gate, metrik IS/OOS, trade)
      tanya-ai/page.tsx       # Halaman tanya asisten AI
      kandidat/page.tsx       # Daftar Kandidat Beli (screening + alasan + level referensi)
      error.tsx
    api/
      health/route.ts
      market/overview/route.ts
      scanner/route.ts
      stocks/[ticker]/route.ts
      stocks/[ticker]/prices/route.ts
      stocks/[ticker]/indicators/route.ts
      backtests/route.ts
      backtests/[id]/route.ts
      ai/chat/route.ts        # POST tanya AI: tool calling Groq, guardrail, rate limit
      quotes/route.ts         # GET harga terbaru Yahoo (delayed_15m) untuk 1-30 simbol
    layout.tsx
    not-found.tsx
    globals.css               # token tema gelap/terang, .num, .table-scroll
  components/
    shell/                    # AppShell, SidebarNav, SessionClock, ThemeToggle
    ui/                       # DataFreshnessBadge, EmptyState, CategoryBadge, PageSkeleton
    ai/                       # AiAssistant (chat panel, dipasang di halaman saham/scanner/backtest/tanya-ai)
    market/                   # PriceChange, StockTable, LiveQuote (polling harga terbaru saat jam bursa)
    stock/                    # Sparkline, ScoreBreakdown, StockChart (Lightweight Charts)
    scanner/                  # ScannerFilters, ScannerTable
  lib/
    db.ts                     # pool pg + query<T>()
    queries.ts                # query baca untuk halaman & API
    format.ts                 # format Rupiah, persen, volume, waktu WIB
    market.ts                 # label kualitas data/kategori/flag/regime, isStale, buildMeta, isIdxMarketOpen
    quotes.ts                 # harga terbaru: DataSectors 1m bila DATASECTORS_API_KEY ada, fallback Yahoo chart 1m (cache 15 dtk, label realtime/delayed/eod jujur)
    risk.ts                   # kalkulator lot/biaya/breakeven/RR fee-aware (dipakai tool calculate_risk)
    ai/groq.ts                # klien Groq chat completions + rantai fallback model
    ai/tools.ts               # definisi tool read-only + eksekusi (overview, screen, detail, buy candidates, backtest, risk)
    candidates.ts             # buildBuyCandidates: kriteria kandidat beli + level entry/SL/target + RR bersih fee-aware
    session.ts                # sesi bursa WIB
    types.ts
worker/
  config.py
  db.py
  validate.py                 # validasi OHLCV + karantina baris invalid
  indicators.py               # EMA, RSI, MACD, BB, ATR, VWAP, RVOL, z-score, S/R
  scoring.py                  # score-v1-rule-based
  market.py                   # regime IHSG, helper angka
  backtest.py                 # engine Mode A (5m pagi–sore) & Mode B (harian sore–pagi): fitur kausal, fee, slippage, lot, ARB, metrik, gate
  providers/
    base.py                   # Protocol MarketDataProvider + capabilities
    yahoo.py                  # YahooProvider (yfinance)
  jobs/
    ingest.py                 # OHLCV harian batch + 5m core, filter sesi reguler BEI
    compute.py                # indikator, skor, market snapshot
    backtest.py               # jalankan backtest (--mode overnight|morning), simpan ke backtest_results
  tests/                      # unittest worker (30 test)
supabase/
  migrations/0001_schema.sql
  migrations/0002_rls.sql
  seed.sql                    # 951 saham BEI + ^JKSE, scoring config awal
  idx_stocks.csv              # sumber universe: kode, nama, sektor IDX-IC, tier, listing date
scripts/
  db.mjs                      # embedded Postgres lokal: start/stop/reset/migrate/seed
PRD.md
DESIGN.md
AGENTS.md
PROMPT.md
```

## Perintah

| Tugas | Perintah |
| --- | --- |
| Dev server (auto-start DB lokal) | `npm run dev` |
| Build produksi | `npm run build` |
| Typecheck (lint) | `npm run lint` (`tsc --noEmit`) |
| Database lokal | `npm run db:start`, `db:stop`, `db:reset`, `db:migrate`, `db:seed` |
| Ingest OHLCV | `npm run worker:ingest` (opsi: `-- --symbols BBCA --no-intraday`) |
| Hitung indikator + skor + snapshot | `npm run worker:compute` |
| Backtest Mode A (pagi–sore) | `npm run worker:ingest -- --no-daily --intraday-period 60d` lalu `npm run worker:backtest -- --mode morning` |
| Backtest Mode B (sore–pagi) | `npm run worker:backtest -- --mode overnight` (default) |
| Test worker | `npm run worker:test` |
| Asisten AI | Isi `GROQ_API_KEY` (opsional `GROQ_MODEL`, `GROQ_FALLBACK_MODELS`) di `.env.local`; endpoint `POST /api/ai/chat`, halaman `/tanya-ai` |
| Harga real-time | Isi `DATASECTORS_API_KEY` di `.env.local` (DataSectors chart-saham 1m latest, simbol indeks `IHSG`). Tanpa key/kuota habis, fallback Yahoo (delayed ±15 mnt). Label `realtime` hanya bila umur data <= 2 menit saat jam bursa. Kuota free DataSectors 20 req/hari; Starter Pro 5.000 req/hari |
| Worker langsung | `python3 -m worker.jobs.ingest` / `compute` / `backtest` |

Database lokal memakai `embedded-postgres` di port 5433 (`.pgdata`, DB `ceksaham`, lihat `.env.local`). Migrasi SQL kompatibel Supabase; skrip lokal membuat stub `auth.users`, `auth.uid()`, dan role `anon`/`authenticated`.

Setelah perubahan kode, jalankan typecheck dan `npm run worker:test` bila worker berubah. Setelah perubahan UI, buka halaman yang berubah dan periksa tema gelap dan terang serta mobile.

## Arsitektur dan aturan data

1. **Next.js membaca hasil olahan, bukan menghitung berat.** Indikator, scoring, prediksi, dan backtest dijalankan worker Python dan disimpan ke PostgreSQL. Route Handler hanya membaca, memvalidasi, dan mengelola data pengguna.
2. **Setiap respons data pasar wajib membawa metadata:**
   ```ts
   type MarketMeta = {
     source: string;
     data_quality: "realtime" | "delayed_15m" | "eod" | "unknown";
     as_of: string;      // ISO 8601 dengan zona WIB
     is_stale: boolean;
   };
   ```
   Jangan mengembalikan angka pasar tanpa metadata ini. UI wajib menampilkan kualitas data dan status basi.
3. **Provider abstraction.** Kode analisis hanya menerima DataFrame ter-normalisasi (`ts, open, high, low, close, adj_close, volume`) dan tidak mengimpor `yfinance` langsung. Semua akses provider lewat `MarketDataProvider`. Indeks (`tier='index'`, mis. `^JKSE`) boleh bervolume 0 saat validasi; data harian Yahoo untuk hari terakhir kadang terlambat finalisasi sehingga snapshot bisa tertinggal bila `compute` dijalankan sebelum ingest selesai.
3b. **AI hanya menjelaskan, tidak menghitung.** `POST /api/ai/chat` memanggil tool read-only (`get_market_overview`, `screen_stocks`, `get_stock_detail`, `get_backtest`, `calculate_risk`) dan meneruskan `MarketMeta` ke `data_notes`. Putaran pertama memakai `tool_choice: "required"`. Semua angka dari tool, termasuk field `ringkasan` yang harus disalin apa adanya. Jangan pernah menambah tool yang menulis data atau membocorkan secret.
4. **Semua angka uang fee-aware.** Rumus biaya, ukuran posisi, dan P/L ada di satu modul (`src/lib/risk.ts` untuk TypeScript dan modul padanannya di worker), diuji dengan contoh PRD §21.1.
5. **Hard gate pasar.** Saham gagal filter likuiditas, suspend, ARA, data basi, atau prediksi kedaluwarsa tidak boleh menghasilkan sinyal baru. Alasan penolakan dicatat.
6. **Tidak ada look-ahead.** Fitur dan sinyal hanya memakai data sampai waktu `t`. Backtest mengeksekusi di bar `t+1`. Detail di `ceksaham-quant`.
7. **RLS untuk semua tabel pengguna.** Service role hanya di server (worker, route internal). Jangan pernah mengekspor service key ke client. Jangan log secret.
8. **Penulisan data pasar lewat worker** dengan kunci unik `(stock_id, interval, ts)` agar idempoten. Setiap job menulis catatan ke `data_ingestion_runs`.

## Konvensi kode

- TypeScript strict, tanpa `any`. Gunakan tipe bersama di `src/lib/types.ts`.
- Server Components default. `"use client"` hanya untuk state, efek, event handler, chart, dan kontrol interaktif.
- Validasi input API dengan Zod. Format error konsisten: `{ error: { code, message } }`.
- Query database terparameterisasi. Tidak ada interpolasi string input pengguna.
- Server Component yang butuh data segar memakai `export const dynamic = "force-dynamic"` atau mekanisme refresh yang setara.
- Filter scanner disimpan di URL search params agar bisa dibagikan dan di-refresh.
- Tailwind memakai token di `DESIGN.md` (`bg-card`, `text-muted`, `border-line`, `text-up`, `text-down`, `bg-accent`), bukan warna mentah. Ukuran font minimum 12px.
- Komentar hanya untuk menjelaskan alasan, batasan, atau perilaku non-obvious. Tanpa komentar yang mengulang kode, tanpa banner dekoratif.
- Tidak menambah dependency atau abstraksi yang tidak dibutuhkan tugas.

## Alur kerja

1. **Baca dulu:** `PRD.md` bagian terkait, `DESIGN.md`, komponen dan query di sekitar perubahan.
2. **Rencanakan alur data:** halaman -> query/route -> tabel -> worker (bila ada). Pastikan batas server/client bersih.
3. **Implementasi minimal:** ikuti pola yang ada, jangan refactor kode yang tidak berhubungan.
4. **Verifikasi:** typecheck, test yang relevan, jalankan halaman, periksa state (memuat, kosong, error, data basi, sukses), kedua tema, dan mobile. Detail di `ceksaham-qa`.
5. **Lapor dalam Bahasa Indonesia:** apa yang berubah, bagaimana diverifikasi, apa yang belum diverifikasi, dan risiko lanjutan.

## Tugas umum

- **Tambah halaman:** buat route di `src/app/(app)/...`, ekspor `metadata`, ambil data di Server Component, pakai ulang shell dan komponen yang ada, tambahkan item navigasi hanya bila halamannya nyata.
- **Tambah endpoint:** route handler di `src/app/api/...`, validasi input, panggil lapisan data, kembalikan metadata pasar bila berisi data pasar, tangani error dengan format konsisten.
- **Tambah indikator:** definisikan rumus dan periode di `ceksaham-quant`, implementasi di worker, simpan ke `technical_indicators` dengan `config_version`, tampilkan di panel indikator dan chart, tambahkan test nilai.
- **Ubah skema:** tambah migrasi idempoten (`create table if not exists`, `alter table ... add column if not exists`), perbarui tipe, query, seed, dan kebijakan RLS.
- **Ubah bobot scoring:** jangan edit langsung di kode. Buat versi `scoring_configs` baru, jalankan backtest, catat hasil, baru aktifkan.
- **Tambah komponen chart:** ikuti `ceksaham-frontend` (dynamic import, resize, cleanup, token warna, waktu WIB).

## Definition of Done

- Fitur bekerja di dev server dan sesuai `PRD.md`.
- Data mengalir lewat lapisan yang benar dengan validasi dan metadata kualitas data.
- Tidak ada data, angka, sinyal, atau status palsu di UI.
- State kosong, memuat, error, dan data basi tertangani.
- Token desain, konvensi warna pasar Indonesia, dan ukuran font minimum 12px dipatuhi.
- Typecheck dan test lulus; halaman terverifikasi di tema gelap dan terang serta mobile.
- Tidak ada secret yang ikut ter-commit; tidak ada file tidak terkait yang berubah.
