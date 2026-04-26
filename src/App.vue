<script lang="ts" setup>
import { DragDropProvider, DragOverlay } from "@dnd-kit/vue";
import { PointerSensor, PointerActivationConstraints } from "@dnd-kit/dom";
import DayColumn from "./components/DayColumn.vue";
import ScoreLine from "./components/ScoreLine.vue";
import ChipCreator from "./components/ChipCreator.vue";
import TrashZone from "./components/TrashZone.vue";
import type { EditingChip } from "./components/ChipCreator.vue";
import Lenis from "lenis";
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from "vue";
import { useDays } from "./composables/useDays";
import { useInfiniteScroll } from "./composables/useInfiniteScroll";
import { usePuff } from "./composables/usePuff";
import { useHaptics } from "./composables/useHaptics";
import { useChipTemplates } from "./composables/useChipTemplates";
import * as dataStore from "./store/dataStore";
import { todayIso, addDays } from "./utils/date";
import type { DragStartEvent, DragEndEvent } from "@dnd-kit/dom";
import type { MoodEntry, DragSource, ChipDragData, DropZoneData } from "./types";

const {
  visibleDays, scores, predictedScores, yRange, landedKey, stats,
  dropEntry, removeEntry, updateEntry, setCenterDate, isDayFull,
} = useDays();
const { spawn: puff } = usePuff();
const haptics = useHaptics();
const { add: addTemplate, remove: removeTemplate } = useChipTemplates();

// --- Chip editing (bottom panel) ---
const editingChip = ref<EditingChip | null>(null);

function handleEditEntry(dayId: string, section: "good" | "bad", index: number) {
  const day = visibleDays.value.find((d) => d.id === dayId);
  if (!day) return;
  const entry = day[section][index];
  if (!entry) return;
  editingChip.value = { dayId, section, index, icon: entry.icon, label: entry.label };
}

function handleSaveChip(dayId: string, section: "good" | "bad", index: number, icon: string, label: string) {
  updateEntry(dayId, section, index, { icon, label });
  editingChip.value = null;
  haptics.trigger("success");
}

function handleCancelChip() {
  editingChip.value = null;
}

function handleRemove(dayId: string, section: "good" | "bad", index: number) {
  const day = visibleDays.value.find((d) => d.id === dayId);
  if (!day) return;
  const entry = day[section][index];
  if (!entry) return;

  const chipEl = document.querySelector(`[data-chip-id="chip-${dayId}-${section}-${index}"]`);
  if (chipEl) {
    puff(chipEl.getBoundingClientRect(), entry.icon, section);
  }
  haptics.trigger("medium");
  removeEntry(dayId, section, index);
}

// --- Mood summary (reads from dataStore via stats) ---
const moodSummary = computed(() => {
  const s = stats.value;
  if (s.days === 0) return null;

  let moodLabel: string;
  let moodColor: string;
  let moodEmoji: string;
  if (s.avgNet >= 2) { moodLabel = "Great"; moodColor = "var(--good-text)"; moodEmoji = "😊"; }
  else if (s.avgNet >= 0.5) { moodLabel = "Good"; moodColor = "var(--good-light)"; moodEmoji = "🙂"; }
  else if (s.avgNet >= -0.5) { moodLabel = "Neutral"; moodColor = "var(--text-muted)"; moodEmoji = "😐"; }
  else if (s.avgNet >= -2) { moodLabel = "Low"; moodColor = "var(--bad-light)"; moodEmoji = "😔"; }
  else { moodLabel = "Rough"; moodColor = "var(--bad-text)"; moodEmoji = "😢"; }

  return { moodLabel, moodColor, moodEmoji, trend: s.trend, days: s.days };
});

const sensors = [
  PointerSensor.configure({
    activationConstraints: (event: PointerEvent) => {
      if (event.pointerType === "touch") {
        return [new PointerActivationConstraints.Delay({ value: 250, tolerance: 10 })];
      }
      return [new PointerActivationConstraints.Distance({ value: 5 })];
    },
  }),
];

const draggedChip = ref<{
  icon: string;
  label: string;
  variant?: "good" | "bad";
} | null>(null);
const dragSourceDayId = ref<string | null>(null);

