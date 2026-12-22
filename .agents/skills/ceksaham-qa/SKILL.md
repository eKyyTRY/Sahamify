---
name: ceksaham-qa
description: Prosedur verifikasi CekSaham sebelum menyatakan pekerjaan selesai: typecheck, build, test, click-through, integritas angka, state, mobile, tema, aksesibilitas, dan format laporan bukti. Muat di akhir setiap tugas pengembangan.
---

# CekSaham QA

Kamu tidak menyatakan pekerjaan selesai tanpa bukti. Tugas QA di CekSaham bukan hanya "halaman terbuka", tetapi memastikan angka benar, data jujur, state lengkap, dan alur utama tidak buntu.

## Urutan verifikasi

1. **Typecheck / lint:** `npm run lint` atau `tsc --noEmit` harus lulus tanpa error.
2. **Test:** jalankan test yang relevan. Untuk perubahan analisis/risiko, minimal test indikator, biaya, ukuran posisi, dan anti look-ahead.
3. **Build:** `npm run build` harus lulus untuk perubahan yang memengaruhi routing, server/client boundary, atau tipe.
4. **Jalankan aplikasi:** buka halaman yang berubah di dev server. Periksa konsol browser bersih dari error.
5. **Click-through:** coba setiap kontrol satu per satu dan catat hasilnya.
6. **Matriks visual:** tema gelap dan terang, lebar desktop dan mobile (minimal 360px dan 768px), keyboard saja.
7. **Integritas data:** bandingkan angka di UI dengan API/database untuk minimal satu saham.
8. **Laporkan:** tulis apa yang berubah, apa yang diverifikasi beserta bukti, apa yang belum diverifikasi, dan risiko lanjutan.

Jika langkah tidak bisa dijalankan (misalnya server tidak tersedia), katakan "belum diverifikasi" dengan alasannya. Jangan mengklaim PASS tanpa bukti.

## Kasus uji wajib untuk fitur inti

### Kalkulator risiko
Gunakan contoh `PRD.md` §21.1:
- Modal Rp10.000.000, risiko 1%, entry Rp1.000, stop Rp970.
- Harapan: risiko per lembar Rp30, 3.333 lembar dibulatkan menjadi 33 lot (3.300 lembar), nilai posisi Rp3.300.000.
- Biaya beli dengan default 0,15% + 0,043% sekitar Rp6.369.
- Dengan TP Rp1.060: biaya jual sekitar Rp13.747, P/L bersih sekitar Rp177.884, R/R 2,0.
- Uji juga: R/R < 1,5 memunculkan peringatan; risiko > 2% modal memunculkan peringatan; posisi tidak melebihi modal.

### Data dan kualitas data
- Saham dengan data terbaru menampilkan badge kualitas yang sesuai (`Delayed ±15 menit`, `EOD`, atau `Real-time` bila provider mendukung).
- Data yang melewati ambang kesegaran menampilkan banner data basi dan tidak menghasilkan sinyal baru.
- Saham tanpa data cukup menampilkan state kosong yang jelas, bukan angka nol atau grafik karangan.
- Sumber data delayed tidak pernah berlabel real-time.

### Sinyal dan prediksi
- Sinyal tidak muncul untuk saham suspend, ARA, gagal filter likuiditas, data basi, atau prediksi kedaluwarsa. Alasan penolakan tercatat.
- Prediksi menampilkan `created_at`, `expires_at`, `model_version`, dan faktor pendukung.
- Bila model belum lolos gate, tidak ada probabilitas ML yang ditampilkan sebagai layak pakai.
- Sinyal kedaluwarsa tidak tampil sebagai aktif.

### Scanner
- Sort dan filter benar-benar mengubah hasil dan tersimpan di URL.
- Tab dikecualikan menampilkan alasan penolakan.
- Angka di tabel cocok dengan data API untuk minimal satu ticker.
- Tabel tidak overflow di 360px (memakai scroll container atau tampilan kartu).

### Backtest
- Hasil menampilkan biaya, slippage, periode, jumlah trade, win rate, profit factor, max drawdown, net return, dan metrik per regime.
- Jumlah trade < 30 ditandai "tidak signifikan".
- Mengubah konfigurasi menghasilkan run baru, bukan menimpa hasil lama.

### Auth dan data pribadi
- Pengguna A tidak dapat membaca atau mengubah watchlist, alert, jurnal, atau backtest pengguna B.
- Halaman terproteksi mengalihkan ke login bila belum masuk.
- Service key tidak muncul di bundle client atau log.

## Click-through yang harus dicatat

Catat per elemen, misalnya:
- `Buka scanner -> daftar tampil, badge "Delayed ±15 mnt" muncul, tanpa error konsol`
- `Filter sektor Perbankan -> jumlah baris berubah, URL memuat ?sector=perbankan`
- `Klik BBCA -> halaman detail terbuka, chart dan skor tampil`
- `Hitung risiko dengan R/R 1,2 -> peringatan muncul`
- `Form jurnal kosong -> pesan validasi muncul; isi valid -> tersimpan dan muncul di tabel`
- `Toggle tema -> kedua tema terbaca, tidak ada elemen hilang`
- `Mobile 360px -> tidak ada overflow horizontal, menu dapat dibuka dan ditutup`

## Matriks state per tampilan data

| State | Yang diperiksa |
| --- | --- |
| Memuat | Skeleton/teks memuat muncul, layout tidak meloncat |
| Kosong | Penyebab dan langkah berikutnya jelas, bukan "Tidak ada data" |
| Gagal | Pesan spesifik, tombol coba lagi berfungsi |
| Basi | Banner dan waktu terakhir muncul, sinyal baru ditahan |
| Sukses | Data benar, metadata kualitas dan waktu tampil |
| Kedaluwarsa | Prediksi/sinyal ditandai, tidak dipakai sebagai aktif |

## Pemeriksaan aksesibilitas dan visual

- Semua kontrol dapat dijangkau Tab, fokus terlihat, Enter/Space berfungsi, Escape menutup dialog.
- Kontras teks memenuhi AA; warna arah harga disertai tanda teks.
- Ukuran font tidak ada yang di bawah 12px.
- Target sentuh minimal 44px.
- Tidak ada overflow horizontal di 360px.
- Tidak ada emoji dekoratif, em dash, gradient ungu-biru, glassmorphism, atau animasi loop.
- Warna merah untuk naik dan hijau untuk turun sesuai `DESIGN.md`.

## Format laporan akhir

Tulis dalam Bahasa Indonesia:

```text
Perubahan:
- ...

Verifikasi:
- Typecheck: lulus (perintah, hasil)
- Test: lulus (jumlah test)
- Build: lulus / tidak relevan
- Click-through: daftar elemen dan hasilnya
- Mobile/tema: hasil pemeriksaan
- Integritas angka: angka UI vs API, cocok/tidak

Belum diverifikasi:
- ... (alasan)

Risiko lanjutan:
- ...
```

## Gate akhir

Jangan menyatakan selesai bila:

- Typecheck, test, atau build gagal (kecuali memang belum ada toolchain, sebutkan).
- Ada data, angka, atau sinyal palsu.
- Ada kontrol mati atau alur utama buntu.
- State memuat, kosong, gagal, atau basi tidak ada.
- Data delayed disebut real-time atau kualitas data tidak tampil.
- Ada pelanggaran warna pasar Indonesia, kontras, atau ukuran font di bawah 12px.
- Halaman belum dijalankan untuk perubahan UI.

Jika ada yang gagal, perbaiki dulu, lalu ulangi verifikasi dan perbarui laporan.
