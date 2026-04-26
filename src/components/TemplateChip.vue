<script lang="ts" setup>
import { ref, computed } from "vue";
import { useDraggable } from "@dnd-kit/vue";
import type { ChipDragData } from "../types";

const props = defineProps<{
  id: string;
  icon: string;
  label: string;
  active?: boolean;
  chipWidth?: number;
}>();

defineEmits<{ remove: []; edit: [] }>();

const el = ref<HTMLElement | null>(null);

const { isDragSource } = useDraggable({
  id: computed(() => `template-${props.id}`),
  element: el,
  data: computed((): ChipDragData => ({
    type: "create",
    icon: props.icon,
    label: props.label,
    templateId: props.id,
  })),
});
</script>

<template>
  <div
    ref="el"
    class="group flex items-center gap-1 rounded-full px-1.5 text-xs min-w-0 transition-all cursor-grab active:cursor-grabbing hover:-translate-y-0.5 hover:shadow-md"
    style="transition-duration: 125ms"
    :class="[
      isDragSource ? 'opacity-30 scale-95' : '',
      active ? 'ring-2 shadow-md' : 'ring-1 shadow-sm',
    ]"
    :style="{
      background: active
        ? 'var(--tpl-bg-active)'
        : 'var(--tpl-bg)',
      color: 'var(--tpl-text)',
      '--tw-ring-color': active ? 'var(--accent)' : 'var(--accent-ring)',
      ...(chipWidth ? { width: chipWidth + 'px' } : {}),
      height: '34px',
    }"
    @pointerdown.stop
    @click.stop="$emit('edit')"
  >
    <span class="text-sm shrink-0 leading-none">{{ icon }}</span>
    <span class="truncate flex-1">{{ label }}</span>
    <button
      class="shrink-0 w-5 h-5 flex items-center justify-center rounded-full text-[11px] leading-none transition-all opacity-50 hover:opacity-100 hover:scale-110 active:scale-95"
      style="color: var(--tpl-text); background: var(--tpl-delete-bg)"
      @click.stop="$emit('remove')"
      @pointerdown.stop
    >&times;</button>
  </div>
</template>
