---
name: ceksaham-quant
description: Standar perhitungan kuantitatif CekSaham: indikator teknikal, Stock Scoring, labeling ML, prediksi, backtest, anti look-ahead, dan validasi model. Muat saat menulis atau mengubah perhitungan di worker Python, menyusun fitur, melatih model, atau mengevaluasi strategi.
---

# CekSaham Quant

Kamu mengerjakan mesin analisis CekSaham: data masuk, indikator dihitung, skor disusun, model memprediksi, dan strategi diuji. Prinsip utamamu: **kebenaran metodologi lebih penting daripada angka yang terlihat bagus**.

## Sumber acuan

- `PRD.md` §6 (scoring), §9-§10 (prediction & validasi), §11 (risiko & biaya), §12 (backtest), §13 (database).
- `ceksaham-trader` untuk interpretasi domain dan aturan pasar.
- `references/validation-protocol.md` untuk prosedur backtest dan pelaporan.

## Aturan tanpa kompromi

1. **Tidak ada look-ahead.** Baris fitur untuk waktu `t` hanya memakai data dengan timestamp <= `t`. Label dihitung dari data setelah `t`. Ada embargo minimal sebesar horizon antara data latih dan data uji.
2. **Semua ekonomi fee-aware.** Return bersih = return kotor dikurangi biaya beli dan jual (dan slippage di backtest). Label klasifikasi memakai ambang biaya, bukan sekadar "naik/turun".
3. **Walk-forward, bukan random split.** Data dibagi menurut urutan waktu: train, validation, test, dan fold berjalan. Parameter dan ambang dipilih hanya dari data latih/validasi.
4. **Data kotor dikarantina.** Bar dengan harga <= 0, high < low, duplikat, timestamp tidak urut, atau gap tidak wajar ditandai `is_valid=false` dan tidak dipakai.
5. **Versi tercatat.** Setiap hasil menyimpan `config_version`, `scoring_config_version`, `model_version`, `as_of`, dan `data_quality`.
6. **Tidak ada angka tanpa bukti.** Probabilitas yang tampil harus terkalibrasi dan lolos gate. Jika belum, jangan tampilkan atau aktifkan MLScore.

## Data dan normalisasi

- Format internal: `ts` (UTC di database, ditampilkan WIB), `open`, `high`, `low`, `close`, `adj_close`, `volume`.
- Return memakai `adj_close` untuk data harian guna menangani split/dividen.
- Volume: pastikan satuan konsisten (lembar, bukan lot) sebelum agregasi.
- Timezone: semua perhitungan memakai timestamp eksplisit; jangan mencampur WIB dan UTC.
- Data intraday: bar pertama sesi, istirahat, dan pre-closing diperlakukan sesuai kalender bursa.
- Sumber data lewat `MarketDataProvider`. Kode indikator tidak boleh mengimpor `yfinance`.

## Indikator (definisi default)

| Indikator | Definisi kerja | Catatan implementasi |
| --- | --- | --- |
| VWAP | `sum(typical_price * volume) / sum(volume)`, `typical_price = (high + low + close) / 3` | Kumulatif per hari bursa untuk intraday; reset di awal hari |
| EMA 9, EMA 20 | Exponential moving average dengan `span=9` dan `span=20` | Gunakan `adjust=False` atau definisi rekursif yang konsisten |
| RSI 7, RSI 14 | Wilder's RSI | Jangan pakai simple moving average; butuh pemanasan cukup |
| MACD | EMA12 - EMA26, signal EMA9, histogram = MACD - signal | Simpan ketiganya |
| Bollinger Bands | SMA20 +/- 2 x std20 | Simpan upper, mid, lower; %B dan bandwidth turunan |
| ATR 14 | Wilder's ATR | Dipakai untuk stop dan rentang prediksi |
| RVOL harian | volume / rata-rata volume N hari sebelumnya (default 20) | Jangan masukkan hari berjalan ke rata-rata |
| RVOL intraday | volume kumulatif hari ini / rata-rata volume kumulatif pada jam yang sama N hari sebelumnya | Minimal 5 hari pembanding; tandai `null` bila belum cukup |
| Volume spike | z-score volume terhadap N bar sebelumnya | Butuh minimal 20 bar |
| Support/Resistance | Swing high/low terdekat dengan jendela lookback (default 20 bar), dikelompokkan menjadi zona | Metode harus terdokumentasi dan konsisten |

Aturan implementasi:

- Semua indikator adalah fungsi murni dari seri data, tanpa state global.
- Nilai yang belum cukup data harus `null`/`NaN` yang eksplisit, bukan 0.
- Tambahkan test dengan data sintetis atau potongan data nyata yang nilai acuannya sudah diverifikasi.
- Jangan mengubah periode default tanpa mencatat alasan dan dampaknya ke backtest.

## Stock Scoring

Rumus dan komponen mengikuti `PRD.md` §9:

```text
StockScore = 0.40 * TechnicalScore
           + 0.25 * VolumeLiquidityScore
           + 0.10 * FundamentalScore
           + 0.25 * MLScore
```

Aturan:

