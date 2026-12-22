# PRD — CekSaham: Indonesian Stock Screening, Prediction & Analysis Platform

| Field | Value |
|---|---|
| Nama Produk | CekSaham |
| Versi Dokumen | 1.0 (Draft) |
| Tanggal | 2026-12-22 |
| Status | Draft untuk direview |
| Bahasa Produk | Indonesia |
| Pasar | Bursa Efek Indonesia (BEI/IDX) |

---

## 1. Ringkasan Eksekutif

CekSaham adalah platform web untuk menyaring, menganalisis, dan memberi sinyal pendukung keputusan pada saham BEI, dengan fokus strategi intraday **Morning Buy, Afternoon Sell**. Platform menggabungkan data OHLCV (Yahoo Finance via `yfinance` pada tahap awal), indikator teknikal, analisis volume/likuiditas, filter fundamental, model machine learning, Stock Scoring 0–100, serta backtesting yang memperhitungkan biaya transaksi.

**Posisi produk yang jujur:** CekSaham bukan "mesin peramal saham". CekSaham adalah **alat screening dan disiplin trading** yang:
1. Menyaring saham likuid yang menunjukkan momentum,
2. Menampilkan alasan yang transparan di balik setiap skor dan sinyal,
3. Menguji apakah sinyal benar-benar punya *edge* setelah biaya dan slippage,
4. Membantu mengelola risiko dan mencatat hasil transaksi.

Semua probabilitas yang ditampilkan harus dikalibrasi dan diuji *out-of-sample*. Tidak ada jaminan keuntungan.

---

## 2. Latar Belakang & Masalah

Trader ritel intraday di BEI menghadapi:
- **Terlalu banyak pilihan**: >900 saham terdaftar, sebagian besar tidak likuid.
- **Informasi tersebar**: harga, volume, berita, fundamental, dan kondisi IHSG ada di tempat berbeda.
- **Keputusan emosional**: tidak ada proses baku untuk entry, exit, dan sizing.
- **Biaya tersembunyi**: komisi, levy, pajak, dan slippage sering diabaikan sehingga strategi terlihat profit di atas kertas tetapi rugi setelah biaya.
- **Klaim "AI prediksi saham" yang menyesatkan**: banyak produk menampilkan angka probabilitas tanpa kalibrasi atau bukti backtest.

Peluang: menyediakan alur kerja terstruktur (scan → analisis → sinyal → risiko → jurnal → evaluasi) dengan metodologi yang bisa diaudit.

---

## 3. Tujuan Produk & Non-Tujuan

### 3.1 Tujuan (Goals)
| ID | Tujuan | Indikator |
|---|---|---|
| G1 | Menyaring saham BEI secara otomatis berdasarkan momentum, volume, dan likuiditas | Scanner menghasilkan ranking harian; waktu proses < 5 menit untuk universe inti |
| G2 | Menyajikan skor dan probabilitas yang dapat dijelaskan dan dikalibrasi | Setiap skor/sinyal punya breakdown komponen dan versi konfigurasi |
| G3 | Membuktikan (atau menggugurkan) edge strategi lewat backtest jujur | Backtest walk-forward dengan biaya, slippage, tanpa look-ahead; laporan per regime |
| G4 | Membantu manajemen risiko dan pencatatan transaksi | Kalkulator posisi, TP/SL, R/R, dan trading journal tersedia |
| G5 | Menyiapkan arsitektur yang dapat berganti sumber data | Market Data Provider abstraction; tidak ada kode analisis yang bergantung langsung pada yfinance |

### 3.2 Non-Tujuan (Non-Goals)
- **Bukan** penasihat investasi berlisensi; tidak memberikan rekomendasi personal.
- **Bukan** sistem eksekusi order otomatis ke broker (transaksi tetap manual oleh pengguna).
- **Bukan** penjamin profit atau prediksi pasti.
- **Bukan** penyedia data real-time pada MVP (Yahoo Finance bersifat delayed; label kejujuran data wajib tampil).
- **Bukan** platform berita/sentimen media sosial pada MVP.
- **Bukan** aplikasi mobile native (web responsif sudah cukup).

---

## 4. Persona & User Stories

### 4.1 Persona
| Persona | Deskripsi | Kebutuhan Utama |
|---|---|---|
| **Trader Intraday (Primary)** | Trader ritel yang aktif di jam pasar, memakai Ajaib/Stockbit, modal Rp5–200 juta | Daftar saham potensial sebelum 09:00, sinyal entry/exit, TP/SL, kalkulator lot, jurnal |
| **Swing Trader (Secondary)** | Memegang posisi beberapa hari | Scanner harian, analisis teknikal + fundamental, alert |
| **Analis Pemula (Secondary)** | Sedang belajar | Penjelasan indikator, alasan sinyal, disclaimer jelas |

### 4.2 User Stories Kunci
- **US-01**: Sebagai trader, sebelum pasar buka saya ingin melihat daftar saham paling potensial beserta skornya, agar bisa menyiapkan watchlist pagi.
- **US-02**: Sebagai trader, saya ingin melihat alasan sebuah saham mendapat skor tinggi (indikator mana yang mendukung), agar saya bisa menilai sendiri.
- **US-03**: Sebagai trader, saya ingin tahu probabilitas kenaikan dan kapan prediksi itu kedaluwarsa, agar tidak memakai sinyal basi.
- **US-04**: Sebagai trader, saya ingin menghitung ukuran posisi berdasarkan modal dan batas risiko, agar tidak over-leverage.
- **US-05**: Sebagai trader, saya ingin mencatat transaksi dan melihat evaluasi win rate/profit saya, agar bisa memperbaiki proses.
- **US-06**: Sebagai pengguna, saya ingin memantau saham tertentu dan mendapat notifikasi saat kondisi terpenuhi.
- **US-07**: Sebagai pengguna, saya ingin menguji strategi pada data historis sebelum mempercayai sinyal.
- **US-08**: Sebagai pengguna, saya ingin tahu apakah data yang saya lihat delayed atau real-time.

---

## 5. Ruang Lingkup & Fase Rilis

