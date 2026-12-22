const numberFormat0 = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });
const numberFormat1 = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });
const numberFormat2 = new Intl.NumberFormat("id-ID", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatNumber(value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "-";
  if (digits === 2) return numberFormat2.format(value);
  if (digits === 1) return numberFormat1.format(value);
  return numberFormat0.format(value);
}

export function formatRupiah(value: number | null | undefined, digits?: number): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "-";
  const d = digits ?? (Math.abs(value) < 100 ? 2 : 0);
  return `Rp${value.toLocaleString("id-ID", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  })}`;
}

export function formatPercent(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "-";
  const formatted = value.toLocaleString("id-ID", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  const sign = value > 0 ? "+" : "";
  return `${sign}${formatted}%`;
}

export function formatVolume(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "-";
  const abs = Math.abs(value);
  const compact = (num: number) =>
    num.toLocaleString("id-ID", { maximumFractionDigits: 1 });
  if (abs >= 1e12) return `${compact(value / 1e12)} T`;
  if (abs >= 1e9) return `${compact(value / 1e9)} M`;
  if (abs >= 1e6) return `${compact(value / 1e6)} jt`;
  if (abs >= 1e3) return `${compact(value / 1e3)} rb`;
  return numberFormat0.format(value);
}

export function formatCompactRupiah(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "-";
  const abs = Math.abs(value);
  const compact = (num: number) =>
    num.toLocaleString("id-ID", { maximumFractionDigits: 1 });
  if (abs >= 1e12) return `Rp${compact(value / 1e12)} T`;
  if (abs >= 1e9) return `Rp${compact(value / 1e9)} M`;
  if (abs >= 1e6) return `Rp${compact(value / 1e6)} jt`;
  return `Rp${numberFormat0.format(value)}`;
}

type WibParts = {
  day: string;
  month: string;
  year: string;
  hour: string;
  minute: string;
};

const wibFormatter = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

function wibParts(date: Date): WibParts {
  const parts = wibFormatter.formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return {
    day: get("day"),
    month: get("month"),
    year: get("year"),
    hour: get("hour"),
    minute: get("minute"),
  };
}

export function formatWibDate(input: string | number | Date): string {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return "-";
  const p = wibParts(date);
  return `${p.day} ${p.month} ${p.year}`;
}

export function formatWibTime(input: string | number | Date): string {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return "-";
  const p = wibParts(date);
  return `${p.hour}:${p.minute}`;
}

export function formatWibDateTime(input: string | number | Date): string {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return "-";
  const p = wibParts(date);
  return `${p.day} ${p.month} ${p.year} ${p.hour}:${p.minute} WIB`;
}

export function formatScore(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "-";
  return value.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

export function formatRatio(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "-";
  return value.toLocaleString("id-ID", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}
