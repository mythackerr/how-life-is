<script lang="ts" setup>
import { computed } from "vue";
import type { DayScore } from "../types";

const props = defineProps<{
  scores: DayScore[];
  predictedScores: number[];
  colWidth: number;
  containerHeight: number;
  yRange: number;
  offsetX: number;
  gap: number;
  chipHeight?: number;
  chipGap?: number;
  chipPadding?: number;
}>();

const centerY = computed(() => props.containerHeight / 2);

function chipStackPx(count: number): number {
  const chipH = props.chipHeight ?? 34;
  const chipG = props.chipGap ?? 4;
  const chipP = props.chipPadding ?? 6;
  if (count <= 0) return 0;
  return count * chipH + Math.max(count - 1, 0) * chipG + chipP;
}

function scoreToY(net: number): number {
  const absNet = Math.abs(net);
  const floor = Math.floor(absNet);
  const frac = absNet - floor;
  const pxFloor = chipStackPx(floor);
  const pxCeil = chipStackPx(floor + 1);
  const px = pxFloor + frac * (pxCeil - pxFloor);
  return centerY.value - Math.sign(net) * px;
}

function dayToX(index: number): number {
  return index * (props.colWidth + props.gap) + props.colWidth / 2;
}

const visibleWidth = computed(
  () => props.scores.length * props.colWidth + (props.scores.length - 1) * props.gap
);

const pastPoints = computed(() => {
  const pts: { x: number; y: number; net: number }[] = [];
  for (let i = 0; i < props.scores.length; i++) {
    if (!props.scores[i].isFuture) {
      pts.push({ x: dayToX(i), y: scoreToY(props.scores[i].net), net: props.scores[i].net });
    }
  }
  return pts;
});

const futurePoints = computed(() => {
  if (props.predictedScores.length === 0) return [];
  const pts: { x: number; y: number; net: number }[] = [];
  if (pastPoints.value.length > 0) {
    pts.push(pastPoints.value[pastPoints.value.length - 1]);
  }
  const firstFutureIndex = props.scores.findIndex((s) => s.isFuture);
  if (firstFutureIndex === -1) return [];
  for (let i = 0; i < props.predictedScores.length; i++) {
    pts.push({
      x: dayToX(firstFutureIndex + i),
      y: scoreToY(props.predictedScores[i]),
      net: props.predictedScores[i],
    });
  }
  return pts;
});

function smoothPath(points: { x: number; y: number }[]): string {
  if (points.length < 2) return "";
  if (points.length === 2) return `M ${points[0].x},${points[0].y} L ${points[1].x},${points[1].y}`;

  const tension = 0.3;
  let d = `M ${points[0].x},${points[0].y}`;

  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(i - 1, 0)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(i + 2, points.length - 1)];

    const cp1x = p1.x + (p2.x - p0.x) * tension;
    const cp1y = p1.y + (p2.y - p0.y) * tension;
    const cp2x = p2.x - (p3.x - p1.x) * tension;
    const cp2y = p2.y - (p3.y - p1.y) * tension;

    d += ` C ${cp1x},${cp1y} ${cp2x},${cp2y} ${p2.x},${p2.y}`;
  }

  return d;
}

function smoothAreaPath(points: { x: number; y: number }[]): string {
  if (points.length < 2) return "";
  const curve = smoothPath(points);
  const lastPt = points[points.length - 1];
  const firstPt = points[0];
  return `${curve} L ${lastPt.x},${centerY.value} L ${firstPt.x},${centerY.value} Z`;
}

const pastCurvePath = computed(() => smoothPath(pastPoints.value));
const pastAreaCurvePath = computed(() => smoothAreaPath(pastPoints.value));
const futureCurvePath = computed(() => smoothPath(futurePoints.value));
const futureAreaCurvePath = computed(() => smoothAreaPath(futurePoints.value));

const gridLines = computed(() => {
  const lines: { y: number; label: string }[] = [];
  for (let i = -props.yRange; i <= props.yRange; i++) {
    if (i === 0) continue;
    lines.push({ y: scoreToY(i), label: i > 0 ? `+${i}` : `${i}` });
  }
  return lines;
});

const candleBars = computed(() => {
  const barWidth = Math.min(props.colWidth * 0.12, 6);
  const cy = centerY.value;

  return props.scores
    .map((s, i) => {
      if (s.isFuture) return null;
      const x = dayToX(i);
      const goodH = chipStackPx(s.good);
      const badH = chipStackPx(s.bad);
      return {
        x: x - barWidth / 2,
        width: barWidth,
        goodY: cy - goodH,
        goodH: Math.max(goodH, 0),
        badY: cy,
        badH: Math.max(badH, 0),
      };
    })
    .filter((b): b is NonNullable<typeof b> => b !== null);
});
</script>

