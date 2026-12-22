import type { Metadata } from "next";

import { AiAssistant } from "@/components/ai/AiAssistant";

export const metadata: Metadata = {
  title: "Tanya AI | CekSaham",
  description: "Asisten riset saham BEI yang membaca data CekSaham lewat tool.",
};

export default function TanyaAiPage() {
  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-fg">Tanya AI</h1>
        <p className="mt-1 max-w-3xl text-sm leading-relaxed text-muted">
          Asisten ini membaca data pasar, skor scanner, detail saham, hasil backtest, dan kalkulator risiko lewat tool
          read-only. Semua angka berasal dari database CekSaham; AI hanya menjelaskan. Bukan rekomendasi atau jaminan
          keuntungan.
        </p>
      </header>
      <AiAssistant
        context={{ page: "tanya-ai" }}
        title="Asisten CekSaham"
        description="Contoh: ringkasan pasar hari ini, saham dengan skor tinggi di sektor Keuangan, hasil backtest Mode A, atau hitung lot untuk modal 10 juta."
        suggestions={[
          "Bagaimana kondisi IHSG dan regime pasar terakhir?",
          "Tampilkan 5 saham skor tertinggi yang lolos filter",
          "Kenapa backtest Mode A belum lolos gate?",
          "Hitung lot dan risiko untuk modal Rp10.000.000, entry Rp5.975, stop loss Rp5.875",
        ]}
      />
    </div>
  );
}
