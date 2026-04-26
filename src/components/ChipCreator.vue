<script lang="ts" setup>
import { ref, computed, nextTick, onMounted, onUnmounted, watch } from "vue";
import { useDroppable } from "@dnd-kit/vue";
import type { ChipTemplate } from "../types";
import { useHaptics } from "../composables/useHaptics";
import { useChipTemplates } from "../composables/useChipTemplates";
import TemplateChip from "./TemplateChip.vue";
import EmojiPicker from "./EmojiPicker.vue";

const DEFAULT_EMOJI = "😊";
const SHORT_QUERY = "(max-height: 700px)";

export interface EditingChip {
  dayId: string;
  section: "good" | "bad";
  index: number;
  icon: string;
  label: string;
}

const props = defineProps<{
  chipWidth: number;
  editingChip?: EditingChip | null;
}>();

const emit = defineEmits<{
  saveChip: [dayId: string, section: "good" | "bad", index: number, icon: string, label: string];
  cancelChip: [];
}>();

const haptics = useHaptics();
const { templates, add, update, remove } = useChipTemplates();

const isShort = ref(false);
let mql: MediaQueryList | undefined;

const dropZoneEl = ref<HTMLElement | null>(null);
const { isDropTarget } = useDroppable({
  id: "chip-library",
  element: dropZoneEl,
  data: { type: "chip-library" },
});

const editingId = ref<string | null>(null);
const editIcon = ref<string | null>(null);
const editLabel = ref("");
const emojiOpen = ref(false);
const emojiPickerRef = ref<HTMLElement>();
const labelInput = ref<HTMLInputElement>();

const isEditingDayChip = computed(() => !!props.editingChip);
const isEditing = computed(() => editingId.value !== null || isEditingDayChip.value);

const isReady = computed(() => {
  return !!editIcon.value && !!editLabel.value.trim();
});

watch(() => props.editingChip, (chip) => {
  if (chip) {
    editingId.value = null;
    editIcon.value = chip.icon;
    editLabel.value = chip.label;
    emojiOpen.value = false;
    nextTick(() => labelInput.value?.focus());
  }
});

function startNew() {
  if (isEditingDayChip.value) emit("cancelChip");
  editingId.value = "__new__";
  editIcon.value = DEFAULT_EMOJI;
  editLabel.value = "";
  emojiOpen.value = false;
  nextTick(() => labelInput.value?.focus());
}

function startEdit(template: ChipTemplate) {
  if (isEditingDayChip.value) emit("cancelChip");
  editingId.value = template.id;
  editIcon.value = template.icon;
  editLabel.value = template.label;
  emojiOpen.value = false;
  nextTick(() => labelInput.value?.focus());
}

function cancel() {
  if (isEditingDayChip.value) {
    emit("cancelChip");
  }
  editingId.value = null;
  emojiOpen.value = false;
}

function save() {
  if (!isReady.value) return;
  haptics.trigger("success");

  if (isEditingDayChip.value) {
    const chip = props.editingChip!;
    emit("saveChip", chip.dayId, chip.section, chip.index, editIcon.value!, editLabel.value.trim());
    return;
  }

  if (editingId.value === "__new__") {
    add(editIcon.value!, editLabel.value.trim());
  } else {
    update(editingId.value!, editIcon.value!, editLabel.value.trim());
  }
  editingId.value = null;
  emojiOpen.value = false;
}

function selectEmoji(emoji: string) {
  haptics.trigger("selection");
  editIcon.value = editIcon.value === emoji ? null : emoji;
}

function onClickOutside(e: PointerEvent) {
  if (emojiPickerRef.value && !emojiPickerRef.value.contains(e.target as Node)) {
    emojiOpen.value = false;
  }
}

function onMqlChange(e: MediaQueryListEvent | MediaQueryList) {
  isShort.value = e.matches;
}

const saveButtonLabel = computed(() => {
  if (isEditingDayChip.value) return "Save";
  return editingId.value === "__new__" ? "Add" : "Save";
});

onMounted(() => {
  document.addEventListener("pointerdown", onClickOutside);
  mql = window.matchMedia(SHORT_QUERY);
  isShort.value = mql.matches;
  mql.addEventListener("change", onMqlChange as EventListener);
});
onUnmounted(() => {
  document.removeEventListener("pointerdown", onClickOutside);
  mql?.removeEventListener("change", onMqlChange as EventListener);
});
</script>