### 5.1 Ringkasan Fase
| Fase | Fokus | Isi Utama | Gate Keluar |
|---|---|---|---|
| **F0 — Fondasi Data** | Ingestion & database | Universe saham, OHLCV harian + intraday, metadata kualitas data, data ingestion run log | Data harian ≥3 tahun untuk universe inti tersimpan; intraday 5m terarsip harian |
| **F1 — Analisis & Screener** | Indikator + scoring rule-based + dashboard | VWAP, EMA, RSI, MACD, BB, S/R, RVOL; Stock Score v1; Pre-Market Scanner; Stock Detail; Market Overview | Scanner berjalan otomatis; skor konsisten & dapat dijelaskan; halaman detail lengkap |
| **F2 — Backtest & Validasi** | Backtest engine + kalibrasi bobot | Walk-forward backtest, biaya & slippage, metrik, laporan regime; tuning bobot scoring | Strategi baseline lolos gate kelayakan (lihat §10.4) |
| **F3 — Prediction Engine** | ML + kalibrasi | Label fee-aware, model baseline (LogReg/GBM), kalibrasi probabilitas, SHAP/faktor, expiry | Model mengalahkan baseline rule-based secara out-of-sample pada metrik ekonomi |
| **F4 — Sinyal & Risiko** | Buy/Sell signal + risk management | Signal lifecycle, TP/SL, kalkulator posisi, R/R, peringatan risiko | Sinyal punya timestamp, expiry, alasan; kalkulasi biaya akurat |
| **F5 — Fitur Pengguna** | Watchlist, alert, jurnal, auth | Auth Supabase, RLS, watchlist, alert, trading journal, portofolio sederhana | Semua data pribadi terisolasi per pengguna |
| **F6 — Real-Time & Produksi** | Provider berlisensi, hardening | Integrasi penyedia data BEI real-time, monitoring, caching, skala | Provider abstraction terbukti dapat ditukar tanpa ubah engine analisis |

### 5.2 Scope MVP (F0–F2 + F5 inti)
- Universe: daftar saham likuid yang dikurasi (mis. konstituen IDX80/LQ45 + daftar manual), dikonfigurasi di DB.
- Data harian: minimal 3–5 tahun untuk universe inti. Data intraday: mulai diarsipkan sejak F0; fitur intraday baru diaktifkan setelah histori memadai (≥30 hari bursa).
- Scanner mode **pre-market** (berbasis data EOD/penutupan sebelumnya) menjadi mode utama MVP. Mode "live" ditandai **delayed** sampai F6.
- Dashboard, scanner, detail saham, backtest, risk calculator, watchlist, journal.

### 5.3 Yang Ditunda (Post-MVP)
- LSTM (hanya dipertimbangkan jika model tabular terbukti kurang).
- Order book imbalance & broker flow (tergantung provider).
- Portfolio analytics lanjutan, multi-user billing, backtest intraday penuh (menunggu arsip data).
- Mobile app native.

---

## 6. Asumsi, Batasan & Aturan Domain BEI

| ID | Asumsi/Batasan | Dampak Desain |
|---|---|---|
| A1 | Jam perdagangan BEI: Sen–Jum, Sesi 1 09:00–12:00 WIB, Sesi 2 13:30–15:49 WIB, pre-closing 15:49–16:00, pre-opening 08:45–08:59 | Scheduler & label waktu memakai WIB; scanner pre-market selesai sebelum 08:45 |
| A2 | Hari libur bursa mengikuti kalender IDX | Kalender hari bursa disimpan di DB; backtest melewati hari libur |
| A3 | 1 lot = 100 lembar; tick size bertingkat sesuai harga | Pembulatan ukuran posisi ke lot; validasi harga terhadap tick size |
| A4 | Batas ARA/ARB berlaku dan dapat berubah | Backtest tidak boleh mengisi order di luar batas; saham di ARA ditandai tidak bisa entry |
| A5 | Settlement T+2; jual saham yang dibeli di hari yang sama bergantung jenis akun/aturan broker | Sistem menampilkan peringatan kelayakan eksekusi; tidak mengasumsikan day-trading selalu bisa |
| A6 | Biaya round-trip ritel ≈ 0,5–0,6% (default: beli 0,15%, jual 0,25%, levy 0,043%, PPh final 0,1%) | Semua angka dapat dikonfigurasi; dipakai di label ML, backtest, dan kalkulator risiko |
| A7 | yfinance: interval 1m hanya ±7 hari terakhir, 5m/15m/30m ±60 hari, 1h ±730 hari, 1d penuh; data IDX delayed | Kualitas data wajib dilabeli; arsip intraday sendiri; backtest intraday dibatasi histori |
| A8 | Simbol Yahoo untuk BEI berakhiran `.JK`; coverage & volume tidak selalu akurat | Validasi kewajaran data (harga/volume nol, gap ekstrem, split) |
| A9 | Data Yahoo untuk riset/pengembangan; produk publik komersial memerlukan data berlisensi | Disclaimer & rencana migrasi provider di F6 |
| A10 | Kode saham BEI tidak berubah sering, tetapi dapat delisting/suspend | Status saham (`active`, `suspended`, `delisted`) dan riwayat perubahan |

---

## 7. Arsitektur Sistem

### 7.1 Komponen
```
┌─────────────────────┐      ┌──────────────────────┐      ┌─────────────────────┐
│  Market Data        │      │  Python Worker       │      │  Supabase           │
│  Provider Layer     │─────▶│  (scheduler)         │─────▶│  PostgreSQL         │
│  - YahooProvider    │      │  - ingest            │      │  - market data      │
│  - LicensedProvider │      │  - validate/clean    │      │  - analysis results │
└─────────────────────┘      │  - indicators        │      │  - user data (RLS)  │
                             │  - scoring           │      └─────────┬───────────┘
                             │  - prediction        │                │
                             │  - backtest          │                │ Realtime
                             └──────────────────────┘                │
                                                                     ▼
┌─────────────────────┐      ┌──────────────────────┐      ┌─────────────────────┐
│  Browser            │◀────▶│  Next.js App Router  │◀────▶│  Next.js API        │
│  Dashboard, Chart,  │      │  UI (RSC + client)   │      │  Route Handlers     │
│  Scanner, Journal   │      │  Zustand, Tailwind   │      │  Auth (Supabase)    │
└─────────────────────┘      └──────────────────────┘      └─────────────────────┘
```
- **Next.js** hanya membaca data hasil olahan dan mengelola data pengguna; **tidak** menghitung indikator berat atau menjalankan model saat request.
- **Python Worker** berjalan terpisah (container/VM/cron) dan menulis ke PostgreSQL via service role.
- **Supabase Realtime** hanya menyiarkan perubahan baris yang sudah masuk DB; tidak membuat data Yahoo menjadi real-time.
- Semua job idempoten (kunci unik per `ticker + interval + timestamp`) dan tercatat di `data_ingestion_runs`.

### 7.2 Market Data Provider Abstraction
Interface minimal (Python protocol/ABC):
```python
class MarketDataProvider(Protocol):
    name: str
    def list_symbols(self) -> list[SymbolInfo]: ...
    def get_ohlcv(self, symbol: str, interval: Interval, start: datetime, end: datetime) -> pd.DataFrame: ...
    def get_quote(self, symbol: str) -> Quote | None: ...   # opsional, None jika tidak didukung
    def capabilities(self) -> ProviderCapabilities: ...      # interval didukung, delay, batas histori
```
- `YahooProvider` implementasi pertama; `LicensedProvider` (F6) implementasi kedua.
- Setiap baris data menyimpan `source` dan `data_quality` (`realtime`, `delayed_15m`, `eod`, `unknown`) serta `fetched_at`, `as_of`.
- Engine analisis hanya menerima DataFrame ter-normalisasi (kolom: `ts, open, high, low, close, adj_close, volume` + metadata), bukan objek provider.

