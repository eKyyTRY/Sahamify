"use client";

export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="rounded-lg border border-warn/50 bg-warn/10 p-5">
      <h1 className="text-lg font-semibold text-fg">Gagal memuat halaman</h1>
      <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">
        Terjadi kendala saat mengambil data. Periksa koneksi database lalu coba lagi.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-4 rounded-md bg-accent px-3 py-2 text-sm font-medium text-accent-fg transition-opacity hover:opacity-90"
      >
        Coba lagi
      </button>
    </div>
  );
}
