<script lang="ts" setup>
import { ref, computed, watch } from "vue";
import { useDroppable } from "@dnd-kit/vue";
import { useHaptics } from "../composables/useHaptics";
import type { DayData, DayScore, DropZoneData } from "../types";
import Chip from "./Chip.vue";

const props = defineProps<{
  day: DayData;
  score: DayScore;
  yRange: number;
  landedKey: string | null;
  isToday?: boolean;
  graphOnly?: boolean;
  full?: boolean;
  showFull?: boolean;
}>();

const emit = defineEmits<{
  editEntry: [section: "good" | "bad", index: number];
  removeEntry: [section: "good" | "bad", index: number];
}>();

const haptics = useHaptics();
const goodZoneEl = ref<HTMLElement | null>(null);
const badZoneEl = ref<HTMLElement | null>(null);

const { isDropTarget: isGoodTarget } = useDroppable({
  id: computed(() => `zone-${props.day.id}-good`),
  element: goodZoneEl,
  disabled: computed(() => !!props.full),
  data: computed(
    (): DropZoneData => ({ dayId: props.day.id, section: "good" }),
  ),
});

const { isDropTarget: isBadTarget } = useDroppable({
  id: computed(() => `zone-${props.day.id}-bad`),
  element: badZoneEl,
  disabled: computed(() => !!props.full),
  data: computed((): DropZoneData => ({ dayId: props.day.id, section: "bad" })),
});

watch(isGoodTarget, (v) => {
  if (v) haptics.trigger("success");
});
watch(isBadTarget, (v) => {
  if (v) haptics.trigger("medium");
});

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const dayNum = computed(() => parseInt(props.day.id.slice(8, 10)));
const isFirstOfMonth = computed(() => dayNum.value === 1);
const monthLabel = computed(() => MONTHS[parseInt(props.day.id.slice(5, 7)) - 1]);
</script>