---

## 8. Kebutuhan Fungsional

Prioritas: **P0** = wajib MVP, **P1** = penting, **P2** = opsional/lanjutan.

### 8.1 Modul Data Collection (FR-DATA)
| ID | Requirement | Prioritas | Kriteria Penerimaan |
|---|---|---|---|
| FR-DATA-01 | Mengelola universe saham BEI (`stocks`) dengan tier: `core` (likuid), `extended`, `excluded` | P0 | Tabel terisi; tier dapat diubah via seed/admin; status aktif/suspend tercatat |
| FR-DATA-02 | Mengambil OHLCV harian untuk seluruh universe `core` minimal 3 tahun | P0 | Data tersimpan tanpa duplikat; bar kosong ditandai; run tercatat di `data_ingestion_runs` |
| FR-DATA-03 | Mengambil OHLCV intraday (5m, 15m, 30m, 1h, 1m) sesuai kapabilitas provider | P0 | Interval yang tidak didukung provider ditolak dengan pesan jelas; data 5m diarsipkan tiap hari bursa |
| FR-DATA-04 | Validasi & pembersihan data: duplikat, timestamp tidak urut, harga ≤0, high<low, gap ekstrem, volume 0 | P0 | Laporan kualitas per run; bar tidak valid dikarantina (`is_valid=false` + alasan) |
| FR-DATA-05 | Deteksi & penyesuaian aksi korporasi (split/dividen) | P1 | Harga memakai `adj_close` untuk return; event tercatat di `corporate_actions` |
| FR-DATA-06 | Menandai kualitas & kesegaran data | P0 | Setiap respons API menyertakan `source`, `data_quality`, `as_of`, `is_stale`; UI menampilkan badge |
| FR-DATA-07 | Retry & rate-limit handling terhadap provider | P0 | Kegagalan sementara di-retry dengan backoff; kegagalan permanen tercatat dan memicu alert |
| FR-DATA-08 | Retensi data: intraday mentah 60 hari (atau sesuai biaya), agregat & harian permanen | P1 | Job pembersihan berjalan; tidak menghapus data yang dibutuhkan backtest |
| FR-DATA-09 | Endpoint internal untuk memicu ingestion/compute (terproteksi) | P0 | Hanya dapat dipanggil dengan secret/service role; tercatat audit |

### 8.2 Modul Market Overview (FR-OVW)
| ID | Requirement | Prioritas | Kriteria Penerimaan |
|---|---|---|---|
| FR-OVW-01 | Menampilkan pergerakan IHSG (nilai, %, chart singkat) | P0 | Data `^JKSE` tersedia dengan timestamp & sumber |
| FR-OVW-02 | Top Gainers, Top Losers, Top Volume, Top Value (filter likuiditas) | P0 | Daftar dihitung dari snapshot terakhir; saham tidak likuid dikecualikan |
| FR-OVW-03 | Saham dengan momentum tertinggi (skor teknikal/momentum) | P0 | Menampilkan minimal ticker, harga, %, skor, alasan singkat |
| FR-OVW-04 | Ringkasan kondisi pasar (bullish/bearish/sideways) | P1 | Berdasarkan aturan terdokumentasi (mis. % saham di atas EMA20, breadth); ditampilkan sebagai informasi, bukan nubuat |
| FR-OVW-05 | Performa sektor | P1 | Mapping sektor di `stocks`; rata-rata return sektor per periode |

### 8.3 Modul Pre-Market Scanner (FR-SCAN)
| ID | Requirement | Prioritas | Kriteria Penerimaan |
|---|---|---|---|
| FR-SCAN-01 | Menghasilkan ranking saham sebelum pasar buka berdasarkan data penutupan terakhir | P0 | Ranking tersedia sebelum 08:45 WIB tiap hari bursa; tersimpan di `stock_scores` |
| FR-SCAN-02 | Analisis: performa harga sebelumnya, volume historis, volatilitas, momentum sektor | P0 | Setiap komponen skor dapat dilihat pengguna |
| FR-SCAN-03 | Menampilkan Stock Score + kategori + alasan/faktor pendukung | P0 | Breakdown 4 komponen (teknikal, volume/likuiditas, fundamental, ML) tampil |
| FR-SCAN-04 | Hard filter likuiditas: nilai transaksi rata-rata, spread, harga minimum, status suspend/ARA | P0 | Saham gagal filter tidak muncul di daftar sinyal; dapat dilihat di tab "dikecualikan" dengan alasan |
| FR-SCAN-05 | Filter & sort: sektor, kategori skor, rentang harga, hanya watchlist | P1 | Filter bekerja di server-side query |
| FR-SCAN-06 | Menyimpan snapshot ranking harian | P0 | Dapat membandingkan ranking antar hari |
| FR-SCAN-07 | Informasi aksi korporasi & potensi aktivitas pembukaan | P2 | Ditampilkan bila data tersedia; tidak mengarang data yang tidak ada |

### 8.4 Modul Live/Delayed Scanner (FR-LIVE)
| ID | Requirement | Prioritas | Kriteria Penerimaan |
|---|---|---|---|
| FR-LIVE-01 | Memantau perubahan harga & volume selama sesi (sesuai sumber data) | P1 (MVP: delayed) | UI menampilkan label "Delayed ±15 menit" bila sumber delayed |
| FR-LIVE-02 | Deteksi volume spike & RVOL intraday | P1 | Ambang dapat dikonfigurasi; event tercatat |
| FR-LIVE-03 | Posisi harga terhadap VWAP | P0 | VWAP dihitung dari data intraday sejak pembukaan; ditampilkan di detail & scanner |
| FR-LIVE-04 | Identifikasi momentum bullish/bearish | P1 | Berdasarkan aturan EMA9/EMA20, MACD, harga vs VWAP; label + alasan |
| FR-LIVE-05 | Ranking ulang berdasarkan Stock Score | P1 | Refresh otomatis via polling/Realtime; timestamp update terlihat |
| FR-LIVE-06 | Indikator "data basi" bila update terakhir > ambang | P0 | Scanner berhenti menampilkan sinyal baru dan memberi banner peringatan |

### 8.5 Modul Stock Detail Analysis (FR-DETAIL)
| ID | Requirement | Prioritas | Kriteria Penerimaan |
|---|---|---|---|
| FR-DETAIL-01 | Grafik candlestick + volume (TradingView Lightweight Charts) | P0 | Mendukung pilihan interval & rentang; overlay VWAP, EMA9, EMA20, Bollinger Bands |
| FR-DETAIL-02 | Panel indikator: RSI(7,14), MACD, BB | P0 | Nilai terbaru + seri historis untuk chart |
| FR-DETAIL-03 | Support & Resistance | P0 | Minimal 2 level support & 2 resistance dengan metode terdokumentasi (swing high/low) |
| FR-DETAIL-04 | Ringkasan fundamental (PER, PBV, ROE, ROA, DER, EPS, NPM, Current Ratio) | P1 | Menampilkan sumber & tanggal data; field kosong ditandai "N/A" bukan 0 |
| FR-DETAIL-05 | Stock Score + breakdown komponen | P0 | Sama dengan data scanner; ada versi konfigurasi |
| FR-DETAIL-06 | Hasil prediksi + faktor yang memengaruhi | P1 | Lihat §9.4 |
| FR-DETAIL-07 | Riwayat sinyal saham | P1 | Daftar sinyal dengan timestamp, tipe, harga, status |

