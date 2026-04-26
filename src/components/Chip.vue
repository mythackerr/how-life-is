<script lang="ts" setup>
import { ref, computed } from "vue";
import { useDraggable } from "@dnd-kit/vue";
import type { ChipDragData } from "../types";

const props = defineProps<{
  icon: string;
  label: string;
  variant: "good" | "bad";
  dayId: string;
  index: number;
  isFuture?: boolean;
  justLanded?: boolean;
}>();

defineEmits<{
  edit: [];
  remove: [];
}>();

const chipEl = ref<HTMLElement | null>(null);

const { isDragSource } = useDraggable({
  id: computed(() => `chip-${props.dayId}-${props.variant}-${props.index}`),
  element: chipEl,
  data: computed((): ChipDragData => ({
    type: "move",
    icon: props.icon,
    label: props.label,
    variant: props.variant,
    source: { dayId: props.dayId, section: props.variant, index: props.index },
  })),
});
</script>

<template>
  <div
    ref="chipEl"
    :data-chip-id="`chip-${dayId}-${variant}-${index}`"
    class="rounded-full px-3 flex items-center gap-1.5 text-xs shrink-0 group transition-all cursor-grab active:cursor-grabbing"
    :class="[
      isFuture ? 'opacity-50 border border-dashed ring-0' : 'ring-1',
      isDragSource ? 'opacity-30 scale-95' : '',
      justLanded ? 'chip-enter' : '',
    ]"
    :style="{
      background: variant === 'good' ? 'var(--good-bg)' : 'var(--bad-bg)',
      color: variant === 'good' ? 'var(--good-text)' : 'var(--bad-text)',
      '--tw-ring-color': variant === 'good' ? 'var(--good-ring)' : 'var(--bad-ring)',
      borderColor: isFuture ? (variant === 'good' ? 'var(--good-ring)' : 'var(--bad-ring)') : undefined,
      height: '34px',
    }"
    @click.stop="$emit('edit')"
    @pointerdown.stop
  >
    <span class="text-sm leading-none shrink-0">{{ icon }}</span>
    <span class="truncate">{{ label }}</span>

    <button
      class="ml-auto shrink-0 w-5 h-5 flex items-center justify-center rounded-full text-[11px] leading-none transition-all opacity-0 group-hover:opacity-60 hover:!opacity-100 hover:scale-110 active:scale-95"
      :style="{
        color: variant === 'good' ? 'var(--good-text)' : 'var(--bad-text)',
        background: variant === 'good' ? 'var(--good-tint)' : 'var(--bad-tint)',
      }"
      @click.stop="$emit('remove')"
      @pointerdown.stop
    >&times;</button>
  </div>
</template>
