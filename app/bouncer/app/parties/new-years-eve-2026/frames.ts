const columns = 61;
const rows = 13;
export const period = 72;
const shells = [
  { x: 9, y: 6, size: 4, rays: 14, delay: 24 },
  { x: 30, y: 5, size: 5.3, rays: 22, delay: 0 },
  { x: 51, y: 6, size: 4.5, rays: 16, delay: 48 },
];

export function drawFrame(frame: number | null) {
  const grid = Array.from({ length: rows }, () => Array(columns).fill(" "));
  function put(x: number, y: number, glyph: string) {
    const row = Math.round(y);
    const col = Math.round(x);
    if (row >= 0 && row < rows && col >= 0 && col < columns) {
      grid[row][col] = glyph;
    }
  }

  for (const { x, y, size, rays, delay } of shells) {
    // A still composition for the first paint and reduced motion.
    const age = frame === null ? 34 : (frame + period - delay) % period;
    if (age < 16) {
      const rise = 1 - (1 - age / 16) ** 1.5;
      const tip = Math.round(rows - (rows - y) * rise);
      const left = x + Math.round((1 - rise) * (x < 30 ? -3 : 2));
      put(left, tip, "^");
      put(left, tip + 1, "|");
      put(left, tip + 2, ":");
      put(left, tip + 3, ".");
      continue;
    }

    const t = (age - 16) / 48;
    if (t >= 1) continue;
    if (t < 0.16) put(x, y, "*");
    for (let i = 0; i < rays; i++) {
      const angle = (i * 2 * Math.PI) / rays + delay / 80;
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      const seed = (i * 17 + delay) % 13;
      if (t > 0.68 + seed / 40) continue;
      const radius = size * (1 - (1 - t) ** 4) * (0.8 + seed / 60);
      // Monospace cells are about twice as tall as they are wide.
      const px = 2 * dx * radius;
      const py = dy * radius;
      const fall = 5 * t * t;
      const stroke = Math.abs(dx) < 0.33 ? "|" : Math.abs(dy) < 0.33
        ? "-" : dx * dy > 0 ? "\\" : "/";
      if (t < 0.48) put(x + px * 0.65, y + py * 0.65 + fall, stroke);
      if (t < 0.32) put(x + px * 0.35, y + py * 0.35, ".");
      const spark = t < 0.55 ? "*+.*"[((age >> 2) + i) % 4] : t < 0.7 ? "'" : ".";
      put(x + px, y + py + fall, spark);
    }
  }
  return grid.map((row) => row.join("")).join("\n");
}