function onDragStart(event: DragStartEvent) {
  const data = event.operation.source?.data as ChipDragData | undefined;
  if (data) {
    draggedChip.value = {
      icon: data.icon,
      label: data.label,
      variant: data.variant,
    };
    dragSourceDayId.value = data.source?.dayId ?? null;
  }
  haptics.trigger("light");
}

function onDragEnd(event: DragEndEvent) {
  if (!event.canceled) {
    const sourceData = event.operation.source?.data as ChipDragData | undefined;
    const targetRaw = event.operation.target?.data as Record<string, unknown> | undefined;
    if (sourceData && targetRaw) {
      if (targetRaw.type === "trash") {
        handleTrashDrop(sourceData);
      } else if (targetRaw.type === "chip-library" && sourceData.type === "move" && sourceData.source) {
        handleReturnToLibrary(sourceData);
      } else {
        const targetData = targetRaw as unknown as DropZoneData;
        if (targetData.dayId && targetData.section) {
          handleDrop(
            targetData.dayId,
            targetData.section,
            { icon: sourceData.icon, label: sourceData.label },
            sourceData.source ?? null,
            sourceData.type === "create" ? sourceData.templateId : undefined,
          );
        }
      }
    }
  }
  draggedChip.value = null;
  dragSourceDayId.value = null;
}

function handleTrashDrop(data: ChipDragData) {
  if (data.type === "move" && data.source) {
    const chipEl = document.querySelector(`[data-chip-id="chip-${data.source.dayId}-${data.source.section}-${data.source.index}"]`);
    if (chipEl) {
      puff(chipEl.getBoundingClientRect(), data.icon, data.source.section);
    }
    removeEntry(data.source.dayId, data.source.section, data.source.index);
    haptics.trigger("medium");
  } else if (data.type === "create" && data.templateId) {
    removeTemplate(data.templateId);
    haptics.trigger("medium");
  }
}

function handleReturnToLibrary(data: ChipDragData) {
  if (!data.source) return;
  const removed = removeEntry(data.source.dayId, data.source.section, data.source.index);
  if (!removed) return;
  addTemplate(removed.icon, removed.label);
  haptics.trigger("selection", { intensity: 0.8 });
}

async function handleDrop(
  dayId: string,
  section: "good" | "bad",
  entry: MoodEntry,
  source: DragSource | null,
  templateId?: string,
) {
  const ok = dropEntry(dayId, section, entry, source);
  if (!ok) return;
  if (!onboarded.value) {
    onboarded.value = true;
    localStorage.setItem(ONBOARDED_KEY, "1");
  }
  if (!templateId) {
    haptics.trigger(section === "good" ? "success" : "medium", { intensity: 0.8 });
  }
  await nextTick();
  const chipEl = document.querySelector(".chip-enter");
  if (chipEl) {
    puff(chipEl.getBoundingClientRect(), entry.icon, section);
  }
  if (templateId) {
    setTimeout(() => {
      haptics.trigger(section === "good" ? "success" : "medium", { intensity: 0.8 });
      removeTemplate(templateId);
    }, 125);
  }
}

// --- Dark mode ---
const THEME_KEY = "howlifeis:theme";
const darkMode = ref(localStorage.getItem(THEME_KEY) === "dark");

function applyTheme() {
  document.documentElement.classList.toggle("dark", darkMode.value);
}
applyTheme();

function toggleDark() {
  darkMode.value = !darkMode.value;
  localStorage.setItem(THEME_KEY, darkMode.value ? "dark" : "light");
  applyTheme();
}

// --- Onboarding (one-time) ---
const ONBOARDED_KEY = "howlifeis:onboarded";
const onboarded = ref(localStorage.getItem(ONBOARDED_KEY) === "1");
const showOnboarding = computed(() => !onboarded.value);

