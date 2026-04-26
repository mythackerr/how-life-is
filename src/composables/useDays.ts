import { ref, computed } from "vue";
import * as store from "../store/dataStore";
import type { DayData, DayScore, MoodEntry, DragSource, MoodStats } from "../types";
import { addDays, todayIso, dayLabel, isFutureDate, daysBetween } from "../utils/date";

const WINDOW_RADIUS = 10;

export function useDays() {
  const centerDate = ref(todayIso());
  const landedKey = ref<{ dayId: string; key: string } | null>(null);

  const visibleDays = computed<DayData[]>(() => {
    store.version.value;
    const result: DayData[] = [];
    for (let i = -WINDOW_RADIUS; i <= WINDOW_RADIUS; i++) {
      const iso = addDays(centerDate.value, i);
      const record = store.getDay(iso);
      result.push({
        id: iso,
        label: dayLabel(iso),
        good: record?.good ?? [],
        bad: record?.bad ?? [],
        isFuture: isFutureDate(iso),
      });
    }
    return result;
  });

  const scores = computed<DayScore[]>(() =>
    visibleDays.value.map((day) => {
      const good = day.good.length;
      const bad = day.bad.length;
      return { dayId: day.id, good, bad, net: good - bad, isFuture: day.isFuture };
    })
  );

  const predictedScores = computed<number[]>(() => {
    store.version.value;
    const { lastDate, nets } = store.getRecentPastNets(7);
    if (nets.length < 2 || !lastDate) return [];

    const { slope, intercept } = store.linearRegression(nets);
    const lastIndex = nets.length - 1;

    const futureDays = visibleDays.value.filter((d) => d.isFuture);
    return futureDays.map((day) => {
      const daysAhead = daysBetween(lastDate, day.id);
      return intercept + slope * (lastIndex + daysAhead);
    });
  });

  const maxAbsScore = computed(() => {
    let max = 0;
    for (const s of scores.value) {
      max = Math.max(max, Math.abs(s.net), s.good, s.bad);
    }
    for (const p of predictedScores.value) {
      max = Math.max(max, Math.abs(p));
    }
    return max;
  });

  const yRange = computed(() => Math.max(6, maxAbsScore.value));

  const stats = computed<MoodStats>(() => {
    store.version.value;
    return store.getStats();
  });

  function isDayFull(dayId: string): boolean {
    store.version.value;
    return store.isDayFull(dayId);
  }

  function dropEntry(dayId: string, section: "good" | "bad", entry: MoodEntry, source: DragSource | null): boolean {
    let ok: boolean;
    if (source) {
      ok = store.moveEntry(source.dayId, source.section, source.index, dayId, section, entry);
    } else {
      ok = store.addEntry(dayId, section, entry);
    }
    if (ok) {
      const record = store.getDay(dayId);
      if (record) {
        const key = `${section}-${record[section].length - 1}`;
        landedKey.value = { dayId, key };
        setTimeout(() => {
          if (landedKey.value?.dayId === dayId && landedKey.value?.key === key) {
            landedKey.value = null;
          }
        }, 400);
      }
    }
    return ok;
  }

  function removeEntry(dayId: string, section: "good" | "bad", index: number): MoodEntry | null {
    return store.removeEntry(dayId, section, index);
  }

  function addEntry(dayId: string, section: "good" | "bad", entry: MoodEntry, index?: number): boolean {
    return store.addEntry(dayId, section, entry, index);
  }

  function updateEntry(dayId: string, section: "good" | "bad", index: number, entry: MoodEntry) {
    store.updateEntry(dayId, section, index, entry);
  }

  function setCenterDate(iso: string) {
    centerDate.value = iso;
  }

  return {
    visibleDays,
    centerDate,
    landedKey,
    scores,
    predictedScores,
    yRange,
    stats,
    dropEntry,
    removeEntry,
    addEntry,
    updateEntry,
    setCenterDate,
    isDayFull,
  };
}
