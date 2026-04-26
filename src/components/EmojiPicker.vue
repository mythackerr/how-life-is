<script lang="ts" setup>
import { ref, computed, onMounted } from "vue";

defineProps<{ selected: string }>();
defineEmits<{ select: [emoji: string] }>();

const EMOJI_KEYWORDS: Record<string, string> = {
  "😊": "happy smile joy pleased", "😄": "laugh grin happy excited",
  "🥰": "love adore hearts affection", "😌": "calm relief peaceful relaxed",
  "😢": "sad cry tear upset", "😞": "disappointed sad down let",
  "😡": "angry mad rage furious", "😰": "anxious worried nervous stress",
  "😤": "frustrated annoyed huffing", "😴": "sleep tired sleepy rest",
  "😭": "crying sobbing sad devastated", "🤩": "amazed wow excited star",
  "💪": "exercise strong workout gym", "🏃": "run jog cardio sport",
  "🧘": "yoga meditate mindful zen", "📚": "read book study learn",
  "💻": "work code computer laptop", "🎮": "game play gaming fun",
  "🎵": "music song listen singing", "🍳": "cook food meal breakfast",
  "🧹": "clean chore tidy house", "🛒": "shop grocery errand buy",
  "✍️": "write journal note diary", "🎨": "art paint create draw",
  "❤️": "love heart care romance", "💔": "heartbreak loss breakup pain",
  "👥": "people group social crowd", "🤝": "handshake deal agree meet",
  "💬": "chat talk conversation text", "📞": "call phone ring contact",
  "🎉": "party celebrate event birthday", "👨‍👩‍👧": "family parents kids home",
  "🤗": "hug warm welcome comfort", "😇": "blessed grateful kind angel",
  "🙏": "pray thanks gratitude hope", "💌": "letter message love mail",
  "🤒": "sick fever ill unwell", "💊": "medicine pill drug treatment",
  "🥗": "salad healthy eat diet", "🍔": "burger junk fast food",
  "☕": "coffee tea caffeine morning", "🍺": "beer drink alcohol bar",
  "💤": "sleep nap rest snooze", "🧠": "brain think mental focus",
  "🦷": "tooth dentist dental pain", "👁️": "eye vision see look",
  "🩺": "doctor checkup health exam", "🏥": "hospital clinic medical emergency",
  "🌟": "star great awesome highlight", "✨": "sparkle magic special new",
  "🏆": "trophy win achieve award", "⚡": "energy bolt power fast",
  "☀️": "sun sunny bright warm", "🌧️": "rain weather gloomy wet",
  "🌈": "rainbow hope color bright", "🔥": "fire hot intense passion",
  "💰": "money cash pay finance", "⏰": "time clock alarm deadline",
  "🎯": "goal target aim focus", "🚀": "launch start boost progress",
};

const CATEGORIES: { name: string; emojis: string[] }[] = [
  {
    name: "Feelings",
    emojis: ["😊", "😄", "🥰", "😌", "😢", "😞", "😡", "😰", "😤", "😴", "😭", "🤩"],
  },
  {
    name: "Activities",
    emojis: ["💪", "🏃", "🧘", "📚", "💻", "🎮", "🎵", "🍳", "🧹", "🛒", "✍️", "🎨"],
  },
  {
    name: "Social",
    emojis: ["❤️", "💔", "👥", "🤝", "💬", "📞", "🎉", "👨‍👩‍👧", "🤗", "😇", "🙏", "💌"],
  },
  {
    name: "Health",
    emojis: ["🤒", "💊", "🥗", "🍔", "☕", "🍺", "💤", "🧠", "🦷", "👁️", "🩺", "🏥"],
  },
  {
    name: "Symbols",
    emojis: ["🌟", "✨", "🏆", "⚡", "☀️", "🌧️", "🌈", "🔥", "💰", "⏰", "🎯", "🚀"],
  },
];

const search = ref("");
const el = ref<HTMLElement>();
const flipped = ref(false);

const filteredCategories = computed(() => {
  if (!search.value.trim()) return CATEGORIES;
  const q = search.value.toLowerCase();
  return CATEGORIES.map((cat) => ({
    ...cat,
    emojis: cat.emojis.filter(
      (emoji) => cat.name.toLowerCase().includes(q) || (EMOJI_KEYWORDS[emoji]?.includes(q) ?? false)
    ),
  })).filter((cat) => cat.emojis.length > 0);
});

onMounted(() => {
  if (!el.value) return;
  const rect = el.value.getBoundingClientRect();
  if (rect.bottom > window.innerHeight) {
    flipped.value = true;
  }
});
</script>

<template>
  <div
    ref="el"
    class="absolute left-0 z-50 rounded-xl shadow-lg w-72 max-h-80 flex flex-col"
    style="background: var(--bg-card); border: 1px solid var(--border)"
    :class="flipped ? 'bottom-full mb-2' : 'top-full mt-2'"
    @pointerdown.stop
    @click.stop
  >
    <div class="p-2 border-b" style="border-color: var(--border-light)">
      <input
        v-model="search"
        type="text"
        placeholder="Search emojis..."
        class="w-full px-2 py-1 rounded-md text-xs outline-none"
        style="background: var(--bg-muted); color: var(--text-primary)"
      />
    </div>
    <div class="overflow-y-auto p-2 flex-1">
      <div v-for="cat in filteredCategories" :key="cat.name" class="mb-2 last:mb-0">
        <div class="text-[10px] font-medium uppercase tracking-wide mb-1 px-1" style="color: var(--text-muted)">
          {{ cat.name }}
        </div>
        <div class="grid grid-cols-6 gap-1">
          <button
            v-for="emoji in cat.emojis"
            :key="emoji"
            class="w-9 h-9 flex items-center justify-center rounded-lg text-base transition-colors"
            :class="selected === emoji ? 'ring-1' : ''"
            :style="selected === emoji
              ? { background: 'var(--accent-bg)', '--tw-ring-color': 'var(--accent)' }
              : {}"
            @click="$emit('select', emoji)"
          >
            {{ emoji }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