// --- Seed demo data ---
const SEED_CHIPS: { icon: string; label: string; bias: "good" | "bad" | "any" }[] = [
  { icon: "💪", label: "Gym session", bias: "good" },
  { icon: "🧘", label: "Meditated", bias: "good" },
  { icon: "📚", label: "Read a chapter", bias: "good" },
  { icon: "☕", label: "Morning coffee", bias: "good" },
  { icon: "🎵", label: "Played guitar", bias: "good" },
  { icon: "🏃", label: "Went for a run", bias: "good" },
  { icon: "🍳", label: "Cooked a meal", bias: "good" },
  { icon: "🤗", label: "Called a friend", bias: "good" },
  { icon: "🌟", label: "Got a compliment", bias: "good" },
  { icon: "✨", label: "Finished a task", bias: "good" },
  { icon: "😴", label: "Slept badly", bias: "bad" },
  { icon: "😤", label: "Stuck in traffic", bias: "bad" },
  { icon: "😰", label: "Anxious morning", bias: "bad" },
  { icon: "🤒", label: "Headache", bias: "bad" },
  { icon: "💔", label: "Argument", bias: "bad" },
  { icon: "😞", label: "Skipped workout", bias: "bad" },
  { icon: "🍔", label: "Junk food binge", bias: "bad" },
  { icon: "⏰", label: "Overslept", bias: "bad" },
  { icon: "😢", label: "Felt lonely", bias: "bad" },
  { icon: "😡", label: "Work frustration", bias: "bad" },
];

function pick<T>(arr: T[]): T { return arr[Math.floor(Math.random() * arr.length)]; }
function rand(min: number, max: number) { return Math.floor(Math.random() * (max - min + 1)) + min; }

function doSeed() {
  const t = todayIso();
  const goodChips = SEED_CHIPS.filter((c) => c.bias === "good");
  const badChips = SEED_CHIPS.filter((c) => c.bias === "bad");

  for (let d = -20; d <= 0; d++) {
    const dayId = addDays(t, d);
    if (Math.random() < 0.15) continue;
    const numGood = rand(0, 3);
    const numBad = rand(0, 2);
    const used = new Set<string>();
    for (let i = 0; i < numGood; i++) {
      let chip = pick(goodChips);
      let tries = 0;
      while (used.has(chip.label) && tries++ < 10) chip = pick(goodChips);
      used.add(chip.label);
      dataStore.addEntry(dayId, "good", { icon: chip.icon, label: chip.label });
    }
    for (let i = 0; i < numBad; i++) {
      let chip = pick(badChips);
      let tries = 0;
      while (used.has(chip.label) && tries++ < 10) chip = pick(badChips);
      used.add(chip.label);
      dataStore.addEntry(dayId, "bad", { icon: chip.icon, label: chip.label });
    }
  }

  const templatePool = [
    { icon: "🎨", label: "Creative time" },
    { icon: "🚀", label: "Shipped feature" },
    { icon: "🧹", label: "Cleaned house" },
  ];
  for (const t of templatePool) {
    dataStore.addTemplate(t.icon, t.label);
  }

  if (!onboarded.value) {
    onboarded.value = true;
    localStorage.setItem(ONBOARDED_KEY, "1");
  }
  showToast("Demo data seeded");
}

