const DURATION = 700;

const GOOD_FLAIR = ["✨", "🌟", "⭐", "💚", "🎉", "💫"];
const BAD_FLAIR = ["💔", "😵", "🌧️", "💢", "😤", "⚡"];

interface BurstConfig {
  count: number;
  dist: [number, number];
  sizes: [number, number];
  dyBias: number;
  stagger: number;
  easing: string;
  glowColor: string;
  ringColor: string;
}

const GOOD: BurstConfig = {
  count: 14,
  dist: [35, 85],
  sizes: [32, 52],
  dyBias: -20,
  stagger: 90,
  easing: "cubic-bezier(.15,.82,.25,1)",
  glowColor: "rgba(16,185,129,0.3)",
  ringColor: "rgba(52,211,153,0.5)",
};

const BAD: BurstConfig = {
  count: 10,
  dist: [25, 60],
  sizes: [29, 46],
  dyBias: 14,
  stagger: 60,
  easing: "cubic-bezier(.35,.15,.6,1)",
  glowColor: "rgba(239,68,68,0.25)",
  ringColor: "rgba(248,113,113,0.4)",
};

function randomEdgePoint(rect: DOMRect): { x: number; y: number; angle: number } {
  const perimeter = 2 * (rect.width + rect.height);
  let p = Math.random() * perimeter;

  if (p < rect.width) {
    return { x: rect.left + p, y: rect.top, angle: -Math.PI / 2 + (Math.random() - 0.5) * 0.9 };
  }
  p -= rect.width;
  if (p < rect.height) {
    return { x: rect.right, y: rect.top + p, angle: (Math.random() - 0.5) * 0.9 };
  }
  p -= rect.height;
  if (p < rect.width) {
    return { x: rect.right - p, y: rect.bottom, angle: Math.PI / 2 + (Math.random() - 0.5) * 0.9 };
  }
  p -= rect.width;
  return { x: rect.left, y: rect.bottom - p, angle: Math.PI + (Math.random() - 0.5) * 0.9 };
}

function pickEmoji(chipEmoji: string, variant: "good" | "bad"): string {
  const flair = variant === "good" ? GOOD_FLAIR : BAD_FLAIR;
  return Math.random() < 0.55 ? chipEmoji : flair[Math.floor(Math.random() * flair.length)];
}

export function usePuff() {
  function spawn(rect: DOMRect, emoji: string, variant: "good" | "bad") {
    const cfg = variant === "good" ? GOOD : BAD;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    const root = document.createElement("div");
    root.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:9999;";
    document.body.appendChild(root);

    const glow = document.createElement("div");
    const glowSize = Math.max(rect.width, rect.height) * 1.8;
    glow.style.cssText = [
      `position:absolute`,
      `left:${cx}px;top:${cy}px`,
      `width:${glowSize}px;height:${glowSize}px`,
      `border-radius:50%`,
      `background:radial-gradient(circle,${cfg.glowColor} 0%,transparent 70%)`,
      `transform:translate(-50%,-50%) scale(0.3)`,
      `animation:puff-glow ${DURATION * 0.6}ms ${cfg.easing} forwards`,
    ].join(";");
    root.appendChild(glow);

    for (let i = 0; i < cfg.count; i++) {
      const { x, y, angle } = randomEdgePoint(rect);
      const dist = cfg.dist[0] + Math.random() * (cfg.dist[1] - cfg.dist[0]);
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist + cfg.dyBias;
      const size = cfg.sizes[0] + Math.random() * (cfg.sizes[1] - cfg.sizes[0]);
      const delay = Math.random() * cfg.stagger;
      const rotation = (Math.random() - 0.5) * 40;

      const el = document.createElement("span");
      el.textContent = pickEmoji(emoji, variant);
      el.style.cssText = [
        `position:absolute`,
        `left:${x}px;top:${y}px`,
        `font-size:${size}px`,
        `line-height:1`,
        `transform:translate(-50%,-50%) scale(0.5) rotate(${rotation}deg)`,
        `animation:emoji-burst ${DURATION}ms ${delay}ms ${cfg.easing} forwards`,
        `--puff-dx:${dx}px`,
        `--puff-dy:${dy}px`,
        `--puff-rot:${rotation + (Math.random() > 0.5 ? 30 : -30)}deg`,
        `will-change:transform,opacity`,
      ].join(";");
      root.appendChild(el);
    }

    const ring = document.createElement("div");
    const ringSize = Math.max(rect.width, rect.height) + 24;
    ring.style.cssText = [
      `position:absolute`,
      `left:${cx}px;top:${cy}px`,
      `width:0;height:0`,
      `border-radius:50%`,
      `border:2px solid ${cfg.ringColor}`,
      `transform:translate(-50%,-50%)`,
      `animation:puff-ring ${DURATION * 0.7}ms ${cfg.easing} forwards`,
      `--ring-size:${ringSize}px`,
    ].join(";");
    root.appendChild(ring);

    setTimeout(() => root.remove(), DURATION + 150);
  }

  return { spawn };
}
