import { NextResponse } from "next/server";

import { getLatestSnapshot } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const snapshot = await getLatestSnapshot();
    if (!snapshot) {
      return NextResponse.json(
        {
          error: {
            code: "NO_SNAPSHOT",
            message: "Snapshot pasar belum tersedia. Jalankan ingestion dan compute terlebih dahulu.",
          },
        },
        { status: 503 },
      );
    }
    return NextResponse.json({ data: snapshot, meta: snapshot.meta });
  } catch {
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Gagal membaca snapshot pasar." } },
      { status: 500 },
    );
  }
}
