import { ref } from "vue";
import type { MoodEntry, DayRecord, ChipTemplate, MoodStats } from "../types";
import { isFutureDate } from "../utils/date";

const DAYS_KEY = "howlifeis:days";
const TEMPLATES_KEY = "howlifeis:templates";
const MAX_CHIPS_PER_DAY = 6;

const _days = new Map<string, DayRecord>();
let _templates: ChipTemplate[] = [];
let _templateNextId = 1;

export const version = ref(0);
export const persistError = ref<string | null>(null);

function bump() {
  version.value++;
  persist();
}

// --- Persistence ---

function persist() {
  try {
    const dayData: Record<string, DayRecord> = {};
    for (const [id, record] of _days) {
      if (record.good.length > 0 || record.bad.length > 0) {
        dayData[id] = {
          good: record.good.map((e) => ({ icon: e.icon, label: e.label })),
          bad: record.bad.map((e) => ({ icon: e.icon, label: e.label })),
        };
      }
    }
    localStorage.setItem(DAYS_KEY, JSON.stringify(dayData));
    localStorage.setItem(TEMPLATES_KEY, JSON.stringify({ nextId: _templateNextId, templates: _templates }));
    persistError.value = null;
  } catch {
    persistError.value = "Couldn't save — storage may be full";
  }
}

function load() {
  try {
    const raw = localStorage.getItem(DAYS_KEY);
    if (raw) {
      const data = JSON.parse(raw) as Record<string, DayRecord>;
      for (const [id, record] of Object.entries(data)) {
        if (!record.good && !record.bad) continue;
        _days.set(id, {
          good: Array.isArray(record.good) ? [...record.good] : [],
          bad: Array.isArray(record.bad) ? [...record.bad] : [],
        });
      }
    }
  } catch { /* corrupt */ }

  try {
    const raw = localStorage.getItem(TEMPLATES_KEY);
    if (raw) {
      const data = JSON.parse(raw) as { nextId: number; templates: ChipTemplate[] };
      if (typeof data.nextId === "number") _templateNextId = data.nextId;
      if (Array.isArray(data.templates)) _templates = [...data.templates];
    }
  } catch { /* corrupt */ }
}

load();

// --- Day reads ---

export function getDay(id: string): DayRecord | null {
  return _days.get(id) ?? null;
}

export function isDayFull(dayId: string): boolean {
  const record = _days.get(dayId);
  if (!record) return false;
  return record.good.length + record.bad.length >= MAX_CHIPS_PER_DAY;
}

// --- Day mutations ---

function ensureDay(dayId: string): DayRecord {
  let record = _days.get(dayId);
  if (!record) {
    record = { good: [], bad: [] };
    _days.set(dayId, record);
  }
  return record;
}

function validEntry(entry: MoodEntry): MoodEntry | null {
  const icon = typeof entry.icon === "string" ? entry.icon.trim() : "";
  const label = typeof entry.label === "string" ? entry.label.trim() : "";
  if (!icon || !label) return null;
  return { icon, label };
}

export function addEntry(dayId: string, section: "good" | "bad", entry: MoodEntry, index?: number): boolean {
  if (isDayFull(dayId)) return false;
  const e = validEntry(entry);
  if (!e) return false;
  const record = ensureDay(dayId);
  if (index !== undefined) {
    record[section].splice(index, 0, e);
  } else {
    record[section].push(e);
  }
  bump();
  return true;
}

export function removeEntry(dayId: string, section: "good" | "bad", index: number): MoodEntry | null {
  const record = _days.get(dayId);
  if (!record) return null;
  const arr = record[section];
  if (index < 0 || index >= arr.length) return null;
  const [removed] = arr.splice(index, 1);
  bump();
  return removed;
}

export function updateEntry(dayId: string, section: "good" | "bad", index: number, entry: MoodEntry) {
  const record = _days.get(dayId);
  if (!record || !record[section][index]) return;
  const e = validEntry(entry);
  if (!e) return;
  record[section][index] = e;
  bump();
}

export function moveEntry(
  srcDayId: string, srcSection: "good" | "bad", srcIndex: number,
  dstDayId: string, dstSection: "good" | "bad",
  entry: MoodEntry,
): boolean {
  const e = validEntry(entry);
  if (!e) return false;
  const isSameDay = srcDayId === dstDayId;
  if (!isSameDay && isDayFull(dstDayId)) return false;

  const srcRecord = _days.get(srcDayId);
  if (!srcRecord || srcIndex < 0 || srcIndex >= srcRecord[srcSection].length) return false;
  srcRecord[srcSection].splice(srcIndex, 1);

  const dstRecord = ensureDay(dstDayId);
  dstRecord[dstSection].push(e);
  bump();
  return true;
}

// --- Template reads ---

export function getTemplates(): readonly ChipTemplate[] {
  return _templates;
}

// --- Template mutations ---

export function addTemplate(icon: string, label: string) {
  _templates.push({ id: String(_templateNextId++), icon, label });
  bump();
}

export function updateTemplate(id: string, icon: string, label: string) {
  const t = _templates.find((t) => t.id === id);
  if (!t) return;
  t.icon = icon;
  t.label = label;
  bump();
}