### 8.6 Modul Stock Prediction (FR-PRED)
| ID | Requirement | Prioritas | Kriteria Penerimaan |
|---|---|---|---|
| FR-PRED-01 | Menampilkan probabilitas naik/turun terkalibrasi per horizon | P0 (F3) | Probabilitas berasal dari model terkalibrasi; horizon 15m/30m/1h/2h/EOD |
| FR-PRED-02 | Estimasi rentang harga (interval prediksi) | P1 | Rentang berbasis volatilitas (ATR/quantile residual), bukan angka tunggal |
| FR-PRED-03 | Waktu pembentukan & waktu kedaluwarsa prediksi | P0 | `created_at` dan `expires_at` tampil; prediksi kedaluwarsa tidak dipakai untuk sinyal |
| FR-PRED-04 | Tingkat keyakinan model + peringatan data | P0 | Keyakinan turun bila data stale, kalibrasi buruk, atau fitur hilang |
| FR-PRED-05 | Faktor pendukung (feature importance/SHAP top-N) | P1 | Minimal 3 faktor dengan arah kontribusi |
| FR-PRED-06 | Prediksi tidak tersedia saat data tidak layak | P0 | Sistem menampilkan "tidak cukup data" alih-alih menebak |
| FR-PRED-07 | Menyimpan snapshot fitur & versi model per prediksi | P0 | Dapat diaudit ulang (`model_version`, `feature_snapshot`) |

### 8.7 Modul Buy/Sell Signal (FR-SIG)
| ID | Requirement | Prioritas | Kriteria Penerimaan |
|---|---|---|---|
| FR-SIG-01 | Menghasilkan Buy Signal saat kriteria entry terpenuhi | P0 | Berisi ticker, harga sinyal, timestamp, Stock Score, probabilitas, indikator pendukung, area entry |
| FR-SIG-02 | Menghasilkan Sell Signal saat target tercapai atau momentum melemah | P0 | Berisi harga, TP, SL, alasan (momentum/trend), status |
| FR-SIG-03 | Siklus hidup sinyal: `active`, `expired`, `triggered_tp`, `triggered_sl`, `cancelled` | P0 | Transisi status tercatat dengan timestamp |
| FR-SIG-04 | Sinyal tidak dibuat jika: data stale, likuiditas gagal, ARA, suspensi, prediksi kedaluwarsa | P0 | Aturan penolakan tercatat dengan alasan |
| FR-SIG-05 | Mencegah duplikasi sinyal untuk kondisi yang sama | P1 | Deduplikasi per ticker + arah + periode |
| FR-SIG-06 | Riwayat sinyal & performa sinyal | P1 | Dapat melihat hasil sinyal historis (kenaikan maksimum, apakah TP/SL tersentuh) |

### 8.8 Modul Risk Management (FR-RISK)
| ID | Requirement | Prioritas | Kriteria Penerimaan |
|---|---|---|---|
| FR-RISK-01 | Kalkulator posisi: modal, % risiko per transaksi, entry, stop → jumlah lot | P0 | Rumus §11.1; hasil dibulatkan ke bawah per lot; tidak melebihi modal |
| FR-RISK-02 | Perhitungan TP, SL, Risk/Reward Ratio | P0 | TP/SL dapat manual atau saran (support/resistance/ATR); R/R ditampilkan |
| FR-RISK-03 | Perhitungan biaya transaksi beli & jual | P0 | Komisi, levy, PPh final; default dapat diubah pengguna |
| FR-RISK-04 | Estimasi profit bersih & kerugian bersih setelah biaya | P0 | Sesuai rumus §11.2 |
| FR-RISK-05 | Peringatan risiko: R/R < 1.5, risiko per trade > 2% modal, spread lebar, likuiditas rendah | P0 | Pesan peringatan jelas; tidak memblokir pengguna |
| FR-RISK-06 | Skenario "jika SL kena" menampilkan kerugian rupiah & % modal | P1 | Konsisten dengan kalkulasi biaya |

### 8.9 Modul Watchlist & Alert (FR-WATCH)
| ID | Requirement | Prioritas | Kriteria Penerimaan |
|---|---|---|---|
| FR-WATCH-01 | CRUD watchlist per pengguna | P0 | Terisolasi RLS; urutan dapat diatur |
| FR-WATCH-02 | Alert: tembus resistance/support, volume spike, harga di atas/bawah VWAP, sinyal bullish/bearish, TP tercapai, SL tersentuh | P1 | Aturan disimpan; evaluasi berkala oleh worker; notifikasi in-app |
| FR-WATCH-03 | Status alert: aktif, terpicu, nonaktif; riwayat pemicuan | P1 | Timestamp & nilai pemicu tercatat |
| FR-WATCH-04 | Kanal notifikasi (in-app; email/web push opsional) | P2 | In-app wajib; kanal lain bila ada infrastruktur |

### 8.10 Modul Backtesting (FR-BT)
| ID | Requirement | Prioritas | Kriteria Penerimaan |
|---|---|---|---|
| FR-BT-01 | Backtest strategi pada data historis dengan event-driven/vectorized engine | P0 | Eksekusi di bar berikutnya; tidak ada look-ahead (lihat §10) |
| FR-BT-02 | Memperhitungkan biaya transaksi, slippage, pembulatan lot, batas ARA/ARB, kapasitas volume | P0 | Parameter dapat dikonfigurasi & tersimpan di hasil |
| FR-BT-03 | Metrik: total trade, win rate, avg profit, avg loss, profit factor, max drawdown, net return, Sharpe (opsional) | P0 | Ditampilkan + ekspor CSV/JSON |
| FR-BT-04 | Walk-forward / out-of-sample split berdasarkan waktu | P0 | Laporan in-sample vs out-of-sample dipisah |
| FR-BT-05 | Performa per periode & per regime pasar (bullish/bearish/sideways) | P1 | Minimal 3 bucket regime dengan definisi terdokumentasi |
| FR-BT-06 | Perbandingan strategi/bobot scoring | P1 | Dapat membandingkan minimal 2 konfigurasi |
| FR-BT-07 | Backtest intraday (5m) setelah arsip data mencukupi | P2 | Ditolak dengan pesan jelas bila histori < ambang minimum |

