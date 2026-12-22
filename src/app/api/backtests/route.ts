import { NextResponse } from "next/server";
import { z } from "zod";

import { listBacktests } from "@/lib/queries";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(10),
  mode: z.enum(["morning_intraday", "overnight_close_to_open"]).optional(),
});

export async function GET(request: Request) {
  const url = new URL(request.url);
  const parsed = querySchema.safeParse({
    limit: url.searchParams.get("limit") ?? undefined,
    mode: url.searchParams.get("mode") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "INVALID_QUERY", message: "Parameter query tidak valid (limit 1–50, mode morning_intraday/overnight_close_to_open)." } },
      { status: 400 },
    );
  }
  try {
    const results = await listBacktests(parsed.data.limit, parsed.data.mode);
    return NextResponse.json({
      data: results,
      meta: {
        count: results.length,
        source: "backtest_results",
        data_quality: "eod",
        note: "Hasil backtest historis, bukan jaminan kinerja masa depan.",
      },
    });
  } catch {
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Gagal membaca daftar backtest." } },
      { status: 500 },
    );
  }
}
