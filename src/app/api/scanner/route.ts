import { NextResponse } from "next/server";
import { z } from "zod";

import { filterScores, getLatestSnapshot, getScannerScores } from "@/lib/queries";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  view: z.enum(["eligible", "excluded", "all"]).optional(),
  sector: z.string().trim().max(80).optional(),
  category: z
    .enum(["strong_potential", "positive", "neutral", "weak", "high_risk"])
    .optional(),
  q: z.string().trim().max(60).optional(),
});

export async function GET(request: Request) {
  try {
    const raw = Object.fromEntries(new URL(request.url).searchParams.entries());
    const parsed = querySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: "INVALID_QUERY", message: "Parameter query tidak valid." } },
        { status: 400 },
      );
    }
    const filters = {
      view: parsed.data.view ?? "eligible",
      sector: parsed.data.sector || undefined,
      category: parsed.data.category,
      q: parsed.data.q || undefined,
    };
    const [rows, snapshot] = await Promise.all([getScannerScores(), getLatestSnapshot()]);
    const meta = snapshot?.meta ?? rows[0]?.meta ?? null;
    if (!meta) {
      return NextResponse.json(
        { error: { code: "NO_DATA", message: "Skor scanner belum tersedia." } },
        { status: 503 },
      );
    }
    const data = filterScores(rows, filters);
    return NextResponse.json({ data, meta, filters });
  } catch {
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Gagal membaca data scanner." } },
      { status: 500 },
    );
  }
}