### 8.11 Modul Trading Journal (FR-JRN)
| ID | Requirement | Prioritas | Kriteria Penerimaan |
|---|---|---|---|
| FR-JRN-01 | CRUD catatan transaksi: ticker, harga beli, harga jual, jumlah lot, tanggal/waktu | P0 | Total modal & P/L dihitung otomatis |
| FR-JRN-02 | Biaya transaksi & P/L bersih | P0 | Mengikuti pengaturan biaya pengguna |
| FR-JRN-03 | Alasan entry & exit + evaluasi (tag: disiplin, emosi, sesuai sinyal) | P1 | Field bebas + tag; dapat difilter |
| FR-JRN-04 | Ringkasan performa: win rate, total P/L, rata-rata profit/loss, jumlah trade | P1 | Dihitung dari jurnal pengguna |
| FR-JRN-05 | Kaitkan transaksi dengan sinyal platform (opsional) | P2 | Menyimpan `signal_id` bila dipilih |

### 8.12 Auth & Pengaturan (FR-AUTH)
| ID | Requirement | Prioritas | Kriteria Penerimaan |
|---|---|---|---|
| FR-AUTH-01 | Registrasi/login via Supabase Auth | P0 | Sesi aman; halaman terproteksi |
| FR-AUTH-02 | Pengaturan pengguna: modal default, risiko per trade %, skema biaya broker | P0 | Tersimpan per pengguna |
| FR-AUTH-03 | RLS pada seluruh tabel data pribadi | P0 | Pengguna tidak dapat membaca/menulis data pengguna lain (diuji) |
| FR-AUTH-04 | Peran admin untuk mengelola universe & konfigurasi | P1 | Hanya admin dapat mengubah `stocks` tier & `scoring_configs` |

---

## 9. Spesifikasi Stock Scoring

### 9.1 Formula Umum
```
StockScore = 0.40 * TechnicalScore
           + 0.25 * VolumeLiquidityScore
           + 0.10 * FundamentalScore
           + 0.25 * MLScore
```
Setiap komponen dinormalisasi ke 0–100. Bobot disimpan di `scoring_configs` (versioned); setiap skor menyimpan `scoring_config_version`.

### 9.2 Kategori
| Rentang | Kategori | Perilaku UI |
|---|---|---|
| 80–100 | Strong Potential | Sorotan; tetap dengan disclaimer |
| 65–79 | Positive | Ditampilkan normal |
| 50–64 | Neutral | Ditampilkan normal |
| 35–49 | Weak | Ditampilkan redup |
| 0–34 | High Risk | Peringatan |

### 9.3 Komponen (awal, akan dikalibrasi lewat backtest)
| Komponen | Sub-faktor | Catatan |
|---|---|---|
| **Technical (40)** | Tren (harga vs EMA9/EMA20, EMA9 vs EMA20), Momentum (RSI7/14, MACD histogram), Volatilitas & posisi (BB %B, jarak ke support/resistance), VWAP (intraday) | Zona RSI ekstrem (overbought) tidak otomatis tinggi; hindari mengejar harga |
| **Volume & Liquidity (25)** | RVOL, volume spike, nilai transaksi rata-rata, frekuensi, spread bid-ask, order book imbalance (bila ada) | Likuiditas rendah menekan skor dan dapat memicu hard filter |
| **Fundamental (10)** | PER, PBV, ROE, ROA, DER, EPS, NPM, Current Ratio → skor persentil vs sektor | Data hilang = skor netral 50 + flag `fundamental_incomplete`; fundamental adalah filter risiko, bukan pemicu intraday |
| **ML (25)** | Probabilitas terkalibrasi dipetakan ke 0–100 | Bila model belum layak (F0–F2), bobot dialihkan: Technical 55, Volume 30, Fundamental 15, ML 0; konfigurasi tercatat |

### 9.4 Aturan Integritas Scoring
- Tidak ada skor tanpa `as_of` dan `scoring_config_version`.
- Hard gate tidak menaikkan skor; gate hanya menekan/menyembunyikan sinyal (likuiditas, data stale, suspend, ARA).
- Validasi statistik: Spearman rank correlation antara skor dan forward return, monotonicity antar bucket skor, dihitung out-of-sample.
- Bobot tidak boleh diubah tanpa menjalankan ulang backtest dan mencatat hasilnya.

---

## 10. Spesifikasi Prediction Engine & Validasi

### 10.1 Horizon & Label
| Horizon | Ketersediaan | Label default |
|---|---|---|
| EOD / 1 hari | MVP (data harian) | `y = 1` jika `(close_{t+1}/close_t - 1) > biaya_round_trip` |
| 15m, 30m, 1h, 2h | Setelah arsip intraday cukup | `y = 1` jika forward return pada horizon > biaya round-trip |
| Triple-barrier (opsional) | F3 lanjutan | Mencapai target sebelum stop dalam horizon |

- Label wajib **fee-aware** (memperhitungkan biaya beli+jual).
- Contoh bar fitur hanya boleh memakai data sampai waktu `t`; target dihitung dari data setelah `t`; ada **embargo gap** minimal sebesar horizon antara train dan test.

### 10.2 Fitur (contoh awal)
Return multi-periode, rasio EMA9/EMA20, jarak harga ke EMA/VWAP, RSI7/14, MACD line/signal/histogram, BB %B & bandwidth, ATR, RVOL, z-score volume, jarak ke support/resistance, waktu dalam sesi (untuk intraday), return & volatilitas IHSG, momentum sektor, fitur fundamental terbaru yang tersedia sebelum `t`.

### 10.3 Model & Evaluasi
- Baseline: Logistic Regression (dengan scaling) dan LightGBM/XGBoost; LSTM ditunda.
- Split: kronologis train/validation/test + walk-forward; **tidak ada** random split.
- Kalibrasi: Platt/isotonic pada validation; metrik kalibrasi: Brier score, log loss, calibration curve, ECE.
- Metrik klasifikasi: Accuracy, Precision, Recall, F1, ROC-AUC (dilaporkan, bukan satu-satunya dasar).
- Metrik ekonomi (penentu utama): hasil backtest out-of-sample setelah biaya & slippage, win rate, profit factor, max drawdown, net return.
- **Gate kelayakan model** (semua harus terpenuhi sebelum MLScore dipakai):
  1. Out-of-sample profit factor > 1,3 dengan biaya & slippage;
  2. Net return positif pada minimal 2 regime pasar;
  3. Tidak ada satu saham/periode yang mendominasi > 40% total profit;
  4. Kalibrasi dapat diterima (ECE ≤ 0,05 atau lebih baik dari baseline);
  5. Mengalahkan baseline rule-based pada metrik ekonomi yang sama.
- Jika gate gagal: MLScore = 0, bobot dialihkan, dan hasil dilaporkan apa adanya.

### 10.4 Output Prediksi
```json
{
  "ticker": "BBCA.JK",
  "horizon": "30m",
  "probability_up": 0.58,
  "probability_down": 0.42,
  "confidence": "medium",
  "price_range": { "low": 9825, "high": 9910 },
  "momentum": "bullish_weakening",
  "top_factors": [
    { "feature": "rvol", "contribution": 0.08 },
    { "feature": "price_vs_vwap", "contribution": 0.05 }
  ],
  "created_at": "2026-12-22T09:15:00+07:00",
  "expires_at": "2026-12-22T09:45:00+07:00",
  "model_version": "gbm-v0.1",
  "data_quality": "delayed_15m",
  "as_of": "2026-12-22T09:00:00+07:00"
}
```