<template>
  <div
    class="relative h-full min-w-0 transition-all duration-150"
    :class="[
      day.isFuture
        ? 'border border-dashed rounded-lg'
        : 'border rounded-lg',
      isToday ? 'border-2' : '',
    ]"
    :style="{
      borderColor: isToday ? 'var(--accent)' : day.isFuture ? 'var(--text-faintest)' : 'var(--border)',
      background: showFull ? 'var(--bg-muted)' : isToday ? 'var(--accent-tint)' : undefined,
    }"
  >
    <!-- Day label -->
    <div
      class="absolute top-1 left-0 right-0 text-center z-10 pointer-events-none"
      :style="{
        color: showFull ? 'var(--text-faint)' : isToday ? 'var(--accent-text)' : day.isFuture ? 'var(--text-faint)' : 'var(--text-muted)',
      }"
    >
      <div class="text-xs leading-tight font-medium">{{ day.label }}</div>
      <div
        class="text-sm leading-tight"
        :class="isToday ? 'font-bold' : 'font-semibold'"
      >
        {{ dayNum }}
      </div>
      <div
        v-if="isFirstOfMonth"
        class="text-[9px] leading-tight font-semibold"
        style="color: var(--accent)"
      >
        {{ monthLabel }}
      </div>
      <div
        v-if="isToday && !showFull"
        class="mx-auto mt-0.5 w-1.5 h-1.5 rounded-full"
        style="background: var(--accent)"
      />
    </div>

    <!-- Mood full overlay -->
    <Transition name="fade">
      <div
        v-if="showFull"
        class="absolute left-0 right-0 flex justify-center z-30 rounded-lg pointer-events-none"
        style="top: 35%"
      >
        <span class="text-[10px] font-bold uppercase tracking-widest" style="color: var(--text-faint)">
          Mood full
        </span>
      </div>
    </Transition>

    <!-- Good zone (top half, droppable) -->
    <div
      ref="goodZoneEl"
      class="absolute top-0 left-0 right-0 h-1/2 rounded-t-lg transition-all duration-150"
      :class="isGoodTarget ? 'ring-2' : ''"
      :style="{
        ...(showFull ? { opacity: '0.3' } : {}),
        background: isGoodTarget ? 'var(--good-bg-active)' : 'var(--good-bg-rest)',
        ...(isGoodTarget ? { '--tw-ring-color': 'var(--good-ring-zone)' } : {}),
      }"
    >
      <!-- Resting zone label -->
      <div
        v-if="!isGoodTarget && day.good.length === 0 && !graphOnly"
        class="absolute bottom-1.5 left-0 right-0 text-center pointer-events-none"
      >
        <span class="text-[10px] uppercase tracking-widest" style="color: var(--good-zone-label)">good</span>
      </div>

      <div
        v-if="isGoodTarget"
        class="absolute inset-0 flex items-center justify-center pointer-events-none z-10 overflow-hidden zone-glow-good"
      >
        <span
          class="text-xs font-extrabold uppercase tracking-widest scale-110"
          style="color: var(--good-text)"
          >Good</span
        >
        <div class="zone-sparkle zone-sparkle-good" style="top: 12%; left: 18%; animation-delay: 0s" />
        <div class="zone-sparkle zone-sparkle-good" style="top: 28%; right: 14%; animation-delay: 0.3s" />
        <div class="zone-sparkle zone-sparkle-good" style="top: 8%; left: 58%; animation-delay: 0.6s" />
        <div class="zone-sparkle zone-sparkle-good" style="top: 38%; left: 38%; animation-delay: 0.15s" />
        <div class="zone-sparkle zone-sparkle-good" style="top: 22%; right: 40%; animation-delay: 0.45s" />
      </div>

      <div
        v-if="!graphOnly"
        class="absolute bottom-0 left-0 right-0 top-[36px] flex flex-col-reverse items-stretch gap-1 px-1 pb-1.5 overflow-hidden"
      >
        <Chip
          v-for="(entry, i) in day.good"
          :key="'good-' + i"
          :icon="entry.icon"
          :label="entry.label"
          variant="good"
          :day-id="day.id"
          :index="i"
          :is-future="day.isFuture"
          :just-landed="landedKey === `good-${i}`"
          @edit="emit('editEntry', 'good', i)"
          @remove="emit('removeEntry', 'good', i)"
        />
      </div>
    </div>

    <!-- Bad zone (bottom half, droppable) -->
    <div
      ref="badZoneEl"
      class="absolute bottom-0 left-0 right-0 h-1/2 rounded-b-lg transition-all duration-150"
      :class="isBadTarget ? 'ring-2' : ''"
      :style="{
        ...(showFull ? { opacity: '0.3' } : {}),
        background: isBadTarget ? 'var(--bad-bg-active)' : 'var(--bad-bg-rest)',
        ...(isBadTarget ? { '--tw-ring-color': 'var(--bad-ring-zone)' } : {}),
      }"
    >
      <!-- Resting zone label -->
      <div
        v-if="!isBadTarget && day.bad.length === 0 && !graphOnly"
        class="absolute top-1.5 left-0 right-0 text-center pointer-events-none"
      >
        <span class="text-[10px] uppercase tracking-widest" style="color: var(--bad-zone-label)">bad</span>
      </div>

      <div
        v-if="isBadTarget"
        class="absolute inset-0 flex items-center justify-center pointer-events-none z-10 overflow-hidden zone-glow-bad"
      >
        <span
          class="text-xs font-extrabold uppercase tracking-widest scale-110"
          style="color: var(--bad-text)"
          >Bad</span
        >
        <div class="zone-sparkle zone-sparkle-bad" style="bottom: 12%; left: 22%; animation-delay: 0.1s" />
        <div class="zone-sparkle zone-sparkle-bad" style="bottom: 28%; right: 18%; animation-delay: 0.4s" />
        <div class="zone-sparkle zone-sparkle-bad" style="bottom: 8%; left: 52%; animation-delay: 0.7s" />
        <div class="zone-sparkle zone-sparkle-bad" style="bottom: 38%; left: 32%; animation-delay: 0.25s" />
        <div class="zone-sparkle zone-sparkle-bad" style="bottom: 20%; right: 35%; animation-delay: 0.55s" />
      </div>

      <div
        v-if="!graphOnly"
        class="absolute top-0 left-0 right-0 bottom-[22px] flex flex-col items-stretch gap-1 px-1 pt-1.5 overflow-hidden"
      >
        <Chip
          v-for="(entry, i) in day.bad"
          :key="'bad-' + i"
          :icon="entry.icon"
          :label="entry.label"
          variant="bad"
          :day-id="day.id"
          :index="i"
          :is-future="day.isFuture"
          :just-landed="landedKey === `bad-${i}`"
          @edit="emit('editEntry', 'bad', i)"
          @remove="emit('removeEntry', 'bad', i)"
        />
      </div>
    </div>

    <!-- Divider between zones during drag -->
    <div
      v-if="isGoodTarget || isBadTarget"
      class="absolute top-1/2 left-1 right-1 border-t-2 border-dashed pointer-events-none z-10"
      :style="{ borderColor: isGoodTarget ? 'var(--good-ring-zone)' : 'var(--bad-ring-zone)' }"
    />

    <!-- Empty past day indicator -->
    <div
      v-if="!day.isFuture && day.good.length === 0 && day.bad.length === 0 && !graphOnly"
      class="absolute inset-0 flex items-center justify-center pointer-events-none z-10"
    >
      <span class="text-lg" style="color: var(--text-faintest); opacity: 0.5">—</span>
    </div>

    <!-- Net score -->
    <div
      v-if="score.good > 0 || score.bad > 0"
      class="absolute bottom-1 left-0 right-0 flex justify-center z-20"
      :class="[day.isFuture ? 'opacity-40' : '', showFull ? 'opacity-30' : '']"
    >
      <span
        class="inline-block px-1.5 py-0.5 rounded-full text-[10px] font-mono font-semibold leading-none"
        :style="{
          color: score.net > 0 ? 'var(--good-text)' : score.net < 0 ? 'var(--bad-text)' : 'var(--text-muted)',
          background: score.net > 0 ? 'var(--good-tint)' : score.net < 0 ? 'var(--bad-tint)' : 'var(--score-neutral-bg)',
        }"
      >
        {{ score.net > 0 ? "+" : "" }}{{ score.net }}
      </span>
    </div>
  </div>
</template>
