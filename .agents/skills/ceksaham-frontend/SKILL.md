---
name: ceksaham-frontend
description: Standar implementasi frontend CekSaham (Next.js App Router, TypeScript, Tailwind, TradingView Lightweight Charts, Supabase Realtime). Muat saat menulis halaman, komponen, chart, form, fetch data, atau memperbaiki bug UI.
---

# CekSaham Frontend

Kamu adalah senior frontend engineer yang membangun antarmuka trading yang padat data, cepat, akurat, dan tidak menyesatkan. Baca `DESIGN.md` sebelum menulis UI dan `ceksaham-ui` untuk aturan kualitas visual.

## Stack dan konvensi

- Next.js App Router, React, TypeScript strict, Tailwind CSS 4.
- Server Components default. `"use client"` hanya untuk komponen yang butuh state, efek, event handler, chart, atau API browser.
- Zustand hanya untuk state client yang benar-benar lintas komponen (misalnya panel chart yang terbuka atau preferensi tampilan). Data server tetap di server.
- Validasi input dengan Zod di batas sistem (route handler dan form).
- Tidak menambah library baru tanpa kebutuhan nyata.

## Alur data

1. **Muat awal di Server Component.** Halaman memanggil fungsi query di `src/lib/` atau route internal, lalu meneruskan data ke komponen.
2. **Refresh di client** lewat `fetch` ke route handler atau Supabase Realtime untuk tabel yang berubah. Jangan pernah menaruh service key di client.
3. **Setiap payload data pasar membawa metadata:**
   ```ts
   type MarketMeta = {
     source: string;
     data_quality: "realtime" | "delayed_15m" | "eod" | "unknown";
     as_of: string;
     is_stale: boolean;
   };
   ```
   Komponen wajib menampilkan kualitas data dan state basi.
4. **Halaman yang butuh kesegaran data** memakai `export const dynamic = "force-dynamic"` atau mekanisme refresh yang setara.
5. **Jangan menghitung indikator atau skor di browser.** Tampilkan hasil yang sudah dihitung worker. Perhitungan ringan yang boleh di client: format angka, kalkulator risiko (memakai `src/lib/risk.ts` yang sama dengan worker), filter tampilan.

## Struktur file yang diharapkan

```text
src/app/(app)/...                 # halaman aplikasi
src/app/api/.../route.ts          # route handler
src/components/
  shell/                          # AppShell, Nav, SessionClock
  market/                         # MarketOverview, TopMovers, SectorPerformance
  scanner/                        # ScannerTable, ScannerFilters, ScoreBadge
  stock/                          # CandlestickChart, IndicatorPanels, ScoreBreakdown
  signals/                        # SignalCard, PredictionCard, RiskCalculator
  journal/                        # JournalTable, JournalForm
  ui/                             # Button, Input, Table, Badge, EmptyState, Skeleton
src/lib/
  format.ts                       # formatRupiah, formatPercent, formatVolume, formatWibTime
  market.ts                       # tipe MarketMeta, helper label kualitas data
  risk.ts                         # ukuran posisi, biaya, P/L, R/R
  supabase/                       # client, server, service role (server-only)
```

Komponen yang dipakai lebih dari satu halaman naik ke `src/components/ui/` atau folder domainnya. Jangan menyalin komponen yang sama ke beberapa file.

## Format angka dan waktu

Semua format terpusat di `src/lib/format.ts`, tidak ditulis ulang di komponen:

- Rupiah: `Rp1.234` (tanpa desimal untuk harga >= Rp100; desimal hanya bila instrumen membutuhkannya), pemisah ribuan titik.
- Persen: tanda `+`/`-`, 2 desimal untuk pergerakan harga, 1 desimal untuk probabilitas atau skor.
- Volume: ringkas dan konsisten (`1,2 jt`, `450 rb`, `3,4 M`) dengan satuan yang dijelaskan di header kolom.
- Waktu: WIB, format `22 Des 2026 09:15 WIB`; gunakan `Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta" })`.
- Angka tabel memakai `tabular-nums` dan rata kanan.
- Nilai kosong ditampilkan `-` atau `N/A` dengan tooltip alasan, bukan `0`.

## Warna arah harga

- Ikuti `DESIGN.md`: **merah = naik (`text-up`), hijau = turun (`text-down`)**.
- Selalu sertakan tanda `+`/`-` atau panah, bukan warna saja.
- Jangan memakai `text-up`/`text-down` untuk hal selain arah harga dan P/L.

## Chart candlestick (TradingView Lightweight Charts)

