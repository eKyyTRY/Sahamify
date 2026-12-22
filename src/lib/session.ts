export type SessionInfo = {
  label: string;
  detail: string;
  open: boolean;
};

function wibClock(now: Date): { weekday: string; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "0";
  return {
    weekday: get("weekday"),
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
  };
}

export function getMarketSession(now: Date = new Date()): SessionInfo {
  const { weekday, minutes } = wibClock(now);
  if (weekday === "Sat" || weekday === "Sun") {
    return {
      label: "Akhir pekan",
      detail: "Bursa tutup. Jadwal berikutnya Senin, pre-opening 08:45 WIB.",
      open: false,
    };
  }
  const isFriday = weekday === "Fri";
  const session1End = isFriday ? 11 * 60 + 30 : 12 * 60;
  const session2Start = isFriday ? 14 * 60 : 13 * 60 + 30;
  const session2End = 15 * 60 + 49;

  if (minutes < 8 * 60 + 45) {
    return { label: "Pra-pasar", detail: "Pre-opening 08:45 WIB, Sesi 1 09:00 WIB.", open: false };
  }
  if (minutes < 9 * 60) {
    return { label: "Pre-opening", detail: "Sesi 1 dimulai 09:00 WIB.", open: false };
  }
  if (minutes < session1End) {
    return {
      label: "Sesi 1",
      detail: `Berakhir ${isFriday ? "11:30" : "12:00"} WIB.`,
      open: true,
    };
  }
  if (minutes < session2Start) {
    return {
      label: "Istirahat",
      detail: `Sesi 2 dimulai ${isFriday ? "14:00" : "13:30"} WIB.`,
      open: false,
    };
  }
  if (minutes < session2End) {
    return { label: "Sesi 2", detail: "Berakhir 15:49 WIB.", open: true };
  }
  if (minutes < 16 * 60) {
    return { label: "Pre-closing", detail: "Pre-closing 15:49-16:00 WIB.", open: false };
  }
  return { label: "Tutup", detail: "Bursa tutup. Data harian menyusul.", open: false };
}
