import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-bg px-4">
      <div className="w-full max-w-md rounded-lg border border-line bg-card p-6 text-center">
        <p className="num text-sm text-muted">404</p>
        <h1 className="mt-2 text-xl font-semibold text-fg">Saham tidak ditemukan</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Kode saham tidak ada di universe CekSaham. Periksa kembali kode atau buka daftar scanner.
        </p>
        <Link
          href="/scanner"
          className="mt-5 inline-block rounded-md bg-accent px-3 py-2 text-sm font-medium text-accent-fg"
        >
          Buka scanner
        </Link>
      </div>
    </div>
  );
}
