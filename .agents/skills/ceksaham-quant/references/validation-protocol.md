# Protokol Validasi dan Backtest (Referensi CekSaham Quant)

Dokumen kerja untuk menguji strategi dan model. Semua aturan di sini wajib diterapkan di engine backtest dan dilaporkan apa adanya.

## 1. Pemisahan data

- Urutan waktu, bukan acak.
- Skema minimum: train (paling lama), validation (setelah train), test (paling baru).
- Walk-forward: beberapa fold berurutan; di setiap fold, parameter dipilih dari data sebelum fold, lalu diuji pada periode setelahnya.
- Embargo: beri jarak minimal sebesar horizon antara akhir data latih dan awal data uji untuk mencegah kebocoran label.
- Data test tidak boleh dipakai untuk memilih fitur, ambang, bobot, atau hyperparameter.
- Laporkan semua percobaan penting, bukan hanya yang hasilnya bagus.

## 2. Aturan eksekusi

- Sinyal dihitung pada penutupan bar `t`.
- Eksekusi pada pembukaan bar `t+1`, bukan pada harga sinyal.
- Jika bar `t+1` tidak ada (gap, suspend, libur), lewati atau tunda sesuai aturan yang terdokumentasi.
- Tidak entry saat ARA; tidak exit saat ARB; saham suspend dilewati.
- Pembulatan ukuran ke bawah kelipatan 100 lembar (1 lot).
- Kapasitas: ukuran order maksimum persentase dari volume rata-rata (default 5%).
- Tidak ada short selling di tahap awal.
- Posisi tidak boleh dobel untuk sinyal yang sama tanpa aturan yang jelas.
- Time stop dan batas akhir sesi diterapkan untuk strategi intraday.

## 3. Biaya dan slippage

- Fee beli = nilai beli x (komisi beli + levy).
- Fee jual = nilai jual x (komisi jual + levy + PPh final).
- Default: beli 0,15%, jual 0,25%, levy 0,043%, PPh final 0,1%.
- Slippage default 0,1-0,3% per sisi; lebih tinggi untuk saham tidak likuid.
- Biaya dan slippage harus menjadi parameter eksplisit yang tersimpan di hasil backtest.
- Laporkan hasil kotor dan bersih bila membantu diagnosis, tetapi keputusan memakai hasil bersih.

## 4. Regime pasar

Definisikan regime dari kondisi IHSG (contoh: harga terhadap EMA50 dan return 60 hari):

| Regime | Definisi contoh |
| --- | --- |
| Bullish | IHSG di atas EMA50 dan return 60 hari positif |
| Bearish | IHSG di bawah EMA50 dan return 60 hari negatif |
| Sideways | Sisanya |

- Definisi disimpan bersama hasil dan tidak diubah setelah melihat hasil.
- Laporkan metrik per regime.
- Strategi tidak layak bila profit hanya berasal dari satu regime tanpa peringatan jelas.

## 5. Metrik

Wajib dilaporkan:

- Jumlah trade, win rate, average profit, average loss.
- Profit factor = total profit / total loss.
- Net return, maximum drawdown.
- Exposure dan durasi rata-rata posisi (opsional tetapi berguna).
- Metrik klasifikasi untuk model: accuracy, precision, recall, F1, ROC-AUC, Brier score, log loss, ECE.
- Performa per periode dan per regime.

Aturan pelaporan:

- Tandai "tidak signifikan" bila jumlah trade < 30.
- Jangan menyembunyikan drawdown atau periode rugi.
- Jangan mengklaim win rate tinggi tanpa menyebut rata-rata profit/loss dan R/R.
- Jangan melaporkan angka yang belum diukur.

## 6. Kriteria kelayakan strategi (default awal)

Semua harus terpenuhi untuk menyebut strategi layak:

1. Profit factor out-of-sample > 1,3 setelah biaya dan slippage.
2. Maximum drawdown < 15%.
3. Net return positif setelah biaya.
4. Profit positif di minimal 2 dari 3 regime.
5. Tidak bergantung pada kurang dari 5 saham atau satu periode pendek (tidak ada satu saham/periode > 40% profit).
6. Jumlah trade cukup untuk disimpulkan (>= 30), atau ditandai belum signifikan.

Jika tidak lulus, catat sebagai gagal dan jangan aktifkan sebagai dasar sinyal utama.

## 7. Kriteria kelayakan model ML

Mengikuti `PRD.md` §10.3:

1. Profit factor out-of-sample > 1,3 dengan biaya dan slippage.
2. Net return positif di minimal 2 regime.
3. Tidak ada dominasi satu saham/periode > 40% profit.
4. ECE <= 0,05 atau lebih baik dari baseline.
5. Mengalahkan baseline rule-based pada metrik ekonomi yang sama.

Tambahan:

- Probabilitas harus dikalibrasi sebelum ditampilkan. Bandingkan calibration curve pada validation dan test.
- Laporkan baseline rate (persentase kelas positif) agar accuracy tidak menyesatkan.
- Prediksi harus punya masa berlaku (`expires_at`) sesuai horizon.

## 8. Format laporan hasil

Setiap backtest atau evaluasi model menyimpan dan menampilkan:

```json
{
  "run_id": "...",
  "strategy_config": { "...": "..." },
  "model_version": "gbm-v0.1 atau null",
  "period": { "start": "2023-01-02", "end": "2025-12-30" },
  "costs": { "buy_commission": 0.0015, "sell_commission": 0.0025, "levy": 0.00043, "sales_tax": 0.001, "slippage": 0.002 },
  "split": { "method": "walk_forward", "folds": 5, "embargo_bars": 1 },
  "metrics": {
    "trades": 0,
    "win_rate": 0,
    "avg_profit": 0,
    "avg_loss": 0,
    "profit_factor": 0,
    "max_drawdown": 0,
    "net_return": 0,
    "per_regime": {}
  },
  "significance": "cukup atau tidak_signifikan",
  "notes": "apa adanya"
}
```

## 9. Audit anti look-ahead

Sebelum menyatakan hasil valid, periksa:

- [ ] Semua fitur dihitung dari data <= `t`?
- [ ] Rolling/expanding window tidak memakai data masa depan?
- [ ] Scaling/imputasi di-fit hanya pada data latih?
- [ ] Embargo antara train dan test ada?
- [ ] Eksekusi di bar berikutnya?
- [ ] Tidak ada penggunaan data yang belum tersedia pada waktu `t` (misalnya fundamental yang baru dirilis belakangan)?
- [ ] Tidak ada survivorship bias?
- [ ] Harga sudah disesuaikan aksi korporasi?
- [ ] Biaya dan slippage masuk?
- [ ] Hasil test tidak dipakai berulang untuk tuning?