<template>
  <svg
    class="absolute top-0 pointer-events-none z-[25]"
    opacity="0.75"
    :style="{ left: offsetX + 'px' }"
    :width="visibleWidth"
    :height="containerHeight"
    :viewBox="`0 0 ${visibleWidth} ${containerHeight}`"
  >
    <defs>
      <linearGradient id="grad-good" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="var(--good-text)" stop-opacity="0.18" />
        <stop offset="100%" stop-color="var(--good-text)" stop-opacity="0.02" />
      </linearGradient>
      <linearGradient id="grad-bad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="var(--bad-text)" stop-opacity="0.02" />
        <stop offset="100%" stop-color="var(--bad-text)" stop-opacity="0.18" />
      </linearGradient>

      <clipPath id="clip-top">
        <rect x="0" y="0" :width="visibleWidth" :height="centerY" />
      </clipPath>
      <clipPath id="clip-bottom">
        <rect x="0" :y="centerY" :width="visibleWidth" :height="centerY" />
      </clipPath>
    </defs>

    <!-- Grid lines -->
    <g opacity="0.1">
      <line
        v-for="(gl, i) in gridLines"
        :key="'grid-' + i"
        x1="0"
        :y1="gl.y"
        :x2="visibleWidth"
        :y2="gl.y"
        stroke="var(--chart-grid-line)"
        stroke-width="0.5"
        stroke-dasharray="4 8"
      />
    </g>

    <!-- Past area fills -->
    <path v-if="pastAreaCurvePath" :d="pastAreaCurvePath" fill="url(#grad-good)" clip-path="url(#clip-top)" />
    <path v-if="pastAreaCurvePath" :d="pastAreaCurvePath" fill="url(#grad-bad)" clip-path="url(#clip-bottom)" />

    <!-- Future area fills -->
    <path v-if="futureAreaCurvePath" :d="futureAreaCurvePath" fill="url(#grad-good)" clip-path="url(#clip-top)" opacity="0.3" />
    <path v-if="futureAreaCurvePath" :d="futureAreaCurvePath" fill="url(#grad-bad)" clip-path="url(#clip-bottom)" opacity="0.3" />

    <!-- Candlestick bars -->
    <g v-for="(bar, i) in candleBars" :key="'candle-' + i">
      <rect
        :x="bar.x"
        :y="bar.goodY"
        :width="bar.width"
        :height="Math.max(bar.goodH, 1)"
        rx="2"
        fill="var(--good-text)"
        opacity="0.35"
      />
      <rect
        :x="bar.x"
        :y="bar.badY"
        :width="bar.width"
        :height="Math.max(bar.badH, 1)"
        rx="2"
        fill="var(--bad-text)"
        opacity="0.35"
      />
    </g>

    <!-- Past score line -->
    <path
      v-if="pastCurvePath"
      :d="pastCurvePath"
      fill="none"
      stroke="var(--chart-line)"
      stroke-width="2.5"
      stroke-linecap="round"
      stroke-linejoin="round"
    />

    <!-- Past score dots -->
    <g v-for="(pt, i) in pastPoints" :key="'past-dot-' + i">
      <circle
        :cx="pt.x"
        :cy="pt.y"
        r="4.5"
        :fill="pt.net >= 0 ? 'var(--good-text)' : 'var(--bad-text)'"
        stroke="var(--bg-card)"
        stroke-width="2"
      />
      <circle
        v-if="i === pastPoints.length - 1"
        :cx="pt.x"
        :cy="pt.y"
        r="4"
        fill="none"
        :stroke="pt.net >= 0 ? 'var(--good-text)' : 'var(--bad-text)'"
        stroke-width="1.5"
        class="score-pulse"
      />
    </g>

    <!-- Future prediction line -->
    <path
      v-if="futureCurvePath"
      :d="futureCurvePath"
      fill="none"
      stroke="var(--text-faint)"
      stroke-width="1.5"
      stroke-linecap="round"
      stroke-linejoin="round"
      stroke-dasharray="6 5"
      opacity="0.5"
    />

    <!-- Future prediction dots -->
    <circle
      v-for="(pt, i) in futurePoints"
      :key="'future-dot-' + i"
      :cx="pt.x"
      :cy="pt.y"
      r="3.5"
      fill="var(--bg-card)"
      :stroke="pt.net >= 0 ? 'var(--good-text)' : 'var(--bad-text)'"
      stroke-width="1.5"
      opacity="0.4"
    />
  </svg>
</template>
