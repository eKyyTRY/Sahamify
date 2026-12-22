import { SidebarNav } from "@/components/shell/SidebarNav";
import { SessionClock } from "@/components/shell/SessionClock";
import { ThemeToggle } from "@/components/shell/ThemeToggle";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen bg-bg">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-line bg-page px-4 py-5 md:flex">
        <div className="mb-6 px-3">
          <p className="text-lg font-semibold tracking-tight text-fg">CekSaham</p>
          <p className="mt-1 text-xs text-muted">Screening saham BEI</p>
        </div>
        <SidebarNav />
        <div className="mt-auto px-3 pt-6 text-xs leading-relaxed text-muted">
          Data tahap awal dari Yahoo Finance bersifat delayed atau EOD. Bukan jaminan keuntungan.
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b border-line bg-page/95 backdrop-blur-none">
          <div className="mx-auto flex w-full max-w-[1400px] items-center justify-between gap-3 px-4 py-3 md:px-6">
            <div className="flex items-center gap-3">
              <details className="relative md:hidden">
                <summary className="cursor-pointer list-none rounded-md border border-line bg-card px-3 py-1.5 text-xs text-fg">
                  Menu
                </summary>
                <div className="absolute left-0 top-full z-30 mt-2 w-56 rounded-lg border border-line bg-card p-2 shadow-lg">
                  <SidebarNav />
                </div>
              </details>
              <span className="text-sm font-semibold text-fg md:hidden">CekSaham</span>
              <div className="hidden md:block">
                <SessionClock />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="md:hidden">
                <SessionClock />
              </div>
              <ThemeToggle />
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 md:px-6">{children}</main>

        <footer className="border-t border-line bg-page px-4 py-4 md:px-6">
          <div className="mx-auto max-w-[1400px] text-xs leading-relaxed text-muted">
            Informasi di CekSaham adalah alat bantu keputusan, bukan jaminan keuntungan.
            Keputusan transaksi dan risikonya sepenuhnya milik Anda. Data pasar dapat tertunda;
            periksa label kualitas data di setiap tampilan.
          </div>
        </footer>
      </div>
    </div>
  );
}