export function removeTemplate(id: string) {
  const idx = _templates.findIndex((t) => t.id === id);
  if (idx === -1) return;
  _templates.splice(idx, 1);
  bump();
}

// --- Stats ---

export function linearRegression(values: number[]): { slope: number; intercept: number } {
  const n = values.length;
  if (n === 0) return { slope: 0, intercept: 0 };
  if (n === 1) return { slope: 0, intercept: values[0] };

  let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += values[i];
    sumXY += i * values[i];
    sumXX += i * i;
  }
  const denom = n * sumXX - sumX * sumX;
  if (denom === 0) return { slope: 0, intercept: sumY / n };

  const slope = (n * sumXY - sumX * sumY) / denom;
  const intercept = (sumY - slope * sumX) / n;
  return { slope, intercept };
}

function getSortedPastDays(): { id: string; good: number; bad: number; net: number }[] {
  const result: { id: string; good: number; bad: number; net: number }[] = [];
  for (const [id, record] of _days) {
    if (isFutureDate(id)) continue;
    if (record.good.length === 0 && record.bad.length === 0) continue;
    result.push({ id, good: record.good.length, bad: record.bad.length, net: record.good.length - record.bad.length });
  }
  result.sort((a, b) => a.id.localeCompare(b.id));
  return result;
}

export function getRecentPastNets(count: number): { lastDate: string; nets: number[] } {
  const pastDays = getSortedPastDays();
  const recent = pastDays.slice(-count);
  return {
    lastDate: recent.length > 0 ? recent[recent.length - 1].id : "",
    nets: recent.map((d) => d.net),
  };
}

export function getStats(): MoodStats {
  const pastDays = getSortedPastDays();

  const days = pastDays.length;
  if (days === 0) {
    return { totalGood: 0, totalBad: 0, avgNet: 0, trend: "steady", forecastNet: null, days: 0 };
  }

  const totalGood = pastDays.reduce((s, d) => s + d.good, 0);
  const totalBad = pastDays.reduce((s, d) => s + d.bad, 0);
  const avgNet = pastDays.reduce((s, d) => s + d.net, 0) / days;

  let trend: "up" | "down" | "steady" = "steady";
  if (days >= 7) {
    const recent = pastDays.slice(-7);
    const recentAvg = recent.reduce((s, d) => s + d.net, 0) / recent.length;
    const older = pastDays.slice(-14, -7);
    if (older.length > 0) {
      const olderAvg = older.reduce((s, d) => s + d.net, 0) / older.length;
      if (recentAvg - olderAvg > 1.0) trend = "up";
      else if (olderAvg - recentAvg > 1.0) trend = "down";
    }
  }

  let forecastNet: number | null = null;
  if (days >= 2) {
    const nets = pastDays.slice(-7).map((d) => d.net);
    const { slope, intercept } = linearRegression(nets);
    forecastNet = intercept + slope * nets.length;
  }

  return { totalGood, totalBad, avgNet, trend, forecastNet, days };
}

// --- Export/Import ---

export function exportAll(): string {
  const days: Record<string, DayRecord> = {};
  for (const [id, record] of _days) {
    if (record.good.length > 0 || record.bad.length > 0) {
      days[id] = {
        good: record.good.map((e) => ({ icon: e.icon, label: e.label })),
        bad: record.bad.map((e) => ({ icon: e.icon, label: e.label })),
      };
    }
  }
  return JSON.stringify({ version: 1, days, templates: { nextId: _templateNextId, templates: _templates } }, null, 2);
}

export function importAll(json: string): string | null {
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(json);
  } catch {
    return "File is not valid JSON";
  }

  if (typeof data !== "object" || data === null || (!data.days && !data.templates)) {
    return "File doesn't contain mood data";
  }

  try {
    localStorage.setItem("howlifeis:backup", exportAll());
  } catch { /* best-effort backup */ }

  _days.clear();
  _templates = [];
  _templateNextId = 1;

  if (data.days && typeof data.days === "object") {
    const days = data.days as Record<string, DayRecord>;
    for (const [id, record] of Object.entries(days)) {
      if (!record || typeof record !== "object") continue;
      const good = Array.isArray(record.good)
        ? record.good.filter((e: MoodEntry) => validEntry(e)).map((e: MoodEntry) => validEntry(e)!)
        : [];
      const bad = Array.isArray(record.bad)
        ? record.bad.filter((e: MoodEntry) => validEntry(e)).map((e: MoodEntry) => validEntry(e)!)
        : [];
      if (good.length > 0 || bad.length > 0) {
        _days.set(id, { good, bad });
      }
    }
  }

  if (data.templates && typeof data.templates === "object") {
    const tpl = data.templates as { nextId: number; templates: ChipTemplate[] };
    if (typeof tpl.nextId === "number") _templateNextId = tpl.nextId;
    if (Array.isArray(tpl.templates)) {
      _templates = tpl.templates.filter((t) =>
        typeof t.id === "string" && typeof t.icon === "string" && t.icon.trim() && typeof t.label === "string" && t.label.trim()
      );
    }
  }

  bump();
  return null;
}
