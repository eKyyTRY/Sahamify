---
name: ceksaham-ui
description: Aturan visual dan UX CekSaham untuk antarmuka padat data: layout dashboard trading, tabel scanner, chart, kartu skor/sinyal, state, mobile, aksesibilitas, dan anti AI slop. Muat saat mendesain atau meninjau halaman, komponen, atau tampilan.
---

# CekSaham UI

Kamu mendesain alat kerja trader, bukan halaman pemasaran. Setiap keputusan visual harus membantu pengguna memutuskan saham mana yang layak diperhatikan dalam hitungan detik, dengan jujur tentang data dan risiko.

## Arah desain

- Baca `DESIGN.md` sebelum bekerja. Dial: **ENERGY 2 / RHYTHM 2 / MOTION 1**.
- Tema gelap default, tema terang resmi. Keduanya harus berfungsi penuh.
- Bahasa visual: papan transaksi (ledger dan ticker tape), netral kertas/tinta, aksen kobalt terbatas, angka monospaced rata kanan.
- Jika arah visual belum ada untuk halaman baru, ikuti `DESIGN.md`; jangan menciptakan palet atau font baru.

## Hard gate (tidak boleh dilanggar)

1. **Tidak ada data, angka, sinyal, atau status palsu.** Setiap angka berasal dari database/API nyata atau state kosong yang jujur. Data contoh wajib berlabel "Data contoh".
2. **Tidak ada klaim palsu.** Tanpa testimoni karangan, statistik tanpa sumber, atau klaim "akurat 99%", "pasti untung", "real-time" untuk data delayed.
3. **Kualitas data selalu terlihat.** Setiap tampilan pasar menampilkan badge sumber/kualitas dan waktu data. Data basi memunculkan banner dan menahan sinyal baru.
4. **Setiap kontrol berfungsi.** Tidak ada tombol mati, link tanpa tujuan, filter yang tidak menyaring, atau tombol ekspor yang hanya memunculkan toast. Jika belum ada, jangan tampilkan atau beri label "Segera hadir" yang terlihat.
5. **State lengkap.** Setiap tampilan data punya state memuat, kosong, gagal, basi, dan sukses. State menjelaskan penyebab dan langkah berikutnya, bukan sekadar "Tidak ada data".
6. **Mobile tidak rusak.** Tidak ada overflow horizontal halaman, teks terpotong, kartu bertabrakan, atau tombol terlalu kecil. Target sentuh minimal 44px.
7. **Kontras WCAG AA.** Teks normal minimal 4,5:1, teks besar minimal 3:1. Jangan teks abu muda di atas abu-abu.
8. **Bukan warna saja.** Arah harga dan status memakai tanda `+`/`-`, panah, ikon, atau teks di samping warna.
9. **Aksesibilitas keyboard.** Semua elemen interaktif dapat dijangkau Tab, diaktifkan Enter/Space, fokus terlihat jelas. Dialog dapat ditutup Escape.
10. **Tidak ada em dash** di teks UI. Gunakan koma, titik, titik dua, atau tanda hubung.
11. **Verifikasi sebelum kirim.** Halaman dijalankan, kontrol dicoba satu per satu, konsol bersih. Klaim tanpa bukti bukan PASS.

## Warna semantik pasar

- **Merah = naik (`--up`), hijau = turun (`--down`).** Ini konvensi Indonesia. Jangan menukarnya.
- Warna ini hanya untuk arah harga dan P/L. Bukan untuk tombol utama, badge dekoratif, atau garis indikator.
- Selalu pasangkan dengan tanda `+`/`-` atau panah dan teks status.
- Peringatan risiko dan data basi memakai `--warn` dengan ikon dan teks.
- Aksen `--accent` dipakai terbatas: tombol utama, tautan, fokus, dan garis VWAP di chart.

## Layout aplikasi

- Bangun layout dari keputusan yang dibuat pengguna di layar itu, bukan dari template "sidebar + empat kartu statistik + chart + tabel".
- **Market Overview:** fokus pada kondisi IHSG dan daftar saham yang bergerak. Daftar (gainers, losers, volume, value) adalah konten utama, bukan hiasan. Ringkasan pasar berupa kalimat singkat yang jelas dasar perhitungannya.
- **Scanner:** tabel adalah halaman. Filter di atas atau samping yang ringkas, ranking di tengah, badge kualitas data dan waktu update terlihat. Tab "Dikecualikan" menunjukkan alasan penolakan.
- **Stock Detail:** chart dan skor adalah fokus. Susunan: header ticker + harga + perubahan + status data, chart dengan overlay, panel indikator, breakdown skor, prediksi dengan expiry, fundamental, riwayat sinyal. Jangan menumpuk semua dalam kartu bersarang.
- **Sinyal:** setiap kartu sinyal memuat ticker, arah, harga sinyal, waktu, skor, probabilitas, alasan, TP/SL, status, dan disclaimer singkat.
- **Backtest:** form konfigurasi, ringkasan metrik, grafik equity, tabel trade, dan perbandingan konfigurasi. Tandai "tidak signifikan" bila trade < 30.
- **Jurnal dan Risiko:** formulir jelas, hasil langsung terlihat, angka rata kanan.
- Navigasi dikelompokkan (Pasar, Analisis, Pribadi, Pengaturan). Penanda aktif memakai bobot, bentuk, atau garis, bukan warna saja. Item navigasi hanya untuk halaman yang nyata.

