import { NextResponse } from "next/server";
import { z } from "zod";

import { getBacktest } from "@/lib/queries";

export const dynamic = "force-dynamic";

const idSchema = z.string().uuid();

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json(
      { error: { code: "INVALID_ID", message: "ID backtest tidak valid." } },
      { status: 400 },
    );
  }
  try {
    const result = await getBacktest(id);
    if (!result) {
      return NextResponse.json(
        { error: { code: "NOT_FOUND", message: "Hasil backtest tidak ditemukan." } },
        { status: 404 },
      );
    }
    return NextResponse.json({
      data: result,
      meta: {
        source: "backtest_results",
        data_quality: "eod",
        as_of: result.period_end,
        note: "Hasil backtest historis setelah biaya dan slippage, bukan jaminan kinerja masa depan.",
      },
    });
  } catch {
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Gagal membaca hasil backtest." } },
      { status: 500 },
    );
  }
}