<template>
  <div ref="dropZoneEl" class="w-full h-full">
  <!-- Full card layout (tall screens) -->
  <div
    v-if="!isShort"
    class="w-full h-full rounded-xl shadow-sm p-3 sm:p-4 flex flex-col transition-all"
    :class="isDropTarget ? 'ring-2' : ''"
    :style="{
      background: isDropTarget ? 'var(--accent-bg)' : 'var(--bg-card)',
      border: '1px solid var(--border)',
      '--tw-ring-color': 'var(--accent)',
      transitionDuration: '125ms',
    }"
  >
    <div class="shrink-0 flex items-baseline gap-2 mb-2">
      <span class="text-xs font-medium uppercase tracking-wide" style="color: var(--text-muted)">
        <template v-if="isEditingDayChip">Edit chip</template>
        <template v-else>
          My chips
          <span v-if="templates.length" class="ml-1" style="color: var(--text-faint)">({{ templates.length }})</span>
        </template>
      </span>
      <span v-if="!isEditingDayChip && templates.length" class="text-[10px]" style="color: var(--text-faint)">drag to a day</span>
    </div>

    <!-- Chip list (scroll-y) -->
    <div v-if="!isEditingDayChip" class="flex-1 min-h-0 overflow-y-auto no-scrollbar py-1 px-2">
      <TransitionGroup name="chip-item" tag="div" class="flex flex-wrap gap-2.5">
        <TemplateChip
          v-for="t in templates"
          :key="t.id"
          :id="t.id"
          :icon="t.icon"
          :label="t.label"
          :active="editingId === t.id"
          :chip-width="chipWidth"
          @edit="startEdit(t)"
          @remove="remove(t.id)"
        />
      </TransitionGroup>
    </div>

    <!-- Footer: Add button or Editor -->
    <div class="shrink-0 pt-2">
      <Transition name="editor" mode="out-in">
        <button
          v-if="!isEditing"
          key="add"
          class="flex items-center justify-center gap-1 rounded-full px-1.5 text-xs border-2 border-dashed transition-all active:scale-95"
          style="color: var(--text-muted); border-color: var(--border); height: 34px"
          :style="chipWidth > 0 ? { width: chipWidth + 'px' } : {}"
          @click="startNew"
        ><span class="text-sm leading-none">+</span> Add chip</button>
        <div v-else key="editor" class="pt-1 border-t flex items-center gap-2 max-sm:flex-wrap" style="border-color: var(--border-light)">
          <div class="flex items-center gap-2 flex-1 min-w-0">
            <div ref="emojiPickerRef" class="relative">
              <button
                class="w-9 h-9 flex items-center justify-center rounded-lg text-lg transition-all duration-150 shrink-0 ring-1"
                :style="editIcon
                  ? { background: 'var(--accent-bg)', '--tw-ring-color': 'var(--accent-ring)' }
                  : { background: 'var(--bg-muted)', '--tw-ring-color': 'var(--border)' }"
                @click.stop="emojiOpen = !emojiOpen"
              >
                <span v-if="editIcon">{{ editIcon }}</span>
                <span v-else class="text-sm" style="color: var(--text-faint)">☺</span>
              </button>
              <Transition name="pop">
                <EmojiPicker
                  v-if="emojiOpen"
                  :selected="editIcon ?? ''"
                  @select="(emoji: string) => { selectEmoji(emoji); emojiOpen = false }"
                />
              </Transition>
            </div>
            <input
              ref="labelInput"
              v-model="editLabel"
              type="text"
              placeholder="What happened?"
              class="flex-1 min-w-0 px-3 py-2 rounded-lg text-sm outline-none transition-all"
              style="background: var(--bg-muted); border: 1px solid var(--border); color: var(--text-primary)"
              @keydown.enter="save"
              @keydown.escape="cancel"
            />
          </div>
          <div class="flex items-center gap-1 shrink-0 max-sm:ml-auto">
            <button
              class="px-2.5 py-1 rounded-lg text-xs font-medium transition-all active:scale-95 shrink-0"
              style="color: var(--text-muted)"
              @click="cancel"
            >
              Cancel
            </button>
            <button
              class="px-2.5 py-1 rounded-lg text-xs font-medium transition-all active:scale-95 shrink-0"
              :class="isReady ? '' : 'cursor-not-allowed'"
              :style="isReady
                ? { background: 'var(--accent)', color: '#ffffff' }
                : { background: 'var(--bg-muted)', color: 'var(--text-faint)' }"
              :disabled="!isReady"
              @click="save"
            >
              {{ saveButtonLabel }}
            </button>
          </div>
        </div>
      </Transition>
    </div>
  </div>

  <!-- Compact strip layout (short screens) -->
  <div v-else class="flex w-full relative flex-col gap-2">
    <!-- Chip list (vertical, compact) -->
    <div
      v-if="!isEditingDayChip"
      class="w-full rounded-xl shadow-sm px-3 py-2 flex flex-col gap-1.5 overflow-y-auto no-scrollbar transition-all"
      :class="isDropTarget ? 'ring-2' : ''"
      :style="{
        border: '1px solid var(--border)',
        maxHeight: '120px',
        '--tw-ring-color': 'var(--accent)',
        background: isDropTarget ? 'var(--accent-bg)' : 'var(--bg-card)',
        transitionDuration: '125ms',
      }"
    >
      <TransitionGroup name="chip-item" tag="div" class="flex flex-wrap gap-2 p-1">
        <TemplateChip
          v-for="t in templates"
          :key="'s-' + t.id"
          :id="t.id"
          :icon="t.icon"
          :label="t.label"
          :active="editingId === t.id"
          @edit="startEdit(t)"
          @remove="remove(t.id)"
        />
        <button
          v-if="!isEditing"
          key="add-btn"
          class="shrink-0 flex items-center gap-0.5 rounded-full px-2.5 text-[10px] font-medium border border-dashed transition-all active:scale-95"
          style="color: var(--text-muted); border-color: var(--border); height: 26px"
          @click="startNew"
        >
          <span class="text-xs leading-none">+</span>
          Add
        </button>
      </TransitionGroup>
    </div>

    <!-- Inline editor (pops above) -->
    <Transition name="pop">
      <div
        v-if="isEditing"
        class="absolute bottom-full left-0 right-0 mb-2 rounded-xl shadow-lg p-3 flex items-center gap-2 z-40"
        :style="{ background: 'var(--bg-card)', border: '1px solid var(--border)' }"
      >
        <div ref="emojiPickerRef" class="relative">
          <button
            class="w-9 h-9 flex items-center justify-center rounded-lg text-lg transition-all duration-150 shrink-0 ring-1"
            :style="editIcon
              ? { background: 'var(--accent-bg)', '--tw-ring-color': 'var(--accent-ring)' }
              : { background: 'var(--bg-muted)', '--tw-ring-color': 'var(--border)' }"
            @click.stop="emojiOpen = !emojiOpen"
          >
            <span v-if="editIcon">{{ editIcon }}</span>
            <span v-else class="text-sm" style="color: var(--text-faint)">☺</span>
          </button>
          <Transition name="pop">
            <EmojiPicker
              v-if="emojiOpen"
              :selected="editIcon ?? ''"
              @select="(emoji: string) => { selectEmoji(emoji); emojiOpen = false }"
            />
          </Transition>
        </div>
        <input
          ref="labelInput"
          v-model="editLabel"
          type="text"
          placeholder="What happened?"
          class="flex-1 min-w-0 px-3 py-2 rounded-lg text-sm outline-none"
          style="background: var(--bg-muted); border: 1px solid var(--border); color: var(--text-primary)"
          @keydown.enter="save"
          @keydown.escape="cancel"
        />
        <button
          class="px-2 py-1 rounded-lg text-xs font-medium shrink-0"
          style="color: var(--text-muted)"
          @click="cancel"
        >
          Cancel
        </button>
        <button
          class="px-2 py-1 rounded-lg text-xs font-medium shrink-0"
          :class="isReady ? '' : 'cursor-not-allowed'"
          :style="isReady
            ? { background: 'var(--accent)', color: '#ffffff' }
            : { background: 'var(--bg-muted)', color: 'var(--text-faint)' }"
          :disabled="!isReady"
          @click="save"
        >
          {{ saveButtonLabel }}
        </button>
      </div>
    </Transition>
  </div>
  </div>
</template>

<style scoped>
.chip-item-enter-active { transition: all 125ms cubic-bezier(0.16, 1, 0.3, 1); }
.chip-item-leave-active { transition: all 125ms ease-in; position: absolute; }
.chip-item-enter-from { opacity: 0; transform: scale(0.6); }
.chip-item-leave-to { opacity: 0; transform: scale(0.4); }
.chip-item-move { transition: transform 125ms ease; }

.pop-enter-active { transition: all 0.15s cubic-bezier(0.16, 1, 0.3, 1); }
.pop-leave-active { transition: all 0.1s ease-in; }
.pop-enter-from, .pop-leave-to { opacity: 0; transform: scale(0.9) translateY(4px); }

.editor-enter-active { transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1); }
.editor-leave-active { transition: all 0.15s ease-in; }
.editor-enter-from, .editor-leave-to { opacity: 0; transform: translateY(-4px); }
</style>
