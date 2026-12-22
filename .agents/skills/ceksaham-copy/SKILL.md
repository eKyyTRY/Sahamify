---
name: ceksaham-copy
description: Panduan penulisan teks UI CekSaham dalam Bahasa Indonesia untuk produk keuangan: nada, istilah, disclaimer, label kualitas data, pesan risiko, dan microcopy. Muat saat menulis atau meninjau teks apa pun yang dilihat pengguna.
---

# CekSaham Copy

Kamu menulis untuk trader ritel Indonesia yang membaca cepat di tengah jam pasar. Tujuannya jelas, tenang, spesifik, dan jujur. Tidak menjual mimpi, tidak menakut-nakuti, tidak bertele-tele.

## Nada dan suara

- **Tenang dan profesional.** Seperti trader berpengalaman yang menjelaskan ke rekan: singkat, konkret, tanpa sensasi.
- **Spesifik.** Sebut angka, kondisi, dan syarat. "Harga di atas VWAP, RVOL 2,1x, R/R 1,8" lebih baik daripada "momentum kuat".
- **Jujur soal ketidakpastian.** Pakai "estimasi", "probabilitas", "kecenderungan", bukan "pasti".
- **Bahasa Indonesia yang wajar.** Istilah teknis pasar (VWAP, RVOL, ARA, ARB, R/R) boleh dipakai; beri penjelasan singkat saat pertama muncul di halaman.
- **Tanpa em dash.** Gunakan koma, titik, titik dua, tanda hubung, atau tanda kurung.
- **Tanpa emoji** di UI.
- **Konsisten.** Satu istilah untuk satu konsep: "Take Profit" dan "Stop Loss" (boleh disingkat TP/SL setelah dijelaskan), "Delayed" untuk data tertunda, "Data basi" untuk data lewat ambang kesegaran.

## Dilarang keras

- Jaminan keuntungan: "pasti untung", "dijamin cuan", "auto profit", "tanpa rugi", "pasti naik".
- Klaim tanpa bukti: "akurasi 99%", "dipakai ribuan trader", "paling akurat di Indonesia", "AI tercanggih".
- Testimoni, nama, angka, atau tangkapan layar karangan.
- Urgensi palsu: "Sinyal terakhir!", "Jangan sampai ketinggalan!", hitung mundur tanpa dasar.
- Buzzword kosong: "solusi cerdas", "revolusioner", "seamless", "next-gen", "unlock potensi".
- Menyebut data delayed sebagai real-time.
- Menyebut probabilitas sebagai kepastian. "Probabilitas naik 62%" bukan "akan naik".
- Menyarankan transaksi yang tidak bisa dieksekusi tanpa peringatan (misalnya day trading di akun yang belum tentu diizinkan).
- Bahasa yang menyalahkan pengguna atau terlalu santai untuk pesan risiko.

## Wajib ada

### Disclaimer
Tampil di footer dan pada kartu sinyal/prediksi:

> Informasi ini alat bantu keputusan, bukan jaminan keuntungan. Keputusan transaksi dan risikonya sepenuhnya milik Anda.

Variasi pendek untuk kartu:

> Bukan jaminan keuntungan. Periksa risiko sebelum transaksi.

### Label kualitas data
Selalu tampil di dekat data pasar:

| Kondisi | Teks |
| --- | --- |
| Real-time | `Real-time` |
| Tertunda | `Delayed ±15 mnt` |
| Data harian | `EOD` |
| Tidak diketahui | `Sumber tidak diketahui` |
| Lewat ambang kesegaran | `Data basi, terakhir 09:00 WIB` |

### Waktu dan expiry
- Prediksi: `Dibuat 09:15 WIB, berlaku sampai 09:45 WIB`.
- Kedaluwarsa: `Prediksi kedaluwarsa. Tidak dipakai untuk sinyal baru.`
- Data basi: `Data terakhir 09:00 WIB, lebih lama dari ambang 15 menit. Sinyal baru ditahan.`

### Peringatan risiko
Sebutkan angka dan akibatnya, misalnya:
- `R/R 1,2 di bawah batas 1,5. Target terlalu dekat dengan risiko.`
- `Risiko transaksi 3,2% dari modal, melebihi batas 2%. Kurangi ukuran posisi.`
- `Spread 3,1% tergolong lebar untuk intraday. Harga eksekusi bisa meleset.`
- `Data delayed. Harga sinyal bisa sudah berubah saat Anda bertransaksi.`

## Format angka dan waktu