---

## 11. Perhitungan Risiko & Biaya

### 11.1 Ukuran Posisi
```
risk_amount      = modal * risiko_per_trade%
risk_per_share   = entry - stop
shares           = floor(risk_amount / risk_per_share)
lots             = floor(shares / 100)
position_value   = lots * 100 * entry
```
Validasi: `position_value ≤ modal`; peringatan bila risiko per trade > 2%.

### 11.2 Biaya & P/L Bersih
```
buy_fee      = buy_value  * (buy_commission + levy)
sell_fee     = sell_value * (sell_commission + levy + sales_tax)
net_pnl      = (sell_price - buy_price) * shares - buy_fee - sell_fee
breakeven_%  = (buy_fee + sell_fee) / buy_value * 100   (approx, per posisi)
```
Default (dapat diubah): `buy_commission=0.15%`, `sell_commission=0.25%`, `levy=0.043%`, `sales_tax=0.1%`.

### 11.3 Saran TP/SL (default)
- SL: `min(support terdekat, entry - 1.5 * ATR)` dengan batas maksimum kerugian yang wajar.
- TP: `entry + max(1.5 * (entry - SL), resistance terdekat)`; jika resistance lebih dekat dari 1×R, tandai R/R kurang.
- R/R = `(TP - entry) / (entry - SL)`; peringatan bila < 1,5.

---

## 12. Backtesting & Metodologi Validasi

| Aturan | Ketentuan |
|---|---|
| Eksekusi | Sinyal dihitung pada penutupan bar `t`; eksekusi pada pembukaan bar `t+1` |
| Look-ahead | Dilarang memakai data setelah `t` untuk fitur, indikator, atau label |
| Biaya | Komisi + levy + pajak sesuai §11.2 |
| Slippage | Default 0,1–0,3% per sisi (dapat dikonfigurasi); untuk saham tidak likuid lebih tinggi |
| Lot | Pembulatan ke bawah kelipatan 100 lembar |
| Batas pasar | Tidak entry saat ARA; tidak exit saat ARB; saham suspend dilewati |
| Kapasitas | Ukuran order maksimum = % tertentu dari volume rata-rata (default 5%) |
| Data | Hanya bar valid; gap data tidak diisi dengan interpolasi harga |
| Split | Walk-forward; test period tidak pernah dipakai untuk memilih parameter |
| Regime | Bullish/Bearish/Sideways didefinisikan dari tren IHSG (mis. harga vs EMA50 & return 60 hari) |
| Metrik | Total trade, win rate, avg profit, avg loss, profit factor, max drawdown, net return, exposure, Sharpe (opsional) |
| Minimum sampel | Laporan ditandai "tidak signifikan" bila jumlah trade < 30 |

**Kriteria strategi layak MVP:** PF out-of-sample > 1,3; max drawdown < 15%; net return positif setelah biaya; konsisten di ≥2 regime; tidak bergantung pada <5 saham.

---

## 13. Struktur Database (Supabase PostgreSQL)

### 13.1 Tabel Data Pasar (publik, read-only untuk pengguna)
| Tabel | Kolom Kunci |
|---|---|
| `stocks` | `id`, `ticker` (unik, mis. `BBCA.JK`), `code` (`BBCA`), `name`, `sector`, `sub_sector`, `tier`, `status`, `listing_date`, `updated_at` |
| `stock_prices` | `id`, `stock_id`, `interval` (`1m`,`5m`,`15m`,`30m`,`1h`,`1d`), `ts` (timestamptz), `open`, `high`, `low`, `close`, `adj_close`, `volume`, `source`, `data_quality`, `fetched_at`, `is_valid`, `invalid_reason`; UNIQUE(`stock_id`,`interval`,`ts`) |
| `corporate_actions` | `id`, `stock_id`, `type`, `ex_date`, `ratio`, `value`, `source` |
| `technical_indicators` | `id`, `stock_id`, `interval`, `ts`, `vwap`, `ema9`, `ema20`, `rsi7`, `rsi14`, `macd`, `macd_signal`, `macd_hist`, `bb_upper`, `bb_mid`, `bb_lower`, `atr14`, `rvol`, `support_json`, `resistance_json`, `computed_at`, `config_version`; UNIQUE(`stock_id`,`interval`,`ts`) |
| `fundamentals` | `id`, `stock_id`, `as_of`, `per`, `pbv`, `roe`, `roa`, `der`, `eps`, `npm`, `current_ratio`, `source` |
| `stock_scores` | `id`, `stock_id`, `as_of`, `score`, `category`, `technical_score`, `volume_liquidity_score`, `fundamental_score`, `ml_score`, `breakdown_json`, `scoring_config_version`, `data_quality` |
| `stock_predictions` | `id`, `stock_id`, `horizon`, `created_at`, `expires_at`, `prob_up`, `prob_down`, `confidence`, `price_low`, `price_high`, `momentum`, `top_factors_json`, `model_version`, `feature_snapshot_json`, `data_quality`, `as_of` |
| `trading_signals` | `id`, `stock_id`, `type` (`buy`,`sell`), `status`, `signal_price`, `entry_low`, `entry_high`, `take_profit`, `stop_loss`, `score`, `prob_up`, `reasons_json`, `prediction_id`, `created_at`, `expires_at`, `closed_at`, `close_reason` |
| `market_snapshots` | `id`, `as_of`, `ihsg_value`, `ihsg_change_pct`, `regime`, `summary_json`, `top_gainers_json`, `top_losers_json`, `top_volume_json`, `top_value_json`, `sector_performance_json` |
| `data_ingestion_runs` | `id`, `job_type`, `provider`, `started_at`, `finished_at`, `status`, `rows_fetched`, `rows_valid`, `rows_invalid`, `error_message` |
| `scoring_configs` | `id`, `version`, `weights_json`, `params_json`, `is_active`, `created_at`, `backtest_run_id` |
| `model_registry` | `id`, `model_version`, `algorithm`, `trained_at`, `metrics_json`, `artifact_path`, `is_active` |

