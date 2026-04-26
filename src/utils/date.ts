export const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function dateToIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function isoToDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(iso: string, n: number): string {
  const d = isoToDate(iso);
  d.setDate(d.getDate() + n);
  return dateToIso(d);
}

export function daysBetween(a: string, b: string): number {
  const da = isoToDate(a);
  const db = isoToDate(b);
  return Math.round((db.getTime() - da.getTime()) / 86_400_000);
}

export function todayIso(): string {
  return dateToIso(new Date());
}

export function dayLabel(iso: string): string {
  return DAY_LABELS[isoToDate(iso).getDay()];
}

export function isFutureDate(iso: string): boolean {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const d = isoToDate(iso);
  return d > today;
}
