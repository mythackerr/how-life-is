# Design System — how-life-is

## Philosophy

"how-life-is" is a reflective mood journal — honest self-observation, not optimization or gamification. The name suggests acceptance. The visual language should feel like a **warm, calm notebook** — personal, inviting, non-judgmental. Think Headspace meets a beautiful paper journal.

## Color Palette

### Foundations

| Token          | Hex       | Usage                                |
| -------------- | --------- | ------------------------------------ |
| `page-bg`      | `#faf9f7` | Page background (warm off-white)     |
| `surface`      | `#ffffff` | Cards, panels, chart container       |
| `border`       | `#e8e5e0` | Card borders, dividers               |
| `border-light` | `#f0ede8` | Subtle inner dividers                |

### Text

| Token        | Hex       | Usage                              |
| ------------ | --------- | ---------------------------------- |
| `text-primary`   | `#3d3833` | Primary body text, labels          |
| `text-secondary` | `#9c9590` | Muted labels, helper text          |
| `text-faint`     | `#c4bfb8` | Placeholders, disabled states      |

### Semantic — Good (Sage Green)

| Token        | Hex       | Usage                                   |
| ------------ | --------- | --------------------------------------- |
| `sage-bg`    | `#eef4f0` | Chip background, drop zone highlight    |
| `sage-text`  | `#5b8c6e` | Chip text, score label                  |
| `sage-ring`  | `#c5d9cc` | Chip ring/border                        |
| `sage-muted` | `#8db89e` | Remove button, secondary accents        |
| `sage-glow`  | `rgba(91, 140, 110, 0.15)` | Drop zone radial glow    |

### Semantic — Bad (Dusty Rose)

| Token        | Hex       | Usage                                   |
| ------------ | --------- | --------------------------------------- |
| `rose-bg`    | `#faf0ee` | Chip background, drop zone highlight    |
| `rose-text`  | `#c47068` | Chip text, score label                  |
| `rose-ring`  | `#e0c4c0` | Chip ring/border                        |
| `rose-muted` | `#d4968f` | Remove button, secondary accents        |
| `rose-glow`  | `rgba(196, 112, 104, 0.15)` | Drop zone radial glow  |

### Accent (Warm Amber)

| Token         | Hex       | Usage                                  |
| ------------- | --------- | -------------------------------------- |
| `amber-bg`    | `#faf3eb` | Template chip bg, selected states      |
| `amber-text`  | `#8b6d4a` | Template chip text, accent labels      |
| `amber-ring`  | `#dcc9ae` | Template chip ring                     |
| `amber-bold`  | `#b8926a` | Active buttons, today highlight border |
| `amber-fill`  | `#c9a87a` | Primary CTA background                 |

### Graph

| Token             | Hex       | Usage                           |
| ----------------- | --------- | ------------------------------- |
| `graph-line`      | `#4a4541` | Main score curve stroke         |
| `graph-good`      | `#5b8c6e` | Positive dots, candlestick bars |
| `graph-bad`       | `#c47068` | Negative dots, candlestick bars |
| `graph-future`    | `#c4bfb8` | Dashed prediction line          |
| `graph-grid`      | `#9c9590` | Faint grid lines                |

## Typography

- System font stack (Tailwind default)
- Sizes: `text-[10px]` for day labels, `text-xs` for chips, `text-sm` for inputs
- Weights: `font-medium` for labels, `font-bold` for today emphasis
- Uppercase tracking-wide for section headers

## Spacing

- Page: `p-4` outer padding
- Cards: `p-5` inner padding, `rounded-xl`
- Chart: `p-6` inner padding, `rounded-xl`
- Chip gap: `gap-1` between chips in day columns
- Chip padding: `px-1.5` horizontal

## Interaction States

- **Today column:** Warm amber border (`amber-bold`), faint amber fill
- **Future columns:** Dashed border, reduced opacity
- **Drop target good:** Sage background wash + sage ring
- **Drop target bad:** Rose background wash + rose ring
- **Hover chips:** Subtle lift (`-translate-y-0.5`), dotted underline on text
- **Drag overlay:** Matching chip style with shake animation

## Sparkle & Glow Colors

- Good sparkles: `sage-muted` with matching box-shadow
- Bad sparkles: `rose-muted` with matching box-shadow
- Good zone glow: `sage-glow` radial gradient
- Bad zone glow: `rose-glow` radial gradient
- Grid dot pattern: warm gray at 15% opacity