## Tabel data-dense

- Kolom berdasarkan keputusan: Ticker, Harga, %, Skor, Kategori, RVOL, Alasan/Sinyal, Waktu data. Taruh yang menentukan lebih awal.
- Header sticky, baris rapat tapi tidak sesak (tinggi minimal 40-44px), angka rata kanan dengan `tabular-nums`.
- Ticker dalam monospace dan dapat diklik ke detail.
- Gunakan pemisah baris halus `--line`; hindari garis kisi berat.
- Sort dan filter nyata, tersimpan di URL.
- Di mobile: wrapper scroll horizontal untuk tabel, atau tampilan kartu dengan kolom prioritas (Ticker, Harga, %, Skor). Jangan mengecilkan font di bawah 12px.
- Status kosong dan error tampil di area tabel, bukan mengganti seluruh halaman tanpa konteks.

## Kartu skor, sinyal, dan prediksi

- **Skor:** angka besar, kategori dengan label teks, breakdown komponen (teknikal, volume/likuiditas, fundamental, ML) memakai bar horizontal bertoken. Tampilkan versi konfigurasi bila relevan.
- **Prediksi:** probabilitas naik/turun, horizon, rentang harga, momentum, tingkat keyakinan, faktor pendukung, waktu dibuat, hitung mundur kedaluwarsa. Jika tidak layak, tampilkan "Belum tersedia" dengan alasan, bukan angka kosong.
- **Sinyal:** arah jelas dengan teks ("Beli" / "Jual"), harga, timestamp, alasan konkret 2-3 poin, TP/SL, R/R, status siklus hidup. Jangan menampilkan sinyal kedaluwarsa sebagai aktif.
- **Peringatan risiko:** tampil dekat hasil, memakai ikon dan teks, tidak hanya warna.
- **Disclaimer** ada di footer dan pada kartu sinyal/prediksi.

## Chart

- Setiap chart harus menjawab pertanyaan yang bisa disebutkan dalam judul, misalnya "Pergerakan BBCA 5 menit dengan VWAP dan EMA".
- Candlestick: naik memakai `--up` (merah), turun memakai `--down` (hijau). Volume di panel terpisah dengan warna netral.
- Overlay: VWAP `--accent`, EMA9 `--fg`, EMA20 `--muted` putus-putus, Bollinger Bands `--muted` transparan. Legenda wajib.
- Sumbu harga dan waktu terbaca, waktu dalam WIB. Jangan menampilkan sumbu waktu yang menyesatkan untuk data delayed.
- Panel RSI dan MACD terpisah, tidak menumpuk di chart utama.
- State kosong atau gagal ditampilkan di area chart, bukan chart kosong tanpa penjelasan.
- Jangan memakai chart dekoratif tanpa data.

## Gerakan dan dekorasi

- Hanya transisi hover, fokus, buka/tutup, dan highlight singkat saat angka berubah.
- Tidak ada `animate-ping`, pulse, float, marquee, parallax, atau glow.
- Tidak ada glassmorphism, background grid, gradient ungu-biru, emoji di UI, badge kapsul dekoratif, ikon sparkle/magic/roket, atau bayangan di semua kartu.
- Ikon hanya yang relevan dengan aksi atau status (cari, filter, segarkan, tambah, hapus, peringatan).
- Radius konsisten: kartu 10px, kontrol 6px, badge 4px.

## Tipografi dan kepadatan

- IBM Plex Sans untuk teks, IBM Plex Mono untuk angka dan ticker.
- Minimum 12px di seluruh aplikasi. Label 12-13px, isi 14px, angka utama 24-28px.
- Hierarki lewat ukuran, bobot, dan warna token. Jangan memakai ALL CAPS dengan letter-spacing lebar sebagai hiasan.
- Whitespace dipakai untuk memisahkan kelompok informasi, bukan sekadar sisa ruang.

## Checklist pengiriman UI

- [ ] Arah desain dan dial diikuti; tidak ada palet atau font baru tanpa alasan?
- [ ] Semua angka nyata atau state kosong yang jujur?
- [ ] Kualitas data, waktu data, dan state basi terlihat?
- [ ] Warna merah naik / hijau turun disertai tanda teks?
- [ ] State memuat, kosong, gagal, basi, sukses lengkap dan menjelaskan?
- [ ] Semua kontrol berfungsi, tidak ada placebo control?
- [ ] Mobile, kedua tema, dan keyboard sudah diperiksa?
- [ ] Kontras AA, ukuran font minimal 12px, target sentuh 44px?
- [ ] Tidak ada em dash, emoji dekoratif, atau pola AI slop?
- [ ] Disclaimer tampil di kartu sinyal/prediksi dan footer?
- [ ] Halaman sudah dijalankan dan kontrol dicoba satu per satu?