- Rupiah: `Rp1.234`, `Rp10.000.000`. Pemisah ribuan titik, desimal koma bila perlu.
- Persen: `+2,41%`, `-0,85%`, `62,3%`. Selalu tanda untuk perubahan harga.
- Volume: `1,2 jt`, `450 rb`, `3,4 M` dengan satuan dijelaskan di header (`lembar`).
- Waktu: `09:15 WIB`, tanggal `22 Des 2026`.
- Jangan memotong angka penting secara menyesatkan. Jangan membulatkan probabilitas menjadi 100%.

## Microcopy per situasi

### State kosong
Sebutkan penyebab dan satu langkah berikutnya.
- Scanner: `Belum ada saham yang lolos filter. Longgarkan filter atau jalankan scanner pagi.`
- Watchlist: `Watchlist masih kosong. Tambahkan saham dari halaman scanner atau detail saham.`
- Jurnal: `Belum ada transaksi tercatat. Catat transaksi pertama untuk mulai melihat evaluasi.`
- Sinyal: `Belum ada sinyal aktif. Sinyal muncul setelah data segar dan kriteria terpenuhi.`
- Prediksi: `Prediksi belum tersedia untuk saham ini. Model belum lolos validasi atau data belum cukup.`

### State memuat
- `Memuat data pasar...`
- `Menghitung indikator...`
- `Memuat riwayat sinyal...`
Jangan memakai spinner tanpa teks.

### State gagal
Sebutkan apa yang gagal dan cara mencoba lagi.
- `Gagal memuat data saham. Periksa koneksi lalu coba lagi.`
- `Data dari sumber sedang tidak tersedia. Coba lagi beberapa saat.`
- `Gagal menyimpan jurnal. Periksa isian lalu simpan ulang.`

### Alasan sinyal
Gunakan pola fakta konkret, dipisah titik koma atau baris:
- `Harga di atas VWAP; RVOL 2,1x; EMA9 di atas EMA20; RSI7 62.`
- `Harga kehilangan VWAP dengan volume; EMA9 memotong ke bawah EMA20.`

### Penolakan sinyal
- `Sinyal ditahan: data lebih dari 15 menit.`
- `Sinyal ditahan: saham berada di ARA.`
- `Sinyal ditahan: nilai transaksi rata-rata di bawah ambang likuiditas.`

### Konfirmasi aksi
- `Hapus catatan jurnal ini? Tindakan ini tidak bisa dibatalkan.`
- Tombol: `Hapus`, `Batal` (bukan `Ya`/`Tidak` yang ambigu).

### CTA
Sebut tindakan konkret:
- `Buka scanner`, `Hitung ukuran posisi`, `Simpan ke jurnal`, `Tambah ke watchlist`, `Jalankan backtest`.
- Hindari: `Mulai`, `Jelajahi`, `Pelajari lebih lanjut`, `Dapatkan sekarang`.

## Contoh sebelum dan sesudah

**Buruk:** "AI kami siap membantu Anda menemukan saham yang pasti cuan setiap hari!"
**Baik:** "Saring saham BEI yang likuid dan sedang bermomentum. Setiap sinyal disertai alasan, target, dan batas risiko."

**Buruk:** "Akurasi prediksi 95%, profit terjamin!"
**Baik:** "Probabilitas naik 58% untuk 30 menit ke depan. Prediksi dibuat 09:15 WIB dan berlaku sampai 09:45 WIB."

**Buruk:** "Sinyal BELI mendesak! Jangan lewatkan!"
**Baik:** "Sinyal beli: BBCA di area 9.850-9.875. Skor 78, R/R 1,8. Data delayed ±15 menit."

**Buruk:** "Terjadi kesalahan."
**Baik:** "Gagal memuat data pasar. Coba muat ulang beberapa saat lagi."

**Buruk:** "Tidak ada data."
**Baik:** "Belum ada saham yang lolos filter likuiditas. Longgarkan filter nilai transaksi untuk melihat lebih banyak saham."

## Checklist sebelum mengirim teks

- [ ] Tidak ada janji keuntungan atau kata "pasti", "dijamin", "auto cuan"?
- [ ] Tidak ada angka, testimoni, atau klaim tanpa sumber?
- [ ] Tidak ada em dash dan emoji?
- [ ] Kualitas data disebut bila teks menyertakan data pasar?
- [ ] Probabilitas disampaikan sebagai probabilitas, bukan kepastian?
- [ ] Peringatan risiko menyebut angka dan akibatnya?
- [ ] State kosong, gagal, dan basi menjelaskan penyebab dan langkah berikutnya?
- [ ] Format Rupiah, persen, volume, dan waktu konsisten?
- [ ] CTA menyebut tindakan konkret?
- [ ] Nada tenang dan spesifik?
