<script lang="ts" setup>
import { ref } from "vue";
import { useDroppable } from "@dnd-kit/vue";

const trashEl = ref<HTMLElement | null>(null);
const { isDropTarget } = useDroppable({
  id: "trash-zone",
  element: trashEl,
  data: { type: "trash" },
});
</script>

<template>
  <div
    ref="trashEl"
    class="flex items-center justify-center rounded-full shadow-sm transition-all duration-150 shrink-0"
    :class="isDropTarget ? 'scale-110 shadow-lg' : ''"
    :style="{
      width: '32px',
      height: '32px',
      background: isDropTarget ? 'var(--bad-text)' : 'var(--text-primary)',
      border: isDropTarget ? '2px solid var(--bad-ring)' : '1px solid var(--text-secondary)',
    }"
  >
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <path d="M3 6h18" :stroke="isDropTarget ? 'var(--bg-card)' : 'var(--bg-page)'" stroke-width="2" stroke-linecap="round" />
      <path d="M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2" :stroke="isDropTarget ? 'var(--bg-card)' : 'var(--bg-page)'" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
      <path d="M19 6l-.867 12.142A2 2 0 0116.138 20H7.862a2 2 0 01-1.995-1.858L5 6" :stroke="isDropTarget ? 'var(--bg-card)' : 'var(--bg-page)'" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
      <path d="M10 11v5m4-5v5" :stroke="isDropTarget ? 'var(--bg-card)' : 'var(--bg-page)'" stroke-width="2" stroke-linecap="round" />
    </svg>
  </div>
</template>
