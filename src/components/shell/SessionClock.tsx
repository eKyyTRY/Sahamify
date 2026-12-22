"use client";

import { useEffect, useState } from "react";

import { getMarketSession, type SessionInfo } from "@/lib/session";

export function SessionClock() {
  const [session, setSession] = useState<SessionInfo | null>(null);

  useEffect(() => {
    const update = () => setSession(getMarketSession());
    update();
    const timer = window.setInterval(update, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  if (!session) {
    return (
      <span className="text-xs text-muted" aria-live="polite">
        Memuat jadwal sesi...
      </span>
    );
  }

  return (
    <div
      className="flex items-center gap-2 text-xs"
      title="Jadwal sesi mengikuti jam bursa hari kerja. Libur bursa belum diperiksa pada jam ini."
    >
      <span
        aria-hidden="true"
        className={`inline-block h-2 w-2 rounded-sm ${session.open ? "bg-accent" : "bg-faint"}`}
      />
      <span className="font-medium text-fg">{session.label}</span>
      <span className="hidden text-muted sm:inline">{session.detail}</span>
    </div>
  );
}
