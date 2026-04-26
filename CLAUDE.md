# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

A daily mood/activity tracker Vue 3 SPA. Users create emoji chip templates, then drag them into "good" (top) and "bad" (bottom) zones for each day. Features horizontal infinite scroll, score graph with trend prediction, template scheduling, and localStorage persistence. No backend.

## Commands

- `npm run dev` �� start Vite dev server
- `npm run build` — type-check (vue-tsc) then production build
- `npm run preview` — preview production build

Both npm and bun lock files exist; npm is primary.

## Tech Stack

- Vue 3 with Composition API (`<script setup>` SFCs)
- TypeScript (strict: `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`)
- Vite 8
- Tailwind CSS v4 (via `@tailwindcss/vite` plugin)
- Lenis for smooth horizontal scrolling
- @dnd-kit/vue for drag-and-drop
- web-haptics for device haptic feedback

No linter or formatter configured beyond TypeScript strict checks.

## Architecture

### Components (6)

**App.vue** — Root layout. DragDropProvider, Lenis horizontal scroll, pointer-based scroll inertia, undo toast, empty state, data export/import. Computes column width via `--col-w` CSS variable.

**DayColumn.vue** — Single day card with good (top) / bad (bottom) droppable zones. Shows date label, net score, and chip lists.

**Chip.vue** — Draggable mood entry. Inline emoji swap (via EmojiPicker) and text editing. Remove button on hover.

**ChipCreator.vue** — Template library panel. Create/edit chip templates with emoji, label, and repeat schedule (once/daily/interval/weekdays).

**TemplateChip.vue** — Draggable template in the library. Drag to a day zone to create a new chip.

**EmojiPicker.vue** — Categorized emoji grid (60 emojis across 5 categories) with search filter.

**ScoreLine.vue** — SVG chart: smooth curve + candlestick bars for good/bad counts. Linear regression trend line for future days.

### Composables (6)

- `useDays` — Core state (reactive Map of DayData). localStorage persistence (`howlifeis:days`). CRUD for entries, export/import.
- `useChipTemplates` — Template CRUD with localStorage persistence (`howlifeis:templates`).
- `useScheduler` — Evaluates template schedules and auto-populates matching days.
- `useInfiniteScroll` — Horizontal scroll range management, auto-expand at edges, dateToX mapping.
- `usePuff` — Particle burst animation on chip landing.
- `useHaptics` — web-haptics singleton wrapper.

### Types (`types.ts`)

- `MoodEntry { icon, label }` — a single tracked item
- `DayData { id, label, good[], bad[], isFuture }` — one day's state
- `ChipTemplate { id, icon, label, schedule, createdAt }` — reusable template
- `RepeatSchedule` — once | daily | interval | weekdays

### Data Flow

State lives in composables (no Pinia/Vuex). `useDays` and `useChipTemplates` persist to localStorage on every mutation. Templates are dragged from ChipCreator into DayColumn drop zones. Scheduler auto-populates days based on template repeat rules.

## Styling Conventions

- Tailwind utility classes throughout
- Good sections: sage green palette (#eef4f0, #5b8c6e, #c5d9cc)
- Bad sections: dusty rose palette (#faf0ee, #c47068, #e0c4c0)
- Accent: amber (#faf3eb, #8b6d4a, #b8926a)
- Small text sizes (xs/sm), uppercase labels
- Light background (#faf9f7) — no dark mode