// --- Export/Import ---
function doExport() {
  const blob = new Blob([dataStore.exportAll()], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `how-life-is-${todayIso()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

const fileInput = ref<HTMLInputElement>();

function doImport() {
  fileInput.value?.click();
}

const toastMessage = ref<string | null>(null);
let toastTimer: ReturnType<typeof setTimeout> | undefined;

function showToast(msg: string) {
  if (toastTimer) clearTimeout(toastTimer);
  toastMessage.value = msg;
  toastTimer = setTimeout(() => { toastMessage.value = null; }, 3000);
}

function onFileSelected(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const error = dataStore.importAll(reader.result as string);
    if (error) {
      showToast(error);
    } else {
      showToast("Data imported successfully");
    }
  };
  reader.readAsText(file);
  if (fileInput.value) fileInput.value.value = "";
}

watch(dataStore.persistError, (err) => {
  if (err) showToast(err);
});

// --- Layout ---
const wrapper = ref<HTMLElement>();
const content = ref<HTMLElement>();
const colWidth = ref(0);
const containerHeight = ref(0);
const padding = ref(24);
const gap = ref(8);
const visibleCols = ref(7);

const {
  totalWidth,
  dateToX,
  onScroll,
  scrollToToday,
  getTodayScrollTarget,
  goToToday,
  isTodayVisible,
} = useInfiniteScroll({
  wrapper,
  colWidth,
  gap,
  padding,
  visibleCols,
  setCenterDate,
});

let lenis: Lenis;
let resizeObserver: ResizeObserver;

const isDragging = ref(false);
let dragStartX = 0;
let dragScrollLeft = 0;
let lastPointerX = 0;
let lastPointerTime = 0;
let velocityX = 0;

const VELOCITY_SMOOTHING = 0.8;
const INERTIA_MULTIPLIER = 300;
const MIN_VELOCITY = 0.1;

function onPointerDown(e: PointerEvent) {
  const el = wrapper.value!;
  isDragging.value = true;
  dragStartX = e.clientX;
  dragScrollLeft = el.scrollLeft;
  lastPointerX = e.clientX;
  lastPointerTime = e.timeStamp;
  velocityX = 0;
  lenis?.stop();
  el.setPointerCapture(e.pointerId);
}

function onPointerMove(e: PointerEvent) {
  if (!isDragging.value) return;
  const el = wrapper.value!;
  const dx = e.clientX - dragStartX;
  el.scrollLeft = dragScrollLeft - dx;

  const dt = e.timeStamp - lastPointerTime;
  if (dt > 0) {
    const instantVelocity = (lastPointerX - e.clientX) / dt;
    velocityX =
      velocityX * VELOCITY_SMOOTHING +
      instantVelocity * (1 - VELOCITY_SMOOTHING);
  }
  lastPointerX = e.clientX;
  lastPointerTime = e.timeStamp;
}

function onPointerUp(e: PointerEvent) {
  if (!isDragging.value) return;
  isDragging.value = false;
  wrapper.value!.releasePointerCapture(e.pointerId);
  lenis?.start();

  const idleTime = e.timeStamp - lastPointerTime;
  if (idleTime > 50) {
    const decay = Math.exp(-idleTime / 30);
    velocityX *= decay;
  }

  if (Math.abs(velocityX) > MIN_VELOCITY) {
    const target = wrapper.value!.scrollLeft + velocityX * INERTIA_MULTIPLIER;
    lenis?.scrollTo(target, { duration: 0.8 });
  }
}

const MIN_COL_WIDTH = 140;

function recalcLayout() {
  const el = wrapper.value!;
  const style = getComputedStyle(el);
  const px = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
  const available = el.clientWidth - px;

  const cols = Math.max(
    2,
    Math.min(7, Math.floor((available + 8) / (MIN_COL_WIDTH + 8))),
  );
  visibleCols.value = cols;
  const g = 8 * (cols - 1);
  const w = (available - g) / cols;

  colWidth.value = w;
  const pt = parseFloat(style.paddingTop);
  const pb = parseFloat(style.paddingBottom);
  containerHeight.value = el.clientHeight - pt - pb;
  padding.value = parseFloat(style.paddingLeft);
  gap.value = 8;

  el.style.setProperty("--col-w", `${w}px`);
}

const graphOnly = ref(false);
const today = todayIso();

onMounted(async () => {
  const el = wrapper.value!;
  recalcLayout();

  await nextTick();

  el.scrollLeft = getTodayScrollTarget();
  setCenterDate(todayIso());

  lenis = new Lenis({
    wrapper: el,
    content: content.value!,
    orientation: "horizontal",
    gestureOrientation: "both",
    autoRaf: true,
  });

  lenis.on("scroll", onScroll);
  scrollToToday(lenis);

  resizeObserver = new ResizeObserver(() => {
    recalcLayout();
    lenis.resize();
  });
  resizeObserver.observe(el);
});

watch(yRange, recalcLayout);

onUnmounted(() => {
  lenis?.destroy();
  resizeObserver?.disconnect();
  if (toastTimer) clearTimeout(toastTimer);
});
</script>

<template>
  <DragDropProvider
    :sensors="sensors"
    @drag-start="onDragStart"
    @drag-end="onDragEnd"
  >
    <div
      class="h-screen w-screen flex flex-col items-center gap-2 p-3 sm:gap-2 sm:p-3 overflow-hidden"
      style="background: var(--bg-page)"
    >
      <!-- Mood summary -->
      <div
        class="w-full shrink-0 rounded-xl shadow-sm px-4 py-2 sm:py-2.5 flex items-center gap-3"
        style="background: var(--bg-card); border: 1px solid var(--border)"
      >
        <template v-if="moodSummary">
          <div class="text-2xl leading-none">{{ moodSummary.moodEmoji }}</div>
          <div class="flex-1 min-w-0">
            <div
              class="text-sm font-semibold leading-tight"
              :style="{ color: moodSummary.moodColor }"
            >
              {{ moodSummary.moodLabel }}
            </div>
            <div class="text-[10px]" style="color: var(--text-muted)">
              {{ moodSummary.days }} day{{ moodSummary.days === 1 ? '' : 's' }} tracked
            </div>
          </div>
          <div class="flex items-center gap-1.5">
            <svg
              v-if="moodSummary.trend === 'up'"
              width="22" height="22" viewBox="0 0 24 24" fill="none"
            >
              <rect x="2" y="2" width="20" height="20" rx="6" :fill="'var(--good-bg)'" />
              <path d="M8 16L16 8" :stroke="'var(--good-light)'" stroke-width="2" stroke-linecap="round" />
              <path d="M10 8H16V14" :stroke="'var(--good-text)'" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            <svg
              v-else-if="moodSummary.trend === 'down'"
              width="22" height="22" viewBox="0 0 24 24" fill="none"
            >
              <rect x="2" y="2" width="20" height="20" rx="6" :fill="'var(--bad-bg)'" />
              <path d="M8 8L16 16" :stroke="'var(--bad-light)'" stroke-width="2" stroke-linecap="round" />
              <path d="M10 16H16V10" :stroke="'var(--bad-text)'" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            <svg v-else width="22" height="22" viewBox="0 0 24 24" fill="none">
              <rect x="2" y="2" width="20" height="20" rx="6" :fill="'var(--bg-muted)'" />
              <path d="M7 12H17" :stroke="'var(--text-faint)'" stroke-width="2" stroke-linecap="round" />
              <path d="M14 9L17 12L14 15" :stroke="'var(--text-muted)'" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            <span class="text-xs font-medium" style="color: var(--text-primary)">
              {{ moodSummary.trend === "up" ? "Improving" : moodSummary.trend === "down" ? "Declining" : "Steady" }}
            </span>
          </div>
        </template>
        <template v-else>
          <div class="text-2xl leading-none">🌱</div>
          <div class="flex-1 min-w-0">
            <div class="text-sm font-semibold leading-tight" style="color: var(--text-muted)">How life is</div>
            <div class="text-[10px]" style="color: var(--text-faint)">Add chips to start tracking</div>
          </div>
        </template>
      </div>

      <!-- Graph container -->
      <div
        class="relative w-full shrink-0 flex flex-col"
        style="height: 65vh"
      >
        <div
          ref="wrapper"
          class="rounded-xl w-full flex-1 min-h-0 overflow-x-auto no-scrollbar relative select-none shadow-sm chart-grid-bg p-3 sm:p-4"
          style="background: var(--bg-card); border: 1px solid var(--border)"
          :class="{ 'cursor-grabbing': isDragging, 'cursor-grab': !isDragging }"
          @pointerdown="onPointerDown"
          @pointermove="onPointerMove"
          @pointerup="onPointerUp"
        >
          <div
            ref="content"
            class="relative"
            :style="{ width: totalWidth + 'px', height: '100%' }"
          >
            <!-- Zero line -->
            <div
              class="absolute left-0 right-0 border-t border-dashed z-10 pointer-events-none"
              style="border-color: var(--chart-zero); top: 50%"
            />

            <!-- Score line (behind chips) -->
            <ScoreLine
              v-if="colWidth > 0"
              :scores="scores"
              :predicted-scores="predictedScores"
              :col-width="colWidth"
              :container-height="containerHeight"
              :y-range="yRange"
              :offset-x="dateToX(visibleDays[0]?.id ?? today)"
              :gap="gap"
              :chip-height="34"
              :chip-gap="4"
              :chip-padding="6"
            />

            <!-- Visible day columns (absolutely positioned) -->
            <DayColumn
              v-for="(day, i) in visibleDays"
              :key="day.id"
              :day="day"
              :score="scores[i]"
              :y-range="yRange"
              :landed-key="landedKey?.dayId === day.id ? landedKey.key : null"
              :style="{
                position: 'absolute',
                left: dateToX(day.id) + 'px',
                width: colWidth + 'px',
                top: '0',
                bottom: '0',
                zIndex: 20,
              }"
              :is-today="day.id === today"
              :graph-only="graphOnly"
              :full="isDayFull(day.id) && dragSourceDayId !== day.id"
              :show-full="
                !!draggedChip && isDayFull(day.id) && dragSourceDayId !== day.id
              "
              @edit-entry="
                (section: 'good' | 'bad', idx: number) => handleEditEntry(day.id, section, idx)
              "
              @remove-entry="
                (section: 'good' | 'bad', idx: number) => handleRemove(day.id, section, idx)
              "
            />

            <!-- Empty state overlay -->
            <Transition name="fade">
              <div
                v-if="showOnboarding && colWidth > 0"
                class="absolute inset-0 flex items-center justify-center z-30 pointer-events-none"
              >
                <div
                  class="text-center px-8 py-6 rounded-2xl pointer-events-auto max-w-sm"
                  style="
                    background: var(--overlay-bg);
                    border: 1px solid var(--border);
                  "
                >
                  <div class="text-2xl mb-2">🌱</div>
                  <div class="text-sm font-medium mb-1" style="color: var(--text-primary)">
                    Track how life is going
                  </div>
                  <div class="text-xs leading-relaxed" style="color: var(--text-muted)">
                    Create chip templates below, then drag them into any day.
                    <br />
                    Top half = good things, bottom half = bad things.
                  </div>
                  <div
                    class="mt-3 text-[10px] font-medium"
                    style="color: var(--accent)"
                  >
                    ↓ Start by adding a chip below
                  </div>
                </div>
              </div>
            </Transition>
          </div>
        </div>

      </div>

      <!-- Toolbar -->
      <div class="w-full shrink-0 flex items-center gap-2">
        <button
          class="flex items-center gap-1.5 h-8 pl-2 pr-3 rounded-lg shadow-sm transition-all active:scale-95 text-[11px] font-medium hover:shadow-md"
          style="background: var(--bg-muted); color: var(--text-secondary); border: 1px solid var(--border)"
          @click="doExport"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <rect x="4" y="3" width="16" height="18" rx="3" fill="var(--text-faintest)" />
            <path d="M12 8v6m0 0l-2.5-2.5M12 14l2.5-2.5" stroke="var(--text-secondary)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
            <path d="M8 18h8" stroke="var(--text-secondary)" stroke-width="1.8" stroke-linecap="round" />
          </svg>
          Export
        </button>
        <button
          class="flex items-center gap-1.5 h-8 pl-2 pr-3 rounded-lg shadow-sm transition-all active:scale-95 text-[11px] font-medium hover:shadow-md"
          style="background: var(--bg-muted); color: var(--text-secondary); border: 1px solid var(--border)"
          @click="doImport"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <rect x="4" y="3" width="16" height="18" rx="3" fill="var(--text-faintest)" />
            <path d="M12 14V8m0 0l-2.5 2.5M12 8l2.5 2.5" stroke="var(--text-secondary)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
            <path d="M8 18h8" stroke="var(--text-secondary)" stroke-width="1.8" stroke-linecap="round" />
          </svg>
          Import
        </button>
        <button
          class="flex items-center gap-1.5 h-8 pl-2 pr-3 rounded-lg shadow-sm transition-all active:scale-95 text-[11px] font-medium hover:shadow-md"
          :style="graphOnly
            ? { background: 'var(--accent)', color: 'var(--bg-card)', border: '1px solid var(--accent)' }
            : { background: 'var(--bg-muted)', color: 'var(--text-secondary)', border: '1px solid var(--border)' }"
          @click="graphOnly = !graphOnly"
        >
          <svg v-if="!graphOnly" width="16" height="16" viewBox="0 0 24 24" fill="none">
            <rect x="3" y="3" width="18" height="18" rx="3" fill="var(--text-faintest)" />
            <path d="M7 16l3.5-5 3 3L18 8" stroke="var(--text-secondary)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none">
            <rect x="3" y="3" width="18" height="18" rx="3" fill="rgba(255,255,255,0.25)" />
            <path d="M7 16l3.5-5 3 3L18 8" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          {{ graphOnly ? "Show chips" : "Graph only" }}
        </button>
        <button
          class="flex items-center gap-1.5 h-8 pl-2 pr-3 rounded-lg shadow-sm transition-all active:scale-95 text-[11px] font-medium hover:shadow-md"
          style="background: var(--bg-muted); color: var(--text-secondary); border: 1px solid var(--border)"
          @click="doSeed"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2z" fill="var(--text-faintest)" />
            <path d="M12 6v4l3 3" stroke="var(--text-secondary)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
            <circle cx="12" cy="12" r="1.5" fill="var(--text-secondary)" />
          </svg>
          Seed
        </button>
        <button
          class="flex items-center justify-center w-8 h-8 rounded-lg shadow-sm transition-all active:scale-95 hover:shadow-md"
          style="background: var(--bg-muted); border: 1px solid var(--border)"
          @click="toggleDark"
        >
          <svg v-if="!darkMode" width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path d="M21 12.79A9 9 0 1111.21 3a7 7 0 009.79 9.79z" fill="var(--text-faintest)" stroke="var(--text-secondary)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="5" fill="var(--text-faintest)" stroke="var(--text-secondary)" stroke-width="1.5" />
            <path d="M12 1v2m0 18v2m11-11h-2M3 12H1m16.36-7.36l-1.41 1.41M7.05 16.95l-1.41 1.41m12.72 0l-1.41-1.41M7.05 7.05L5.64 5.64" stroke="var(--text-secondary)" stroke-width="1.5" stroke-linecap="round" />
          </svg>
        </button>
        <Transition name="fade" mode="out-in">
          <TrashZone v-if="draggedChip" key="trash" class="ml-auto" />
          <button
            v-else-if="!isTodayVisible"
            key="today"
            class="flex items-center gap-1.5 h-8 pl-2 pr-3 rounded-lg shadow-sm active:scale-95 transition-all text-white text-[11px] font-medium hover:shadow-md ml-auto"
            style="background: var(--accent); border: 1px solid var(--accent-border)"
            @click="goToToday"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <rect x="3" y="4" width="18" height="17" rx="3" fill="rgba(255,255,255,0.2)" />
              <path d="M3 9h18" stroke="rgba(255,255,255,0.4)" stroke-width="1.5" />
              <circle cx="12" cy="15" r="2.5" fill="#ffffff" />
              <path d="M8 2v4m8-4v4" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" />
            </svg>
            Go to Today
          </button>
        </Transition>
      </div>

      <!-- Chip creator panel -->
      <div class="w-full flex-1 min-h-0">
        <ChipCreator
          :chip-width="colWidth > 0 ? colWidth - 8 : 0"
          :editing-chip="editingChip"
          @save-chip="handleSaveChip"
          @cancel-chip="handleCancelChip"
        />
      </div>

      <!-- Info toast -->
      <Transition name="fade">
        <div
          v-if="toastMessage"
          class="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full shadow-lg text-sm"
          style="background: var(--toast-bg); color: var(--toast-text)"
        >
          {{ toastMessage }}
        </div>
      </Transition>

      <!-- Hidden file input for import -->
      <input
        ref="fileInput"
        type="file"
        accept=".json"
        class="hidden"
        @change="onFileSelected"
      />
    </div>

    <DragOverlay :drop-animation="null">
      <div
        v-if="draggedChip"
        class="chip-shake rounded-full px-1.5 flex items-center gap-1 text-xs shadow-lg pointer-events-none"
        style="height: 34px"
        :class="[
          draggedChip.variant === 'good' ? 'ring-1' : '',
          draggedChip.variant === 'bad' ? 'ring-1' : '',
          !draggedChip.variant ? 'ring-1' : '',
        ]"
        :style="{
          ...(draggedChip.variant === 'good'
            ? {
                background: 'var(--good-bg)',
                color: 'var(--good-text)',
                '--tw-ring-color': 'var(--good-ring)',
              }
            : {}),
          ...(draggedChip.variant === 'bad'
            ? {
                background: 'var(--bad-bg)',
                color: 'var(--bad-text)',
                '--tw-ring-color': 'var(--bad-ring)',
              }
            : {}),
          ...(!draggedChip.variant
            ? {
                background: 'var(--accent-bg)',
                color: 'var(--accent-text)',
                '--tw-ring-color': 'var(--accent-ring)',
              }
            : {}),
          ...(colWidth > 0 ? { width: colWidth - 8 + 'px' } : {}),
        }"
      >
        <span class="text-sm leading-none">{{ draggedChip.icon }}</span>
        <span class="truncate max-w-24">{{ draggedChip.label }}</span>
      </div>
    </DragOverlay>
  </DragDropProvider>
</template>

<style scoped>
</style>