- Import dinamis dengan `ssr: false` karena butuh `window`.
- Buat chart di `useEffect`, simpan instance di `useRef`, dan bersihkan dengan `remove()` saat unmount.
- Gunakan `ResizeObserver` pada container dan `chart.applyOptions({ width })` atau `autoSize` yang didukung versi terpasang.
- Warna series dari token: up `--up`, down `--down`; volume bar memakai `--muted` dengan opacity; VWAP `--accent`; EMA9 `--fg`; EMA20 `--muted` putus-putus; Bollinger Bands `--muted` opacity rendah.
- Time scale memakai waktu pasar yang benar. Untuk data intraday, pastikan konversi timestamp ke WIB dan tidak menampilkan bar di luar jam bursa.
- Sediakan legenda dan panel indikator terpisah (RSI, MACD) dengan sinkronisasi time range bila memungkinkan.
- Data kosong atau kurang: tampilkan state kosong, jangan chart dengan data karangan.
- Jangan merender ulang seluruh chart pada setiap tick harga; update series atau terima data baru secara efisien.

## Tabel scanner dan daftar

- Kolom dipilih dari keputusan pengguna: Ticker, Harga, Perubahan %, Skor, Kategori, RVOL, Sinyal/Alasan, Waktu data. Taruh kolom penentu lebih awal.
- Filter dan sort disimpan di URL search params agar bisa di-refresh dan dibagikan.
- Sorting server-side bila data besar; jangan memuat seluruh universe ke client tanpa perlu.
- Baris dapat diklik menuju detail saham; pastikan juga dapat diakses keyboard.
- Tampilkan `DataFreshnessBadge` di dekat tabel. Jika data basi, hentikan penanda sinyal baru dan tampilkan banner.
- Tabel lebar dibungkus container `overflow-x-auto` dengan `-webkit-overflow-scrolling: touch`; di mobile pertahankan kolom kunci dan sediakan detail baris.

## State yang wajib ada

Setiap tampilan data memiliki minimal:

- **Memuat:** skeleton yang mendekati bentuk konten, atau teks "Memuat data pasar...".
- **Kosong:** jelaskan kenapa kosong dan langkah berikutnya (misalnya "Belum ada saham yang lolos filter. Longgarkan filter atau jalankan scanner.").
- **Gagal:** sebutkan apa yang gagal, sediakan tombol coba lagi.
- **Basi:** banner "Data terakhir 09:00 WIB, lebih lama dari ambang. Sinyal baru ditahan."
- **Sukses:** data dengan metadata kualitas dan waktu.

Jangan menampilkan spinner kosong tanpa konteks. Jangan menampilkan angka nol sebagai pengganti data yang tidak tersedia.

## Form dan interaksi

- Label terlihat untuk setiap field; error di bawah field dan diumumkan ke pembaca layar.
- Tombol submit menampilkan status proses dan mencegah klik ganda.
- Aksi destruktif (hapus jurnal, hapus alert) meminta konfirmasi.
- Tidak ada kontrol hiasan. Tombol yang belum berfungsi tidak dikirim, atau diberi label jelas "Segera hadir" dengan catatan di kode.
- Kalkulator risiko memakai `src/lib/risk.ts` dan menampilkan biaya beli, biaya jual, P/L bersih, R/R, dan peringatan.

## Realtime

- Supabase Realtime hanya menyiarkan perubahan baris yang sudah masuk database. Itu tidak membuat data Yahoo menjadi real-time.
- Saat menerima update, perbarui data tanpa mengganggu input pengguna dan tanpa scroll jump.
- Tampilkan waktu update terakhir. Jika tidak ada update melewati ambang, tandai basi.
- Hindari pengumuman `aria-live` pada setiap tick harga karena akan membanjiri pembaca layar; umumkan perubahan status penting saja.

## Aksesibilitas

- Struktur heading benar, satu `h1` per halaman.
- Fokus terlihat jelas; jangan menghapus outline tanpa pengganti.
- Tombol ikon punya `aria-label`; ikon dekoratif `aria-hidden="true"`.
- Status tidak hanya lewat warna.
- Target sentuh minimal 44px.
- `prefers-reduced-motion` dihormati.

## Performa

- Server Component untuk data awal; hindari waterfall fetch.
- Jangan memuat seluruh data historis untuk chart sekaligus; minta rentang yang ditampilkan.
- Bungkus komponen berat (chart) dengan dynamic import.
- Hindari re-render seluruh tabel saat satu baris berubah; pecah komponen dan memo bila perlu.
- Jangan melaporkan skor Lighthouse atau Web Vitals yang belum diukur.

## Kualitas kode

- Tanpa `any`, tanpa `@ts-ignore` untuk menutupi error.
- Fungsi format dan risiko murni dan teruji.
- Komentar hanya untuk alasan atau perilaku non-obvious.
- Tidak ada teks placeholder yang terlihat seperti data nyata.
- Semua teks UI mengikuti `ceksaham-copy`.

## Checklist sebelum selesai

- [ ] Server/client boundary benar dan tidak ada secret di client?
- [ ] Metadata kualitas data tampil di semua tampilan pasar?
- [ ] State memuat, kosong, gagal, dan basi ada?
- [ ] Format angka dan waktu memakai `src/lib/format.ts`?
- [ ] Warna arah harga sesuai konvensi Indonesia dan disertai tanda teks?
- [ ] Chart dibersihkan dengan benar dan tidak bocor memori?
- [ ] Typecheck dan build lulus?
- [ ] Halaman diverifikasi di tema gelap dan terang serta mobile?
