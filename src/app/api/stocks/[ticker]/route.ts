import { NextResponse } from "next/server";

import { getStockDetail } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ ticker: string }> },
) {
  try {
    const { ticker } = await params;
    const detail = await getStockDetail(ticker);
    if (!detail) {
      return NextResponse.json(
        { error: { code: "NOT_FOUND", message: "Saham tidak ditemukan di universe." } },
        { status: 404 },
      );
    }
    return NextResponse.json({ data: detail, meta: detail.meta });
  } catch {
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Gagal membaca detail saham." } },
      { status: 500 },
    );
  }
}
