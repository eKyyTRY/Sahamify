import { NextResponse } from "next/server";
import { z } from "zod";

import { getChartData, getStockDetail } from "@/lib/queries";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  interval: z.enum(["1d", "5m"]).default("1d"),
  limit: z.coerce.number().int().min(20).max(400).default(180),
});

export async function GET(
  request: Request,
  { params }: { params: Promise<{ ticker: string }> },
) {
  try {
    const { ticker } = await params;
    const parsed = querySchema.safeParse(
      Object.fromEntries(new URL(request.url).searchParams.entries()),
    );
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: "INVALID_QUERY", message: "Parameter interval atau limit tidak valid." } },
        { status: 400 },
      );
    }
    const detail = await getStockDetail(ticker);
    if (!detail) {
      return NextResponse.json(
        { error: { code: "NOT_FOUND", message: "Saham tidak ditemukan di universe." } },
        { status: 404 },
      );
    }
    const chart = await getChartData(detail.stock.id, parsed.data.interval, parsed.data.limit);
    return NextResponse.json({
      data: {
        ticker: detail.stock.ticker,
        interval: parsed.data.interval,
        indicators: chart.indicators,
      },
      meta: chart.meta ?? detail.meta,
    });
  } catch {
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Gagal membaca data indikator." } },
      { status: 500 },
    );
  }
}
