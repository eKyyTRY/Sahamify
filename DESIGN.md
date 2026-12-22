# CekSaham Design Direction

Reading this as: meja kerja trader ritel Indonesia untuk screening dan analisis saham intraday, dengan bahasa visual "papan transaksi" (ledger dan ticker tape), dial **ENERGY 2 / RHYTHM 2 / MOTION 1**.

## Identitas

CekSaham adalah alat kerja, bukan ajang promosi. Bahasanya diambil dari benda nyata di meja trader: papan tiker, lembar rekening, stempel sesi pasar, dan angka monospaced yang rata kanan. Karakternya tenang, padat, dan jujur. Setiap elemen dekoratif harus punya alasan yang bisa ditulis dalam satu baris.

## Dials

- **ENERGY 2 (Balanced):** header tegas dan fokus ke angka yang menentukan keputusan, halaman tetap mudah dipindai.
- **RHYTHM 2 (Consistent with breaks):** ritme panel konsisten; pemisah visual hanya muncul saat ada pergantian konteks (sesi, kualitas data, status sinyal).
- **MOTION 1 (Hover states only):** hanya transisi hover, fokus, buka/tutup, dan perubahan angka. Tidak ada animasi dekoratif, tidak ada loop tanpa henti.

## Tema

- Tema gelap adalah default aplikasi karena trader memantau layar berjam-jam di jam pasar dan kontras angka lebih nyaman di latar gelap.
- Tema terang resmi dan wajib berfungsi penuh lewat toggle. Kedua tema memakai token yang sama.
- Alasan: keputusan tema diambil dari kebiasaan kerja pengguna, bukan karena "terlihat teknologi".

## Palet

Token semantik (didefinisikan untuk kedua tema di `globals.css`):

| Token | Terang | Gelap | Fungsi |
| --- | --- | --- | --- |
| `--bg` | `#f4f1e8` | `#0d1117` | Latar halaman |
| `--page` | `#ece7da` | `#090c11` | Relung halaman |
| `--card` | `#fffdf6` | `#141a22` | Permukaan panel |
| `--soft` | `#e6e0d1` | `#1c2430` | Permukaan sekunder |
| `--fg` | `#171b22` | `#eae7df` | Teks utama |
| `--muted` | `#555c6a` | `#a2abb9` | Teks sekunder |
| `--faint` | `#676e7c` | `#7c8695` | Teks tersier, hanya bila lolos kontras AA |
| `--line` | `#d6cfbf` | `#2a3342` | Garis pemisah |
| `--accent` | `#2743c7` | `#8ea2ff` | Aksi utama, tautan, fokus |
| `--accent-fg` | `#ffffff` | `#0b1020` | Teks di atas aksen |
| `--accent-soft` | `#dfe5ff` | `#1b2545` | Latar aksen lembut |
| `--up` | `#c0362c` | `#ff6b5e` | Harga naik (merah, konvensi Indonesia) |
| `--down` | `#0d7a4f` | `#35c98b` | Harga turun (hijau, konvensi Indonesia) |
| `--warn` | `#a35a00` | `#f0a33a` | Peringatan risiko, data basi |

Alasan: netral kertas hangat di tema terang dan tinta gelap di tema gelap memberi kesan lembar rekening; aksen biru kobalt dipakai terbatas untuk aksi dan fokus, sehingga merah/hijau tetap eksklusif untuk arah harga.

## Warna Semantik Pasar

- **Merah berarti naik, hijau berarti turun** (konvensi BEI dan aplikasi broker Indonesia). Jangan memakai konvensi pasar AS (hijau naik) di CekSaham.
- Warna tidak boleh menjadi satu-satunya pembeda: selalu sertakan tanda `+`/`-`, panah, atau teks status.
- `--up`/`--down` hanya untuk arah harga dan P/L. Jangan dipakai untuk tombol, badge dekoratif, atau garis indikator.
- Untuk garis di chart: VWAP memakai `--accent`, EMA9 memakai `--fg`, EMA20 memakai `--muted` putus-putus, Bollinger Bands memakai `--muted` dengan opacity rendah. Legenda wajib ada.

## Tipografi

- **IBM Plex Sans** untuk teks antarmuka: karakter humanis-teknis, nyaman untuk label dan paragraf pendek.
- **IBM Plex Mono** untuk ticker, harga, persentase, volume, dan angka tabel. Alasan: angka harus sejajar dan mudah dibandingkan; keluarga yang sama menjaga identitas.
- `font-variant-numeric: tabular-nums` pada semua angka tabel dan kartu.
- Ukuran minimum 12px di seluruh aplikasi. Hierarki dibangun lewat ukuran, ketebalan, warna token, dan casing, bukan ukuran di bawah 12px.
- Angka utama di kartu sinyal 24-28px, angka tabel 13-14px, label 12-13px.

## Layout dan Bentuk

- Motif identitas: **garis papan** (satu garis horizontal tipis di bawah header panel yang memuat label sesi pasar nyata: Pra-buka, Sesi 1, Istirahat, Sesi 2, Tutup). Label sesi dihitung dari jam WIB dan kalender bursa, bukan hiasan.
- Radius: kartu 10px, kontrol dan input 6px, badge 4px. Tidak semua elemen berbentuk pil.
- Shadow hanya untuk dialog, dropdown, dan panel yang benar-benar mengambang. Kartu biasa memakai garis `--line`.
- Tanpa glassmorphism, tanpa glow, tanpa background grid, tanpa emoji di UI.
- Ikon: set SVG internal yang relevan (cari, filter, segarkan, tambah, hapus, peringatan). Tanpa ikon sparkle, magic, roket, atau berlian.
- Halaman aplikasi memakai shell dengan navigasi yang dikelompokkan: Pasar (Overview, Scanner), Analisis (Detail saham, Sinyal), Pribadi (Watchlist, Risiko, Jurnal, Backtest), Pengaturan. Penanda halaman aktif memakai bentuk dan bobot, bukan hanya warna.

## Gerakan

- Transisi hover/fokus 120-160ms, buka/tutup panel 160ms.
- Angka yang berubah (harga, skor) boleh memakai highlight singkat saat nilai baru masuk, bukan animasi terus-menerus.
- Tidak ada `animate-ping`, float, marquee, atau pulse dekoratif. Titik status hanya muncul bila menandai state nyata (misalnya data benar-benar live), tanpa glow dan tanpa denyut.
- Semua animasi non-esensial berhenti di bawah `prefers-reduced-motion: reduce`.

## Konten dan Kejujuran

- Tidak ada angka, sinyal, probabilitas, testimoni, atau status palsu. Data contoh wajib diberi label "Data contoh" di layar.
- Setiap tampilan pasar menampilkan kualitas data: "Real-time", "Delayed ±15 mnt", "EOD", atau "Data basi".
- Prediksi selalu menampilkan waktu dibuat dan waktu kedaluwarsa.
- Disclaimer tampil di footer dan pada kartu sinyal/prediksi: informasi pendukung keputusan, bukan jaminan keuntungan.
- Semua tampilan data punya state kosong, memuat, gagal, dan data basi yang menjelaskan penyebab dan langkah berikutnya.
- CTA menyebut tindakan konkret ("Buka scanner", "Hitung ukuran posisi", "Simpan ke jurnal"), bukan "Mulai" atau "Jelajahi".
