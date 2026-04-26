import { ref, computed, type Ref } from "vue";
import { addDays, daysBetween, todayIso } from "../utils/date";
import type Lenis from "lenis";

const EXPAND_THRESHOLD = 30;
const EXPAND_AMOUNT = 180;

export function useInfiniteScroll(options: {
  wrapper: Ref<HTMLElement | undefined>;
  colWidth: Ref<number>;
  gap: Ref<number>;
  padding: Ref<number>;
  visibleCols: Ref<number>;
  setCenterDate: (iso: string) => void;
}) {
  const today = todayIso();
  const rangeStart = ref(addDays(today, -365));
  const rangeEnd = ref(addDays(today, 365));

  const totalDays = computed(() => daysBetween(rangeStart.value, rangeEnd.value) + 1);

  const stride = computed(() => options.colWidth.value + options.gap.value);

  const totalWidth = computed(() =>
    options.padding.value * 2 + totalDays.value * options.colWidth.value + (totalDays.value - 1) * options.gap.value
  );

  function dateToX(iso: string): number {
    const index = daysBetween(rangeStart.value, iso);
    return options.padding.value + index * stride.value;
  }

  function scrollXToCenterDate(scrollLeft: number, viewportWidth: number): string {
    const centerX = scrollLeft + viewportWidth / 2;
    const index = Math.round((centerX - options.padding.value - options.colWidth.value / 2) / stride.value);
    const clamped = Math.max(0, Math.min(index, totalDays.value - 1));
    return addDays(rangeStart.value, clamped);
  }

  let lenisRef: Lenis | null = null;
  const isTodayVisible = ref(true);
  let expanding = false;
  const MAX_RANGE_DAYS = 3650;

  function todayOffset(): number {
    return Math.floor(options.visibleCols.value / 2);
  }

  function onScroll() {
    const el = options.wrapper.value;
    if (!el) return;

    const scrollLeft = el.scrollLeft;
    const viewportWidth = el.clientWidth;

    options.setCenterDate(scrollXToCenterDate(scrollLeft, viewportWidth));

    const firstVisibleIndex = Math.floor((scrollLeft - options.padding.value) / stride.value);
    const lastVisibleIndex = Math.ceil((scrollLeft + viewportWidth - options.padding.value) / stride.value);

    const todayIndex = daysBetween(rangeStart.value, todayIso());
    isTodayVisible.value = todayIndex >= firstVisibleIndex && todayIndex <= lastVisibleIndex;

    if (!expanding && firstVisibleIndex < EXPAND_THRESHOLD && totalDays.value < MAX_RANGE_DAYS) {
      expanding = true;
      const oldStart = rangeStart.value;
      rangeStart.value = addDays(rangeStart.value, -EXPAND_AMOUNT);
      const addedDays = daysBetween(rangeStart.value, oldStart);
      const addedPx = addedDays * stride.value;
      el.scrollLeft += addedPx;
      if (lenisRef) lenisRef.resize();
      requestAnimationFrame(() => { expanding = false; });
    }

    if (!expanding && totalDays.value - lastVisibleIndex < EXPAND_THRESHOLD && totalDays.value < MAX_RANGE_DAYS) {
      expanding = true;
      rangeEnd.value = addDays(rangeEnd.value, EXPAND_AMOUNT);
      if (lenisRef) lenisRef.resize();
      requestAnimationFrame(() => { expanding = false; });
    }
  }

  function getTodayScrollTarget(): number {
    const todayX = dateToX(todayIso());
    return Math.max(0, todayX - todayOffset() * stride.value - options.padding.value);
  }

  function scrollToToday(lenis: Lenis) {
    lenisRef = lenis;
  }

  function goToToday() {
    if (!lenisRef) return;
    const todayX = dateToX(todayIso());
    const target = todayX - todayOffset() * stride.value - options.padding.value;
    lenisRef.scrollTo(Math.max(0, target), { immediate: false, duration: 0.8 });
    options.setCenterDate(todayIso());
  }

  return {
    rangeStart,
    rangeEnd,
    totalDays,
    totalWidth,
    isTodayVisible,
    dateToX,
    onScroll,
    scrollToToday,
    getTodayScrollTarget,
    goToToday,
  };
}
