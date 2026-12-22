# Aturan Pasar BEI (Referensi Trader CekSaham)

Referensi kerja untuk aturan pasar yang memengaruhi eksekusi dan perhitungan. Angka yang dapat berubah wajib disimpan sebagai konfigurasi dan diverifikasi ke sumber resmi BEI sebelum produksi.

## Jam perdagangan (WIB)

| Sesi | Senin-Kamis | Jumat |
| --- | --- | --- |
| Pre-opening | 08:45-08:59 | 08:45-08:59 |
| Sesi 1 | 09:00-12:00 | 09:00-11:30 |
| Istirahat | 12:00-13:30 | 11:30-14:00 |
| Sesi 2 | 13:30-15:49 | 14:00-15:49 |
| Pre-closing | 15:49-16:00 | 15:49-16:00 |
| Post-trading | 16:00-16:15 | 16:00-16:15 |

- Hari bursa: Senin-Jumat, kecuali libur nasional dan libur bursa yang ditetapkan IDX.
- Kalender hari bursa disimpan di database, bukan ditebak dari hari kerja biasa.
- Scanner pre-market harus selesai sebelum 08:45 WIB.
- Time stop intraday default menjelang akhir Sesi 2, misalnya 14:30-15:00 WIB, dan dapat dikonfigurasi.

## Satuan dan tick size

- 1 lot = 100 lembar.
- Fraksi harga (tick size) bertingkat:

| Rentang harga | Tick size |
| --- | --- |
| < Rp200 | Rp1 |
| Rp200 - < Rp500 | Rp2 |
| Rp500 - < Rp2.000 | Rp5 |
| Rp2.000 - < Rp5.000 | Rp10 |
| >= Rp5.000 | Rp25 |

- Harga order dan harga TP/SL yang disarankan harus sejajar dengan tick size.

## Batas auto reject (ARA/ARB)

- ARA (Auto Reject Atas) dan ARB (Auto Reject Bawah) membatasi pergerakan harga harian.
- Persentase dapat berbeda menurut papan pencatatan dan dapat diubah regulator. Jangan hardcode di kode; simpan di konfigurasi per papan dan per periode, dan perbarui bila aturan berubah.
- Implikasi sistem:
  - Saham yang berada di ARA tidak dapat di-entry (antrean beli tidak realistis).
  - Saham yang berada di ARB tidak dapat di-exit pada hari itu.
  - Backtest tidak boleh mengisi order di luar batas dan harus melewati saham suspend.

## Settlement dan day trading

- Settlement transaksi saham di BEI adalah T+2.
- Menjual saham yang sudah dimiliki di hari yang sama secara umum dapat dilakukan sesuai aturan broker dan jenis akun. Membeli lalu menjual saham yang sama pada hari yang sama tidak selalu bisa dilakukan di akun reguler.
- Sistem menampilkan peringatan kelayakan eksekusi; jangan menyatakan bahwa semua pengguna pasti bisa day trading.

## Biaya transaksi (default ritel, dapat dikonfigurasi)

| Komponen | Sisi beli | Sisi jual |
| --- | --- | --- |
| Komisi broker | 0,15% | 0,25% |
| Levy (IDX, KPEI, KSEI) | 0,043% | 0,043% |
| PPh final penjualan | - | 0,1% |

- Total biaya round-trip sekitar 0,543% dari nilai transaksi sebelum slippage.
- Slippage default backtest 0,1-0,3% per sisi, lebih tinggi untuk saham tidak likuid.
- Semua persentase disimpan di pengaturan pengguna agar sesuai broker masing-masing.

## Filter likuiditas (default awal, sesuaikan lewat riset)

| Parameter | Ambang awal yang disarankan |
| --- | --- |
| Nilai transaksi rata-rata harian | >= Rp5 miliar (universe core); >= Rp1 miliar (extended) |
| Harga minimum | >= Rp100 (hindari saham gorengan) |
| Spread bid-ask | <= 1,5-2% dari harga |
| Frekuensi transaksi | cukup aktif, bukan saham tidur |
| Status | aktif, tidak suspend, tidak sedang ARA untuk entry |

Ambang ini adalah titik awal yang harus dikalibrasi dengan data dan backtest. Jangan menganggapnya kebenaran mutlak.

## Sumber data tahap awal

- Yahoo Finance via `yfinance`, simbol berakhiran `.JK` (contoh `BBCA.JK`, `TLKM.JK`, `^JKSE` untuk IHSG).
- Batasan interval: 1m sekitar 7 hari terakhir, 5m/15m/30m sekitar 60 hari, 1h sekitar 730 hari, 1d penuh.
- Data BEI di Yahoo bersifat delayed, bukan real-time. Setiap tampilan wajib memberi label kualitas data.
- Volume dan coverage saham kecil tidak selalu akurat; validasi dan karantina bar tidak wajar.

## Implikasi untuk fitur

- **Pre-market scanner:** memakai data EOD penutupan terakhir; hasil tersedia sebelum 08:45 WIB.
- **Live/delayed scanner:** pada tahap awal berlabel "Delayed ±15 menit"; tidak boleh disebut real-time.
- **Buy signal:** ditolak bila ARA, suspend, spread lebar, data basi, atau prediksi kedaluwarsa.
- **Sell signal:** ditolak bila ARB atau data basi; beri catatan bahwa eksekusi bisa tertunda.
- **Backtest:** eksekusi next-bar open, lot dibulatkan ke bawah, fee dan slippage dipotong, kapasitas order dibatasi persentase volume.
- **Risk calculator:** selalu menampilkan biaya beli, biaya jual, P/L bersih, dan peringatan R/R.
