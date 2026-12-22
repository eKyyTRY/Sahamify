<div align="center">

# CekSaham

**Platform screening, analisis, dan sinyal saham BEI untuk strategi intraday _Morning Buy, Afternoon Sell_.**

[![Next.js](https://img.shields.io/badge/Next.js_16-000000?style=flat-square&logo=next.js&logoColor=white)](#)
[![React 19](https://img.shields.io/badge/React_19-61DAFB?style=flat-square&logo=react&logoColor=white)](#)
[![TypeScript](https://img.shields.io/badge/TypeScript_strict-3178C6?style=flat-square&logo=typescript&logoColor=white)](#)
[![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS_4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](#)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)](#)
[![Python](https://img.shields.io/badge/Python_3-3776AB?style=flat-square&logo=python&logoColor=white)](#)
[![License](https://img.shields.io/badge/License-MIT-green?style=flat-square)](#)

</div>

---

## Tentang CekSaham

CekSaham adalah alat kerja untuk trader ritel Indonesia — bukan mesin peramal saham. Platform ini menyaring saham BEI yang likuid dan menunjukkan momentum, menampilkan alasan transparan di balik setiap skor dan sinyal, lalu menguji apakah sinyal tersebut benar-benar punya _edge_ setelah biaya transaksi dan slippage.

### Prinsip kerja

| Yang dilakukan | Yang tidak dilakukan |
| --- | --- |
| Menyaring saham likuid dengan momentum terukur | Memberikan rekomendasi personal investasi |
| Menampilkan skor & probabilitas yang dapat dijelaskan dan dikalibrasi | Menjamin keuntungan atau prediksi pasti |
| Menguji strategi lewat backtest jujur (biaya, slippage, no look-ahead) | Mengeksekusi order otomatis ke broker |
| Membantu manajemen risiko & pencatatan transaksi | Menjadi penyedia data real-time (MVP: delayed/EOD) |

---

## Fitur Utama

- **Pre-Market Scanner** — Ranking saham otomatis sebelum pasar buka (tersedia sebelum 08:45 WIB) berdasarkan momentum, volume, likuiditas, dan skor teknikal.
- **Stock Detail Analysis** — Grafik candlestick + volume (Lightweight Charts), overlay VWAP/EMA/BB, panel RSI/MACD, support & resistance, ringkasan fundamental, skor + breakdown komponen.
- **Stock Scoring 0–100** — Empat komponen terbobot: Technical (40%), Volume & Liquidity (25%), Fundamental (10%), ML (25%). Bobot versioned, dapat dijelaskan, dan dikalibrasi lewat backtest.
- **Backtest Engine** — Walk-forward, fee-aware (komisi + levy + PPh), slippage, pembulatan lot, batas ARA/ARB, eksekusi next-bar. Metrik per regime pasar.
- **Prediction Engine** — Model ML (LogReg/GBM) dengan probabilitas terkalibrasi, horizon 15m–EOD, expiry, faktor pendukung (SHAP). Wajib lolos gate kelayakan sebelum dipakai.
- **Risk Calculator** — Ukuran posisi berdasarkan modal & risiko per trade, TP/SL, R/R, biaya transaksi, estimasi P/L bersih.
- **AI Assistant** — Asisten chat berbasis Groq untuk bertanya tentang saham, indikator, dan kondisi pasar.
- **Market Overview** — IHSG, top gainers/losers/volume/value, ringkasan regime, performa sektor.
- **Data Freshness Badge** — Setiap tampilan pasar menyertakan label kualitas data: Real-time / Delayed ±15 mnt / EOD / Data basi.

---

## Arsitektur

```
┌─────────────────────┐     ┌──────────────────────┐     ┌─────────────────────┐
│  Market Data        │     │  Python Worker       │     │  Supabase /         │
│  Provider Layer     │────▶│  (scheduler/cron)    │────▶│  PostgreSQL         │
│  · YahooProvider    │     │  · ingest            │     │  · market data      │
│  · LicensedProvider │     │  · validate/clean    │     │  · analysis results │
└─────────────────────┘     │  · indicators        │     │  · user data (RLS)  │
                            │  · scoring           │     └─────────┬───────────┘
                            │  · prediction        │               │
                            │  · backtest          │               │ Realtime
                            └──────────────────────┘               │
                                                                   ▼
┌─────────────────────┐     ┌──────────────────────┐     ┌─────────────────────┐
│  Browser            │◀───▶│  Next.js App Router  │◀───▶│  Next.js API        │
│  Dashboard, Chart,  │     │  RSC + Client        │     │  Route Handlers     │
│  Scanner, Journal   │     │  Tailwind, Zustand   │     │  Auth (Supabase)    │
└─────────────────────┘     └──────────────────────┘     └─────────────────────┘
```

**Pemisahan tanggung jawab:**

- **Next.js** hanya membaca hasil olahan dan mengelola data pengguna — tidak menghitung indikator berat atau menjalankan model saat request.
- **Python Worker** berjalan terpisah (container/VM/cron) dan menulis ke PostgreSQL via service role. Semua job idempoten.
- **Supabase Realtime** menyiarkan perubahan baris yang sudah masuk DB — tidak membuat data Yahoo menjadi real-time.
- **Provider Abstraction** — Engine analisis hanya menerima DataFrame ter-normalisasi, bukan objek provider. Mengganti sumber data tidak mengubah engine.

---

## Tech Stack

| Lapisan | Teknologi |
| --- | --- |
| Frontend | Next.js 16 (App Router), React 19, TypeScript strict, Tailwind CSS 4 |
| Charting | TradingView Lightweight Charts |
| Database | PostgreSQL (embedded-postgres untuk dev lokal / Supabase untuk produksi) |
| Backend API | Next.js Route Handlers, Zod validation |
| AI | Groq (model Qwen / GPT-OSS) — server-only |
| Data Worker | Python 3, yfinance, pandas, scikit-learn, LightGBM |
| Auth | Supabase Auth + Row Level Security (RLS) |
| Validasi | Walk-forward backtest, fee-aware labeling, kalibrasi probabilitas |

---

## Struktur Proyek

```
.
├── src/
│   ├── app/
│   │   ├── (app)/                # Halaman: overview, scanner, detail, backtest, kandidat, AI
│   │   ├── api/                  # Route Handlers: market, scanner, stocks, backtests, ai, health
│   │   ├── globals.css           # Token warna semantik (tema gelap & terang)
│   │   ├── layout.tsx
│   │   └── not-found.tsx
│   ├── components/
│   │   ├── ai/                   # AiAssistant
│   │   ├── candidates/           # CandidateList
│   │   ├── market/               # LiveQuote, PriceChange, StockTable
│   │   ├── scanner/              # ScannerFilters, ScannerTable
│   │   ├── shell/                # AppShell, SidebarNav, SessionClock, ThemeToggle
│   │   ├── stock/                # StockChart, ScoreBreakdown, Sparkline
│   │   └── ui/                   # CategoryBadge, DataFreshnessBadge, EmptyState, PageSkeleton
│   └── lib/
│       ├── ai/                   # Groq client + tools
│       ├── db.ts                 # Koneksi PostgreSQL
│       ├── format.ts             # Format Rupiah, persentase, waktu WIB
│       ├── market.ts             # Utilitas pasar BEI
│       ├── queries.ts            # Query database
│       ├── quotes.ts             # Fetch harga real-time/delayed
│       ├── risk.ts               # Kalkulator posisi & biaya
│       ├── session.ts            # Jam sesi BEI (Pra-buka, Sesi 1, Istirahat, Sesi 2, Tutup)
│       └── types.ts              # Tipe bersama
├── worker/                       # Python data worker
│   ├── providers/                # MarketDataProvider protocol + YahooProvider
│   ├── jobs/                     # ingest, compute, backtest
│   ├── tests/                    # Unit test: indicators, scoring, backtest, validation
│   ├── indicators.py             # VWAP, EMA, RSI, MACD, BB, ATR, RVOL, S/R
│   ├── scoring.py                # Stock Score 0–100
│   ├── backtest.py               # Walk-forward engine
│   ├── validate.py               # Validasi & pembersihan data
│   └── config.py
├── supabase/
│   ├── migrations/
│   │   ├── 0001_schema.sql       # Skema: stocks, prices, indicators, scores, signals, dll
│   │   └── 0002_rls.sql          # Row Level Security policies
│   ├── seed.sql                  # Universe saham IDX
│   └── idx_stocks.csv            # Daftar saham BEI
├── scripts/
│   └── db.mjs                    # Manajemen embedded-postgres (start/stop/migrate/seed)
├── AGENTS.md                     # Panduan untuk AI agent
├── DESIGN.md                     # Arah visual: token warna, tipografi, layout
├── PRD.md                        # Requirement lengkap (21 bagian)
└── PROMPT.md                     # Prompt siap pakai
```

---

## Quick Start

### Prasyarat

- Node.js 18+
- Python 3.11+ dengan `yfinance`, `pandas`, `scikit-learn`, `lightgbm`
- Tidak perlu install PostgreSQL — proyek memakai **embedded-postgres** untuk dev lokal

### Instalasi

```bash
# 1. Clone
git clone git@github.com:eKyyTRY/Sahamify.git
cd Sahamify

# 2. Install dependensi
npm install

# 3. Siapkan environment
cp .env.example .env.local
# Edit .env.local sesuai kebutuhan (opsional: GROQ_API_KEY, DATASECTORS_API_KEY)

# 4. Setup database (embedded-postgres + migrasi + seed)
npm run db:setup
```

### Menjalankan

```bash
# Frontend + API (otomatis start embedded-postgres via predev)
npm run dev

# Python worker (terpisah)
pip install yfinance pandas scikit-learn lightgbm
npm run worker:ingest    # Ingest data OHLCV dari Yahoo Finance
npm run worker:compute   # Hitung indikator + skor
npm run worker:backtest  # Jalankan backtest

# Test worker
npm run worker:test
```

### Skrip tersedia

| Skrip | Fungsi |
| --- | --- |
| `npm run dev` | Start dev server (auto-start embedded-postgres) |
| `npm run build` | Build produksi |
| `npm run lint` | Typecheck (tsc --noEmit) |
| `npm run db:setup` | Setup database lengkap (start + migrate + seed) |
| `npm run db:start` / `db:stop` / `db:status` | Kelola embedded-postgres |
| `npm run db:migrate` | Jalankan migrasi SQL |
| `npm run db:seed` | Isi universe saham IDX |
| `npm run db:reset` | Reset database |
| `npm run worker:ingest` | Ingest data OHLCV |
| `npm run worker:compute` | Hitung indikator + skor |
| `npm run worker:backtest` | Jalankan backtest |
| `npm run worker:test` | Unit test Python |

---

## Aturan Domain BEI

CekSaham mengikuti aturan Bursa Efek Indonesia secara ketat:

| Aturan | Implementasi |
| --- | --- |
| Jam perdagangan | Sen–Jum: Sesi 1 09:00–12:00, Sesi 2 13:30–15:49 WIB. Scanner pre-market selesai sebelum 08:45 |
| 1 lot = 100 lembar | Pembulatan ukuran posisi ke bawah per lot |
| Tick size bertingkat | Validasi harga terhadap tick size |
| ARA/ARB | Backtest tidak mengisi order di luar batas; saham ARA tidak bisa entry |
| Settlement T+2 | Peringatan kelayakan eksekusi day-trading |
| Biaya round-trip ritel ≈ 0,5–0,6% | Komisi beli 0,15%, jual 0,25%, levy 0,043%, PPh final 0,1% (dapat dikonfigurasi) |
| Konvensi warna | **Merah = naik, Hijau = turun** (standar Indonesia, bukan konvensi AS) |

---

## Stock Score

```
StockScore = 0.40 × Technical
           + 0.25 × VolumeLiquidity
           + 0.10 × Fundamental
           + 0.25 × ML
```

| Rentang | Kategori |
| --- | --- |
| 80–100 | Strong Potential |
| 65–79 | Positive |
| 50–64 | Neutral |
| 35–49 | Weak |
| 0–34 | High Risk |

**Integritas scoring:**

- Tidak ada skor tanpa `as_of` dan `scoring_config_version`.
- Hard gate (likuiditas, data stale, suspend, ARA) hanya menekan/menyembunyikan sinyal — tidak menaikkan skor.
- Bobot tidak boleh diubah tanpa menjalankan ulang backtest.
- Bila model ML belum lolos gate kelayakan, bobot dialihkan: Technical 55, Volume 30, Fundamental 15, ML 0.

---

## Backtest & Validasi

| Aturan | Ketentuan |
| --- | --- |
| Eksekusi | Sinyal dihitung di penutupan bar `t`; eksekusi di pembukaan bar `t+1` |
| Look-ahead | Dilarang memakai data setelah `t` untuk fitur, indikator, atau label |
| Biaya | Komisi + levy + pajak |
| Slippage | Default 0,1–0,3% per sisi (dapat dikonfigurasi) |
| Split | Walk-forward; test period tidak pernah dipakai untuk memilih parameter |
| Minimum sampel | Laporan ditandai "tidak signifikan" bila < 30 trade |

**Gate kelayakan strategi MVP:** Profit factor out-of-sample > 1,3 · Max drawdown < 15% · Net return positif setelah biaya · Konsisten di ≥2 regime · Tidak bergantung pada <5 saham.

---

## Gate Kelayakan Model ML

Model ML baru dipakai dalam Stock Score setelah lolos **semua** syarat:

1. Out-of-sample profit factor > 1,3 dengan biaya & slippage
2. Net return positif pada minimal 2 regime pasar
3. Tidak ada satu saham/periode yang mendominasi > 40% total profit
4. Kalibrasi dapat diterima (ECE ≤ 0,05 atau lebih baik dari baseline)
5. Mengalahkan baseline rule-based pada metrik ekonomi yang sama

Jika gate gagal: MLScore = 0, bobot dialihkan, hasil dilaporkan apa adanya.

---

## Desain Visual

CekSaham memakai bahasa visual "papan transaksi" — seperti lembar rekening dan ticker tape di meja trader. Karakternya tenang, padat, dan jujur.

- **Tema gelap** sebagai default (trader memantau layar berjam-jam)
- **IBM Plex Sans** untuk teks, **IBM Plex Mono** untuk angka (tabular-nums)
- **Tanpa glassmorphism, glow, emoji, atau animasi dekoratif**
- Warna semantik pasar: merah = naik, hijau = turun (konvensi BEI)
- Setiap tampilan pasar wajib menampilkan badge kualitas data
- Detail lengkap di [`DESIGN.md`](DESIGN.md)

---

## Dokumentasi

| Dokumen | Isi |
| --- | --- |
| [`PRD.md`](PRD.md) | Requirement lengkap: 21 bagian mencakup fungsional, non-fungsional, database, API, UI/UX |
| [`DESIGN.md`](DESIGN.md) | Arah visual: token warna, tipografi, layout, motion, kejujuran konten |
| [`AGENTS.md`](AGENTS.md) | Panduan untuk AI agent: persona, skill, aturan inti |
| [`PROMPT.md`](PROMPT.md) | Prompt siap pakai untuk pengembangan |

---

## Disclaimer

> **CekSaham adalah informasi pendukung keputusan, bukan jaminan keuntungan.** Keputusan transaksi dan risiko sepenuhnya milik pengguna. Semua probabilitas yang ditampilkan bersifat terkalibrasi dan diuji out-of-sample, tetapi pasar selalu mengandung ketidakpastian. Data MVP berasal dari Yahoo Finance (delayed) dan akan bermigrasi ke provider berlisensi sebelum komersialisasi publik.

---

<div align="center">

**Dibuat untuk trader ritel Indonesia yang serius tentang disiplin dan manajemen risiko.**

</div>