### 13.2 Tabel Pengguna (RLS wajib)
| Tabel | Kolom Kunci |
|---|---|
| `profiles` | `id` (=auth.uid), `display_name`, `default_capital`, `risk_per_trade_pct`, `fee_config_json`, `created_at` |
| `watchlists` | `id`, `user_id`, `name`, `created_at` |
| `watchlist_items` | `id`, `watchlist_id`, `stock_id`, `note`, `sort_order`, `added_at` |
| `alerts` | `id`, `user_id`, `stock_id`, `alert_type`, `threshold_json`, `status`, `last_triggered_at`, `created_at` |
| `alert_events` | `id`, `alert_id`, `triggered_at`, `value_json`, `message` |
| `portfolios` | `id`, `user_id`, `name`, `cash_balance`, `created_at` |
| `trading_journals` | `id`, `user_id`, `stock_id`, `signal_id` (nullable), `buy_price`, `sell_price`, `lots`, `buy_at`, `sell_at`, `fees`, `gross_pnl`, `net_pnl`, `entry_reason`, `exit_reason`, `tags_json`, `evaluation`, `created_at` |
| `backtest_results` | `id`, `user_id` (nullable untuk hasil sistem), `strategy_config_json`, `period_start`, `period_end`, `metrics_json`, `trades_json` (atau storage), `created_at` |

### 13.3 Kebijakan RLS
- Data pasar: `SELECT` untuk `authenticated` (dan `anon` bila halaman publik diizinkan); tulis hanya via service role.
- Tabel pengguna: `user_id = auth.uid()` untuk SELECT/INSERT/UPDATE/DELETE; tidak ada akses lintas pengguna.
- `data_ingestion_runs`, `model_registry`, `scoring_configs`: hanya service role/admin.

---

## 14. Kontrak API (Next.js Route Handlers)

| Method | Endpoint | Deskripsi | Auth |
|---|---|---|---|
| GET | `/api/market/overview` | Snapshot IHSG, top lists, regime, sektor | Publik/user |
| GET | `/api/stocks` | Daftar saham + filter (sektor, tier, pencarian) | Publik/user |
| GET | `/api/stocks/[ticker]` | Profil + skor + sinyal aktif + fundamental | Publik/user |
| GET | `/api/stocks/[ticker]/prices` | OHLCV (`interval`, `range`) | Publik/user |
| GET | `/api/stocks/[ticker]/indicators` | Seri indikator | Publik/user |
| GET | `/api/stocks/[ticker]/prediction` | Prediksi aktif (atau `null` bila tidak layak) | Publik/user |
| GET | `/api/scanner?mode=premarket\|live&...` | Ranking + filter | Publik/user |
| GET | `/api/signals?type=buy\|sell&status=` | Daftar sinyal | Publik/user |
| POST | `/api/risk/calculate` | Input modal/entry/stop/tp → lot, biaya, P/L, peringatan | User |
| GET/POST/DELETE | `/api/watchlist` | Kelola watchlist | User |
| GET/POST/PATCH/DELETE | `/api/alerts` | Kelola alert | User |
| GET/POST/PATCH/DELETE | `/api/journal` | Kelola jurnal | User |
| GET | `/api/journal/summary` | Statistik performa jurnal | User |
| POST/GET | `/api/backtests`, `/api/backtests/[id]` | Jalankan/ambil hasil backtest | User |
| POST | `/api/internal/ingest` | Trigger ingestion | Service secret |
| POST | `/api/internal/compute` | Hitung indikator + skor | Service secret |
| POST | `/api/internal/predict` | Jalankan prediksi | Service secret |
| GET | `/api/health` | Status sistem & kesegaran data | Publik |

Aturan: validasi input dengan Zod; error konsisten `{ error: { code, message } }`; semua respons pasar menyertakan metadata `{ source, data_quality, as_of, is_stale }`; rate limit pada endpoint publik.

---

## 15. Kebutuhan Non-Fungsional

| Kategori | Ketentuan |
|---|---|
| Performa | p95 API baca < 500 ms (data dari cache/DB); dashboard first load < 2 s; query scanner < 1 s untuk ≤500 saham |
| Kesegaran data | SLO per sumber: EOD tersedia sebelum 18:00 WIB; intraday sesuai interval provider; `is_stale` otomatis bila melewati ambang (mis. 3× interval) |
| Keandalan | Job ingestion idempoten; kegagalan berulang memicu alert; tidak ada data parsial yang dipublikasikan sebagai valid |
| Skalabilitas | Desain untuk universe ≤1.000 saham; indeks pada `stock_prices(stock_id, interval, ts)`; pertimbangkan partisi/retensi |
| Keamanan | RLS di semua tabel pribadi; service role hanya di server; tidak ada secret di client; validasi input; rate limiting |
| Privasi | Data pribadi pengguna tidak dibagikan; tidak menyimpan kredensial broker |
| Observabilitas | Log terstruktur untuk ingestion/compute/predict; tabel run; dashboard status data; alert kegagalan |
| Biaya | Batasi pemanggilan provider (cache, batch, interval wajar); retensi data intraday sesuai kuota |
| Aksesibilitas | Kontras warna memadai (hijau/merah tidak satu-satunya pembeda); label teks pada status; navigasi keyboard |
| Lokalisasi | Bahasa Indonesia; format angka Rupiah & waktu WIB |

---

## 16. Kebutuhan UI/UX

### 16.1 Peta Halaman
| Route | Halaman | Isi Wajib |
|---|---|---|
| `/` | Market Overview | IHSG, regime, top gainers/losers/volume/value, momentum, sektor, badge kesegaran data |
| `/scanner` | Pre-Market & Delayed Scanner | Tabel ranking (ticker, harga, %, skor, kategori, RVOL, alasan), filter, tab dikecualikan, badge kualitas data |
| `/stocks/[ticker]` | Stock Detail | Chart candlestick + volume + overlay, panel RSI/MACD/BB, S/R, fundamental, skor + breakdown, prediksi + expiry, riwayat sinyal, tombol tambah watchlist |
| `/signals` | Sinyal | Buy/Sell aktif & riwayat, TP/SL, status, alasan |
| `/watchlist` | Watchlist & Alert | Daftar pantauan, aturan alert, riwayat pemicuan |
| `/risk` | Risk Calculator | Input modal/entry/stop/TP → lot, biaya, P/L bersih, peringatan |
| `/journal` | Trading Journal | Tabel transaksi, ringkasan performa, form tambah/edit |
| `/backtest` | Backtest | Form konfigurasi, hasil metrik, grafik equity, daftar trade, perbandingan konfigurasi |
| `/settings` | Pengaturan | Modal default, risiko %, skema biaya, profil |
| `/login`, `/register` | Auth | Supabase Auth |

### 16.2 Komponen & State
- **Badge kualitas data** di setiap tampilan pasar: `Real-time` / `Delayed ±15 mnt` / `EOD` / `Data basi`.
- **Score breakdown**: bar/stack per komponen + teks alasan.
- **Prediction card**: probabilitas, horizon, countdown expiry, confidence, top factors, disclaimer.
- **State wajib**: loading (skeleton), kosong ("Belum ada data"), error (pesan + retry), stale (banner), tidak cukup data.
- **Disclaimer** permanen di footer dan pada kartu sinyal/prediksi: "Informasi pendukung keputusan, bukan jaminan keuntungan. Keputusan transaksi dan risiko sepenuhnya milik pengguna."
- Responsif: tabel scanner dapat di-scroll horizontal di mobile; chart tetap terbaca.

---

