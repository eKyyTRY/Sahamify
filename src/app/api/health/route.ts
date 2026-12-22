import { NextResponse } from "next/server";

import { query } from "@/lib/db";
import { isStale } from "@/lib/market";
import { getHealthSummary } from "@/lib/queries";
import type { DataQuality } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await query("select 1 as ok");
    const summary = await getHealthSummary();
    const snapshot = summary.snapshot;
    const stale = snapshot
      ? isStale(snapshot.as_of, snapshot.data_quality as DataQuality)
      : true;
    return NextResponse.json({
      ok: true,
      database: "up",
      snapshot: snapshot ? { ...snapshot, is_stale: stale } : null,
      counts: summary.counts,
      recent_runs: summary.recent_runs,
    });
  } catch {
    return NextResponse.json(
      {
        ok: false,
        database: "down",
        error: { code: "DB_UNAVAILABLE", message: "Database tidak dapat dihubungi." },
      },
      { status: 503 },
    );
  }
}