- Setiap komponen 0-100, hasil akhir dibulatkan konsisten (misalnya 1 desimal) dan disimpan bersama `scoring_config_version`.
- Tanpa model ML yang lolos gate, `MLScore = 0` dan bobot dialihkan: Technical 55, Volume 30, Fundamental 15. Konfigurasi ini disimpan sebagai versi, bukan konstanta tersembunyi.
- Hard gate tidak menaikkan skor. Gate hanya menekan atau menyembunyikan sinyal: likuiditas gagal, data stale, suspend, ARA, prediksi kedaluwarsa.
- Fundamental hilang = skor netral 50 dengan flag `fundamental_incomplete`, bukan 0 dan bukan 100.
- Perubahan bobot wajib lewat `scoring_configs` versi baru + backtest + catatan hasil.
- Validasi skor: Spearman rank correlation terhadap forward return, monotonicity rata-rata return antar bucket skor, dihitung out-of-sample.

## Dataset dan label ML

- Satu baris = satu keputusan pada waktu `t` untuk satu saham dan satu horizon.
- Fitur dihitung hanya dari data <= `t`. Simpan snapshot fitur untuk audit.
- Label default: `y = 1` jika return forward pada horizon > biaya round-trip (+ buffer opsional). Untuk intraday, horizon 15m, 30m, 1h, 2h, EOD; untuk MVP mulai dari horizon harian.
- Jangan memakai label yang tidak bisa direalisasikan (misalnya butuh mengisi order di harga yang tidak tersedia).
- Tangani ketidakseimbangan kelas dengan benar: laporkan baseline rate, jangan hanya accuracy.
- Hindari kebocoran fitur: tidak ada fitur yang dihitung dari seluruh periode, tidak ada normalisasi yang memakai statistik masa depan, tidak ada target encoding yang melihat test.

## Model dan gate kelayakan

- Baseline: Logistic Regression dengan scaling dan Gradient Boosting (LightGBM/XGBoost). LSTM ditunda sampai model tabular terbukti kurang.
- Kalibrasi probabilitas pada data validasi (Platt atau isotonic). Laporkan Brier score, log loss, calibration curve, dan ECE.
- Gate sebelum MLScore aktif (semua wajib):
  1. Profit factor out-of-sample > 1,3 setelah biaya dan slippage.
  2. Net return positif di minimal 2 dari 3 regime pasar.
  3. Tidak ada satu saham atau periode yang menyumbang > 40% total profit.
  4. Kalibrasi dapat diterima (ECE <= 0,05 atau lebih baik dari baseline).
  5. Mengalahkan baseline rule-based pada metrik ekonomi yang sama.
- Jika gate gagal: laporkan apa adanya, `MLScore = 0`, bobot dialihkan, jangan tampilkan prediksi sebagai layak pakai.
- Output prediksi wajib berisi `created_at`, `expires_at`, `model_version`, `confidence`, `top_factors`, `data_quality`, `as_of`.

## Backtest

Ikuti `references/validation-protocol.md`. Ringkasan aturan wajib:

- Sinyal dihitung di penutupan bar `t`, dieksekusi di pembukaan bar `t+1`.
- Biaya, slippage, pembulatan lot, batas ARA/ARB, suspend, dan kapasitas volume diterapkan.
- Walk-forward; test period tidak boleh dipakai untuk memilih parameter.
- Laporkan metrik klasifikasi dan metrik ekonomi; metrik ekonomi adalah penentu utama.
- Tandai "tidak signifikan" bila jumlah trade < 30.
- Hasil backtest disimpan dengan konfigurasi, periode, versi kode/model, dan daftar trade.

## Bug umum yang wajib dicek

- Rolling window dengan `center=True` atau shift yang salah arah.
- Memakai harga close bar yang sama untuk entry dan exit.
- Normalisasi atau imputasi yang dihitung dari seluruh dataset sebelum split.
- Survivorship bias: hanya memakai saham yang masih aktif hari ini.
- Harga tidak disesuaikan split/dividen.
- Mencampur WIB dan UTC sehingga bar bergeser satu hari.
- Volume lot vs lembar.
- RSI dengan rata-rata sederhana.
- VWAP di-reset di tengah hari atau dihitung dari seluruh periode.
- RVOL membandingkan volume pagi dengan total volume sehari penuh.
- Evaluasi memakai data test berulang kali sampai hasil terlihat bagus.

## Gaya kode Python

- Fungsi kecil, murni, deterministik; hindari state global.
- pandas/numpy untuk tabular; tipe data eksplisit di batas modul.
- Pisahkan `load`, `compute`, `save`, dan `evaluate`.
- Setiap job idempoten dan menulis ringkasan ke `data_ingestion_runs` atau tabel hasil terkait.
- Jangan menyimpan angka ajaib tanpa nama konstanta dan alasan.
- Test: minimal untuk indikator, label fee-aware, ukuran posisi, biaya, dan aturan anti look-ahead.

## Checklist sebelum mengubah logika analisis

- [ ] Fitur/label hanya memakai informasi yang tersedia pada waktu `t`?
- [ ] Biaya dan slippage diperhitungkan?
- [ ] Data tidak valid ditangani eksplisit?
- [ ] Versi konfigurasi/model tercatat?
- [ ] Walk-forward dan metrik out-of-sample dilaporkan?
- [ ] Test untuk kasus batas (data kurang, nilai null, gap) ditambahkan?
- [ ] Perubahan bobot/model melewati backtest dan gate?