## 17. Kepatuhan, Risiko & Mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Pengguna menganggap sinyal sebagai jaminan profit | Kerugian finansial, reputasi | Bahasa hati-hati, disclaimer, tampilkan probabilitas & ketidakpastian, tidak menampilkan "akurasi" tanpa kalibrasi |
| Look-ahead bias / overfitting | Backtest palsu | Walk-forward, embargo, audit kode fitur, larangan random split |
| Kualitas data Yahoo buruk/terlambat | Sinyal menyesatkan | Validasi, label kualitas, hard gate data stale, arsip sendiri |
| Lisensi data | Masalah hukum untuk produk komersial | Yahoo hanya untuk riset/pengembangan; migrasi ke provider berlisensi sebelum komersialisasi publik |
| Aturan BEI (ARA/ARB, suspend, tick, lot) diabaikan | Sinyal tidak dapat dieksekusi | Hard filter & aturan eksekusi backtest; peringatan T+2/day-trading |
| Ketergantungan provider | Layanan berhenti | Provider abstraction + provider kedua |
| Kebocoran data pengguna | Kepercayaan | RLS, service role server-only, review kebijakan |
| Model drift | Performa menurun | Monitoring kalibrasi & metrik berkala, retraining terjadwal, versi model |
| Biaya transaksi diabaikan | Ekspektasi salah | Fee-aware label, kalkulator, default realistis |

---

## 18. Metrik Keberhasilan Produk

| Area | Metrik | Target awal |
|---|---|---|
| Kualitas data | Cakupan universe `core` harian | ≥ 99% hari bursa tanpa gap |
| Kualitas data | Kesegaran snapshot pre-market | Tersedia sebelum 08:45 WIB ≥ 95% hari bursa |
| Produk | Pengguna aktif mingguan yang membuka scanner | Pertumbuhan stabil setelah rilis MVP |
| Produk | Rasio pengguna yang memakai kalkulator risiko / jurnal | ≥ 30% pengguna aktif |
| Model | Kalibrasi (ECE) out-of-sample | ≤ 0,05 |
| Strategi | Profit factor out-of-sample setelah biaya | > 1,3 |
| Strategi | Konsistensi lintas regime | Profit positif di ≥ 2 dari 3 regime |
| Keandalan | Job ingestion sukses | ≥ 98% |
| Kepercayaan | Sinyal yang menampilkan alasan lengkap | 100% |

---

## 19. Kriteria Penerimaan per Fase (Definition of Done)

- **F0**: Universe & data harian ≥3 tahun tersimpan dan tervalidasi; arsip intraday 5m berjalan harian; laporan kualitas data tersedia; tidak ada duplikat; metadata kualitas tampil di API.
- **F1**: Indikator (VWAP, EMA9/20, RSI7/14, MACD, BB, S/R, RVOL) terhitung dan tersimpan; Stock Score v1 (tanpa ML) dengan breakdown; halaman overview, scanner, detail berfungsi; hard filter likuiditas bekerja.
- **F2**: Backtest engine dengan biaya, slippage, lot, aturan ARA/ARB, eksekusi next-bar; laporan walk-forward & per regime; hasil baseline terdokumentasi; keputusan lanjut/ubah strategi tercatat.
- **F3**: Dataset berlabel fee-aware; model baseline + kalibrasi; laporan evaluasi klasifikasi & ekonomi; gate kelayakan diuji; jika lulus, MLScore aktif dengan versi model.
- **F4**: Buy/Sell signal dengan lifecycle & expiry; kalkulator risiko & biaya akurat; peringatan risiko; alasan sinyal tampil.
- **F5**: Auth, RLS teruji, watchlist, alert in-app, trading journal + ringkasan.
- **F6**: Provider kedua (real-time berlisensi) dapat diaktifkan via konfigurasi; tidak ada perubahan pada engine analisis; badge kualitas data mencerminkan sumber aktif.

---

## 20. Pertanyaan Terbuka

1. **Model pengguna**: single-user (pribadi) atau multi-user SaaS dengan billing? Memengaruhi prioritas auth/RLS/kuota.
2. **Sumber fundamental**: dari mana data PER/PBV/ROE diambil dan seberapa sering diperbarui?
3. **Universe awal**: apakah memakai konstituen IDX80/LQ45 atau daftar manual? Berapa jumlah saham target?
4. **Default biaya broker**: apakah memakai skema default di §11.2 atau mengikuti broker tertentu?
5. **Hosting Python worker**: Vercel cron + external worker, Supabase Edge Function, atau VPS/container?
6. **Ambang likuiditas**: nilai transaksi harian minimum, spread maksimum, dan harga minimum yang diinginkan.
7. **Data intraday**: apakah bersedia menunggu akumulasi arsip (≥30 hari bursa) sebelum fitur intraday diaktifkan, atau ingin tetap menampilkan dengan label keterbatasan?
8. **Notifikasi**: cukup in-app atau perlu email/Telegram/WhatsApp?
9. **Kebijakan komersialisasi**: kapan berencana publik? Menentukan urgensi migrasi ke data berlisensi.

---

## 21. Lampiran

### 21.1 Contoh Perhitungan Risiko
Modal Rp10.000.000, risiko 1% = Rp100.000. Entry Rp1.000, stop Rp970 → risiko/lembar Rp30 → 3.333 lembar → **33 lot** (3.300 lembar). Nilai posisi Rp3.300.000 (33% modal).
Biaya beli = 3.300.000 × (0,15% + 0,043%) ≈ Rp6.369. Jika TP Rp1.060: nilai jual Rp3.498.000; biaya jual = 3.498.000 × (0,25% + 0,043% + 0,1%) ≈ Rp13.747. P/L bersih ≈ Rp198.000 − Rp20.116 = **Rp177.884**. R/R = 60/30 = 2,0.

### 21.2 Glosarium
| Istilah | Arti |
|---|---|
| VWAP | Volume Weighted Average Price |
| RVOL | Relative Volume terhadap rata-rata periode pembanding |
| ARA/ARB | Auto Reject Atas / Bawah (batas pergerakan harga harian) |
| R/R | Risk/Reward Ratio |
| PF | Profit Factor = total profit / total loss |
| ECE | Expected Calibration Error |
| Look-ahead bias | Memakai informasi masa depan yang belum tersedia saat prediksi |
| Walk-forward | Validasi berurutan waktu: latih di masa lalu, uji di masa depan |
| Data stale | Data yang sudah melewati ambang kesegaran |

### 21.3 Perubahan dari Konsep Awal
- Posisi produk diubah dari "prediksi saham naik" menjadi "screening + validasi edge + disiplin risiko".
- Label ML dibuat fee-aware; gate kelayakan model ditambahkan.
- Mode "live" dilabeli delayed pada MVP; arsip intraday wajib sebelum fitur intraday diandalkan.
- Hard filter likuiditas & aturan pasar BEI (ARA/ARB, lot, T+2) masuk sebagai aturan inti, bukan tambahan.
- Fitur real-time dan LSTM dipindahkan ke fase akhir.
