import { NextResponse } from "next/server";

import { getLiveQuote, normalizeQuoteCode, quoteProvider, type LiveQuote } from "@/lib/quotes";

export const dynamic = "force-dynamic";

const MAX_SYMBOLS = 30;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const raw = searchParams.get("symbols") ?? "";
  const codes = Array.from(
    new Set(
      raw
        .split(",")
        .map((item) => normalizeQuoteCode(item))
        .filter((code): code is string => code !== null),
    ),
  );

  if (codes.length === 0 || codes.length > MAX_SYMBOLS) {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_QUERY",
          message: `Parameter symbols wajib berisi 1-${MAX_SYMBOLS} kode saham dipisah koma, mis. BBCA,BBRI,^JKSE.`,
        },
      },
      { status: 400 },
    );
  }

  const data = await Promise.all(
    codes.map(async (code) => {
      try {
        const quote = await getLiveQuote(code);
        return quote ?? { ticker: code, error: "NOT_FOUND" };
      } catch {
        return { ticker: code, error: "UPSTREAM_ERROR" };
      }
    }),
  );

  const provider = quoteProvider();
  const quoteItems = data.filter((item): item is LiveQuote => "meta" in item);
  const sources = Array.from(new Set(quoteItems.map((item) => item.meta.source)));
  const qualities = Array.from(new Set(quoteItems.map((item) => item.meta.data_quality)));
  return NextResponse.json({
    data,
    meta: {
      source: sources.join(",") || provider,
      data_quality: qualities.length === 1 ? qualities[0] : "mixed",
      note:
        provider === "datasectors"
          ? "Sumber utama DataSectors (chart-saham 1m latest) dengan fallback Yahoo. Label real-time hanya diberikan bila umur data <= 2 menit saat jam bursa."
          : "Harga terbaru dari Yahoo Finance, delayed ±15 menit, bukan feed real-time bursa. Isi DATASECTORS_API_KEY untuk sumber real-time.",
    },
  });
}
