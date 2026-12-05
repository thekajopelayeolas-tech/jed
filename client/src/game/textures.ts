// Procedural pixel-art texture atlas. Every block face and item icon is
// drawn on a canvas at build time — no external image files, no CDN.
import * as THREE from "three";

export const TILE = 32;
export const COLS = 16;

const tileNames: string[] = [];
const tileIndex = new Map<string, number>();
export function tileIdx(name: string): number {
  let i = tileIndex.get(name);
  if (i === undefined) {
    i = tileNames.length;
    tileNames.push(name);
    tileIndex.set(name, i);
  }
  return i;
}
export function tileUV(name: string): { u0: number; v0: number; u1: number; v1: number } {
  const i = tileIdx(name);
  const rows = Math.ceil(Math.max(tileNames.length, 1) / COLS);
  const x = i % COLS;
  const y = Math.floor(i / COLS);
  const pad = 0.6 / (COLS * TILE);
  return {
    u0: x / COLS + pad,
    u1: (x + 1) / COLS - pad,
    v0: 1 - (y + 1) / rows + pad,
    v1: 1 - y / rows - pad,
  };
}

function rng(seed: number) {
  let s = (seed * 2654435761) % 4294967296;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

type Ctx = CanvasRenderingContext2D;

function hexRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function clamp(v: number) { return Math.max(0, Math.min(255, v)); }

function base(ctx: Ctx, ox: number, oy: number, color: string, seed: number, variance = 14) {
  ctx.fillStyle = color;
  ctx.fillRect(ox, oy, TILE, TILE);
  const r = rng(seed);
  const [cr, cg, cb] = hexRgb(color);
  for (let i = 0; i < 90; i++) {
    const d = Math.floor((r() - 0.5) * 2 * variance);
    ctx.fillStyle = `rgb(${clamp(cr + d)},${clamp(cg + d)},${clamp(cb + d)})`;
    ctx.fillRect(ox + Math.floor(r() * TILE), oy + Math.floor(r() * TILE), 2, 2);
  }
}
function dots(ctx: Ctx, ox: number, oy: number, color: string, seed: number, n: number, size = 4) {
  const r = rng(seed);
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    ctx.fillRect(ox + 3 + Math.floor(r() * (TILE - 8)), oy + 3 + Math.floor(r() * (TILE - 8)), size, size - 1);
  }
}
function planks(ctx: Ctx, ox: number, oy: number, color: string, seed: number) {
  base(ctx, ox, oy, color, seed);
  const r = rng(seed + 500);
  // Wood grain: long soft streaks running along each board.
  for (let i = 0; i < 7; i++) {
    const gy = Math.floor(r() * TILE);
    ctx.fillStyle = r() < 0.5 ? "rgba(0,0,0,0.13)" : "rgba(255,255,255,0.10)";
    ctx.fillRect(ox + Math.floor(r() * 10), oy + gy, 12 + Math.floor(r() * 18), 1);
  }
  // A knot or two.
  ctx.fillStyle = "rgba(60,35,10,0.5)";
  const kx = 4 + Math.floor(r() * 22), ky = 4 + Math.floor(r() * 22);
  ctx.fillRect(ox + kx, oy + ky, 3, 3);
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  for (let y = 7; y < TILE; y += 8) ctx.fillRect(ox, oy + y, TILE, 1);
  ctx.fillRect(ox + 15, oy, 1, 8); ctx.fillRect(ox + 7, oy + 16, 1, 8); ctx.fillRect(ox + 23, oy + 24, 1, 8);
  // Nail heads at the board ends.
  ctx.fillStyle = "rgba(30,30,30,0.55)";
  for (const ny of [3, 11, 19, 27]) { ctx.fillRect(ox + 2, oy + ny, 2, 2); ctx.fillRect(ox + 28, oy + ny, 2, 2); }
}
function logSide(ctx: Ctx, ox: number, oy: number, color: string, seed: number) {
  base(ctx, ox, oy, color, seed);
  const r = rng(seed + 600);
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  for (const x of [5, 13, 21, 28]) ctx.fillRect(ox + x, oy, 2, TILE);
  // Bark ridges: broken lighter streaks between the dark grooves.
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = "rgba(255,255,255,0.10)";
    ctx.fillRect(ox + 2 + Math.floor(r() * 28), oy + Math.floor(r() * 20), 2, 5 + Math.floor(r() * 8));
  }
  ctx.fillStyle = "rgba(0,0,0,0.18)";
  for (let i = 0; i < 5; i++) ctx.fillRect(ox + Math.floor(r() * 30), oy + Math.floor(r() * 26), 2, 4 + Math.floor(r() * 6));
}
function ore(ctx: Ctx, ox: number, oy: number, gem: string, seed: number) {
  base(ctx, ox, oy, "#7d7d7d", seed, 10);
  dots(ctx, ox, oy, gem, seed + 7, 6, 5);
  // Sparkle: a bright facet pixel on a couple of the gem clusters.
  const r = rng(seed + 71);
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  for (let i = 0; i < 3; i++) ctx.fillRect(ox + 4 + Math.floor(r() * 24), oy + 4 + Math.floor(r() * 24), 2, 2);
}
function woolPaint(color: string, seed: number): Painter {
  return (c, x, y) => {
    base(c, x, y, color, seed, 6);
    const r = rng(seed + 900);
    // Fibrous tufts: short light and dark strokes.
    for (let i = 0; i < 26; i++) {
      c.fillStyle = r() < 0.5 ? "rgba(255,255,255,0.16)" : "rgba(0,0,0,0.12)";
      c.fillRect(x + Math.floor(r() * 28), y + Math.floor(r() * 30), 3 + Math.floor(r() * 3), 1);
    }
  };
}
function bedPaint(c: Ctx, x: number, y: number, color: string) {
  base(c, x, y, color, 81, 8);
  c.fillStyle = "#f5f0e6";
  c.fillRect(x, y, TILE, 11);
  c.fillStyle = "rgba(0,0,0,0.15)";
  c.fillRect(x, y + 11, TILE, 2);
}
/** Punch real see-through gaps into a leaf tile (the atlas material's alpha
 * test discards them), so canopies read as clusters of leaves, not green cubes. */
function leafHoles(c: Ctx, x: number, y: number, seed: number) {
  const r = rng(seed);
  for (let i = 0; i < 7; i++) {
    c.clearRect(x + 2 + Math.floor(r() * 26), y + 2 + Math.floor(r() * 26), 3 + Math.floor(r() * 2), 3);
  }
}
function flowerSprite(color: string, seed: number): Painter {
  return (c, x, y) => {
    c.clearRect(x, y, TILE, TILE);
    const r = rng(seed);
    c.strokeStyle = "#2c5c1a"; c.lineWidth = 2;
    c.beginPath(); c.moveTo(x + 16, y + 31); c.quadraticCurveTo(x + 14, y + 22, x + 16, y + 15); c.stroke();
    c.fillStyle = "#3e7d24";
    c.fillRect(x + 10, y + 22, 6, 3); c.fillRect(x + 17, y + 25, 6, 3); // leaves on the stem
    c.fillStyle = color;
    for (const [px, py] of [[11, 5], [18, 4], [10, 11], [18, 11], [14, 8]] as const) c.fillRect(x + px, y + py, 6, 6);
    c.fillStyle = "#fff3a0"; c.fillRect(x + 14, y + 7 + Math.floor(r() * 2), 5, 5);
  };
}
function flower(c: Ctx, x: number, y: number, color: string, seed: number) {
  base(c, x, y, "#58b02c", seed, 14);
  c.strokeStyle = "#2c5c1a"; c.lineWidth = 2;
  c.beginPath(); c.moveTo(x + 16, y + 30); c.lineTo(x + 16, y + 16); c.stroke();
  c.fillStyle = color;
  for (const [px, py] of [[11, 6], [19, 6], [11, 13], [19, 13]] as const) c.fillRect(x + px, y + py, 6, 6);
  c.fillStyle = "#fff3a0"; c.fillRect(x + 14, y + 9, 5, 5);
}

type Painter = (ctx: Ctx, ox: number, oy: number) => void;
const painters: Record<string, Painter> = {
  grass_top: (c, x, y) => {
    base(c, x, y, "#58b02c", 11, 18);
    const r = rng(111);
    // Blade speckles in three greens so the turf reads as grass, not felt.
    for (let i = 0; i < 46; i++) {
      c.fillStyle = ["#4c9426", "#67bd35", "#7ed957"][Math.floor(r() * 3)]!;
      c.fillRect(x + Math.floor(r() * 30), y + Math.floor(r() * 30), 2, 2 + Math.floor(r() * 2));
    }
    dots(c, x, y, "#3e7d24", 112, 5, 3);
  },
  grass_side: (c, x, y) => {
    base(c, x, y, "#8a5a2b", 12);
    dots(c, x, y, "#9a8a7a", 121, 4, 3); // pebbles in the dirt
    dots(c, x, y, "#6e4520", 122, 5, 4); // dark soil clumps
    // Jagged grass overhang: each column hangs a different depth.
    const r = rng(13);
    for (let px = 0; px < TILE; px += 2) {
      const depth = 7 + Math.floor(r() * 5);
      c.fillStyle = "#58b02c"; c.fillRect(x + px, y, 2, depth);
      c.fillStyle = "#4c9426"; c.fillRect(x + px, y + depth - 2, 2, 2);
    }
  },
  dirt: (c, x, y) => {
    base(c, x, y, "#8a5a2b", 14, 16);
    dots(c, x, y, "#9a8a7a", 141, 6, 3); // small stones
    dots(c, x, y, "#6e4520", 142, 6, 4); // dark clumps
    dots(c, x, y, "#a06a35", 143, 5, 3); // dry patches
  },
  stone: (c, x, y) => {
    base(c, x, y, "#7d7d7d", 15, 9);
    const r = rng(151);
    // Tonal patches and two hairline cracks.
    c.fillStyle = "rgba(255,255,255,0.07)";
    for (let i = 0; i < 3; i++) c.fillRect(x + Math.floor(r() * 22), y + Math.floor(r() * 22), 8, 5);
    c.fillStyle = "rgba(0,0,0,0.08)";
    for (let i = 0; i < 3; i++) c.fillRect(x + Math.floor(r() * 22), y + Math.floor(r() * 22), 7, 5);
    c.strokeStyle = "rgba(40,40,40,0.4)"; c.lineWidth = 1;
    for (let i = 0; i < 2; i++) {
      let px = x + 4 + Math.floor(r() * 20), py = y + 3;
      c.beginPath(); c.moveTo(px, py);
      for (let s = 0; s < 4; s++) { px += Math.floor((r() - 0.5) * 8); py += 6; c.lineTo(px, Math.min(y + TILE - 2, py)); }
      c.stroke();
    }
  },
  cobble: (c, x, y) => {
    base(c, x, y, "#6f6f6f", 16, 10);
    const cells = [[1, 1, 13, 13], [16, 1, 14, 13], [1, 16, 13, 14], [16, 16, 14, 14]] as const;
    const r = rng(161);
    for (const [rx, ry, w, h] of cells) {
      const d = Math.floor((r() - 0.5) * 18);
      c.fillStyle = `rgb(${111 + d},${111 + d},${111 + d})`;
      c.fillRect(x + rx, y + ry, w, h);
      c.fillStyle = "rgba(255,255,255,0.20)"; // rounded-stone highlight
      c.fillRect(x + rx + 2, y + ry + 2, w - 6, 3);
    }
    c.strokeStyle = "rgba(0,0,0,0.35)"; c.lineWidth = 2;
    for (const [rx, ry, w, h] of cells) c.strokeRect(x + rx, y + ry, w, h);
  },
  stone_bricks: (c, x, y) => {
    base(c, x, y, "#7a7a7a", 17, 7);
    const r = rng(171);
    // Per-brick tone shifts so the wall isn't one flat grey.
    for (const [bx, by, bw] of [[0, 0, 15], [17, 0, 15], [0, 12, 7], [9, 12, 14], [25, 12, 7], [0, 23, 15], [17, 23, 15]] as const) {
      const d = Math.floor((r() - 0.5) * 16);
      c.fillStyle = `rgba(${122 + d},${122 + d},${122 + d},0.55)`;
      c.fillRect(x + bx, y + by, bw, 9);
    }
    c.fillStyle = "rgba(0,0,0,0.3)"; c.fillRect(x, y + 10, TILE, 2); c.fillRect(x, y + 21, TILE, 2); c.fillRect(x + 15, y, 2, 10); c.fillRect(x + 7, y + 12, 2, 9); c.fillRect(x + 23, y + 12, 2, 9); c.fillRect(x + 15, y + 23, 2, 9);
    c.fillStyle = "rgba(255,255,255,0.13)"; c.fillRect(x, y, TILE, 1); c.fillRect(x, y + 12, TILE, 1);
  },
  polished: (c, x, y) => { base(c, x, y, "#9a9a9a", 18, 5); c.strokeStyle = "rgba(255,255,255,0.25)"; c.lineWidth = 1; c.strokeRect(x + 2.5, y + 2.5, 27, 27); c.fillStyle = "rgba(255,255,255,0.10)"; c.fillRect(x + 4, y + 4, 12, 5); },
  bricks: (c, x, y) => {
    base(c, x, y, "#96543f", 19, 10);
    const r = rng(191);
    for (const [bx, by, bw] of [[0, 0, 15], [17, 0, 15], [0, 12, 7], [9, 12, 14], [25, 12, 7], [0, 23, 15], [17, 23, 15]] as const) {
      const d = Math.floor((r() - 0.5) * 26);
      c.fillStyle = `rgba(${150 + d},${84 + Math.floor(d * 0.6)},${63 + Math.floor(d * 0.4)},0.5)`;
      c.fillRect(x + bx, y + by, bw, 9);
    }
    c.fillStyle = "#c9beb4"; c.fillRect(x, y + 10, TILE, 2); c.fillRect(x, y + 21, TILE, 2); c.fillRect(x + 15, y, 2, 10); c.fillRect(x + 7, y + 12, 2, 9); c.fillRect(x + 23, y + 12, 2, 9); c.fillRect(x + 15, y + 23, 2, 9);
  },
  concrete: (c, x, y) => { base(c, x, y, "#c9c9c9", 20, 5); dots(c, x, y, "#b5b5b5", 201, 5, 3); dots(c, x, y, "#dedede", 202, 4, 3); },
  sand: (c, x, y) => {
    base(c, x, y, "#e3d9a3", 21, 6);
    const r = rng(211);
    for (let i = 0; i < 40; i++) {
      c.fillStyle = r() < 0.5 ? "rgba(160,140,80,0.35)" : "rgba(255,250,220,0.4)";
      c.fillRect(x + Math.floor(r() * 31), y + Math.floor(r() * 31), 1 + Math.floor(r() * 2), 1);
    }
    dots(c, x, y, "#c9b478", 212, 3, 3);
  },
  bedrock: (c, x, y) => { base(c, x, y, "#555555", 22, 22); c.fillStyle = "#2e2e2e"; const r = rng(23); for (let i = 0; i < 6; i++) c.fillRect(x + Math.floor(r() * 22), y + Math.floor(r() * 22), 8, 6); c.fillStyle = "rgba(255,255,255,0.12)"; for (let i = 0; i < 4; i++) c.fillRect(x + Math.floor(r() * 26), y + Math.floor(r() * 26), 4, 2); },
  glass: (c, x, y) => {
    c.clearRect(x, y, TILE, TILE);
    // Nearly-clear pane (alpha stays under the atlas cutout threshold, so
    // only the frame and reflections render) with a bright frame, a soft
    // diagonal reflection and a faint second streak.
    c.fillStyle = "rgba(207,238,245,0.25)"; c.fillRect(x, y, TILE, TILE);
    c.strokeStyle = "#eaf7fb"; c.lineWidth = 3; c.strokeRect(x + 1.5, y + 1.5, TILE - 3, TILE - 3);
    c.strokeStyle = "rgba(255,255,255,0.85)"; c.lineWidth = 2;
    c.beginPath(); c.moveTo(x + 7, y + 23); c.lineTo(x + 19, y + 7); c.stroke();
    c.strokeStyle = "rgba(255,255,255,0.55)"; c.lineWidth = 1;
    c.beginPath(); c.moveTo(x + 14, y + 25); c.lineTo(x + 24, y + 13); c.stroke();
    c.fillStyle = "#eaf7fb";
    for (const [cx2, cy2] of [[2, 2], [27, 2], [2, 27], [27, 27]] as const) c.fillRect(x + cx2, y + cy2, 3, 3);
  },
  water: (c, x, y) => { base(c, x, y, "#3f76e4", 24, 8); c.fillStyle = "rgba(255,255,255,0.18)"; const r = rng(25); for (let i = 0; i < 5; i++) c.fillRect(x + Math.floor(r() * 24), y + Math.floor(r() * 30), 7, 2); c.fillStyle = "rgba(20,60,160,0.25)"; for (let i = 0; i < 3; i++) c.fillRect(x + Math.floor(r() * 22), y + Math.floor(r() * 30), 9, 2); },
  snow: (c, x, y) => { base(c, x, y, "#f4fbfb", 26, 4); const r = rng(261); c.fillStyle = "rgba(160,210,240,0.5)"; for (let i = 0; i < 5; i++) c.fillRect(x + Math.floor(r() * 30), y + Math.floor(r() * 30), 2, 1); c.fillStyle = "rgba(255,255,255,0.9)"; for (let i = 0; i < 4; i++) c.fillRect(x + Math.floor(r() * 30), y + Math.floor(r() * 30), 2, 2); },
  log_top: (c, x, y) => { base(c, x, y, "#b08d55", 27, 6); c.strokeStyle = "#6b4f2a"; c.lineWidth = 2; c.strokeRect(x + 5, y + 5, 22, 22); c.strokeRect(x + 10, y + 10, 12, 12); c.fillStyle = "#6b4f2a"; c.fillRect(x + 14, y + 14, 4, 4); },
  oak_log: (c, x, y) => logSide(c, x, y, "#6b4f2a", 28),
  birch_log: (c, x, y) => { logSide(c, x, y, "#d8d3bd", 29); c.fillStyle = "#3a3a3a"; c.fillRect(x + 8, y + 8, 6, 3); c.fillRect(x + 18, y + 20, 7, 3); },
  spruce_log: (c, x, y) => logSide(c, x, y, "#4a3820", 30),
  dark_oak_log: (c, x, y) => logSide(c, x, y, "#3d2c17", 31),
  jungle_log: (c, x, y) => logSide(c, x, y, "#5c4a26", 32),
  oak_planks: (c, x, y) => planks(c, x, y, "#a07c48", 33),
  birch_planks: (c, x, y) => planks(c, x, y, "#c8b98a", 34),
  spruce_planks: (c, x, y) => planks(c, x, y, "#6e5133", 35),
  dark_oak_planks: (c, x, y) => planks(c, x, y, "#4f3a20", 36),
  jungle_planks: (c, x, y) => planks(c, x, y, "#9c7a4a", 37),
  leaves: (c, x, y) => { base(c, x, y, "#3e7d24", 38, 20); dots(c, x, y, "#2c5c1a", 39, 8, 5); dots(c, x, y, "#55a832", 40, 5, 4); leafHoles(c, x, y, 381); },
  birch_leaves: (c, x, y) => { base(c, x, y, "#5d9440", 41, 18); dots(c, x, y, "#477a30", 42, 7, 5); dots(c, x, y, "#79b558", 421, 4, 4); leafHoles(c, x, y, 411); },
  spruce_leaves: (c, x, y) => { base(c, x, y, "#2c5c2e", 43, 16); dots(c, x, y, "#1e4520", 44, 8, 4); leafHoles(c, x, y, 431); },
  dark_oak_leaves: (c, x, y) => { base(c, x, y, "#2f6423", 45, 18); dots(c, x, y, "#214d18", 46, 7, 5); leafHoles(c, x, y, 451); },
  jungle_leaves: (c, x, y) => { base(c, x, y, "#3f8f2f", 47, 18); dots(c, x, y, "#2f7023", 48, 7, 5); dots(c, x, y, "#5cb84a", 481, 4, 4); leafHoles(c, x, y, 471); },
  coal_ore: (c, x, y) => ore(c, x, y, "#2b2b2b", 49),
  iron_ore: (c, x, y) => ore(c, x, y, "#d8a58c", 50),
  gold_ore: (c, x, y) => ore(c, x, y, "#f5d13d", 51),
  diamond_ore: (c, x, y) => ore(c, x, y, "#5fe8dd", 52),
  emerald_ore: (c, x, y) => ore(c, x, y, "#37d95f", 53),
  rainbow_ore: (c, x, y) => { base(c, x, y, "#7d7d7d", 54, 9); const cols = ["#e84a4a", "#f5a13d", "#f5d13d", "#37d95f", "#3d8fe8", "#b04ae8"]; cols.forEach((col, i) => { c.fillStyle = col; c.fillRect(x + 4 + (i % 3) * 9, y + 5 + Math.floor(i / 3) * 12, 6, 6); }); },
  craft_top: (c, x, y) => { planks(c, x, y, "#a07c48", 55); c.strokeStyle = "#5e4020"; c.lineWidth = 2; c.strokeRect(x + 4, y + 4, 24, 24); c.beginPath(); c.moveTo(x + 16, y + 4); c.lineTo(x + 16, y + 28); c.moveTo(x + 4, y + 16); c.lineTo(x + 28, y + 16); c.stroke(); },
  craft_side: (c, x, y) => { planks(c, x, y, "#9a742f", 56); c.strokeStyle = "#5e4020"; c.lineWidth = 2; c.strokeRect(x + 6, y + 6, 20, 14); },
  furnace_side: (c, x, y) => { base(c, x, y, "#6a6a6a", 57, 8); c.fillStyle = "#2b2b2b"; c.fillRect(x + 9, y + 14, 14, 12); c.fillStyle = "#f58a3d"; c.fillRect(x + 12, y + 20, 8, 5); c.strokeStyle = "rgba(0,0,0,0.3)"; c.strokeRect(x + 1, y + 1, 30, 30); },
  chest_top: (c, x, y) => { planks(c, x, y, "#9a742f", 58); c.fillStyle = "#5e4020"; c.fillRect(x + 13, y + 10, 6, 8); },
  chest_side: (c, x, y) => { planks(c, x, y, "#9a742f", 59); c.fillStyle = "rgba(0,0,0,0.3)"; c.fillRect(x, y + 10, TILE, 2); c.fillStyle = "#d8d8d8"; c.fillRect(x + 13, y + 11, 6, 9); },
  door: (c, x, y) => { planks(c, x, y, "#7d5c30", 60); c.strokeStyle = "#4c3517"; c.lineWidth = 2; c.strokeRect(x + 4, y + 3, 24, 12); c.strokeRect(x + 4, y + 18, 24, 11); c.fillStyle = "#3a3a3a"; c.fillRect(x + 24, y + 15, 4, 4); },
  torch: (c, x, y) => { base(c, x, y, "#8a5a2b", 61, 8); c.fillStyle = "#6b4f2a"; c.fillRect(x + 14, y + 14, 4, 16); c.fillStyle = "#ffb63d"; c.fillRect(x + 11, y + 4, 10, 10); c.fillStyle = "#fff0b0"; c.fillRect(x + 13, y + 6, 6, 6); },
  wool_white: woolPaint("#f2f2f2", 62),
  wool_red: woolPaint("#c02727", 63),
  wool_yellow: woolPaint("#f2c230", 64),
  wool_blue: woolPaint("#2b4fc0", 65),
  wool_green: woolPaint("#37b95f", 651),
  bed_red: (c, x, y) => bedPaint(c, x, y, "#c02727"),
  bed_green: (c, x, y) => bedPaint(c, x, y, "#37b95f"),
  bed_blue: (c, x, y) => bedPaint(c, x, y, "#2b4fc0"),
  bed_yellow: (c, x, y) => bedPaint(c, x, y, "#f2c230"),
  bed_white: (c, x, y) => bedPaint(c, x, y, "#f2f2f2"),
  slab_side: (c, x, y) => { planks(c, x, y, "#a07c48", 66); c.fillStyle = "#3a3a3a"; c.fillRect(x, y, TILE, 14); },
  slab_stone: (c, x, y) => { base(c, x, y, "#9a9a9a", 67, 5); c.fillStyle = "#3a3a3a"; c.fillRect(x, y, TILE, 14); },
  slab_brick: (c, x, y) => { base(c, x, y, "#96543f", 19, 10); c.fillStyle = "#3a3a3a"; c.fillRect(x, y, TILE, 14); },
  stairs_wood: (c, x, y) => { planks(c, x, y, "#a07c48", 68); c.fillStyle = "rgba(0,0,0,0.35)"; c.fillRect(x, y, 16, 16); },
  stairs_stone: (c, x, y) => { base(c, x, y, "#7d7d7d", 69, 9); c.fillStyle = "rgba(0,0,0,0.3)"; c.fillRect(x, y, 16, 16); },
  stairs_brick: (c, x, y) => { base(c, x, y, "#96543f", 19, 10); c.fillStyle = "rgba(0,0,0,0.3)"; c.fillRect(x, y, 16, 16); },
  flower_red: (c, x, y) => flower(c, x, y, "#d42b2b", 70),
  flower_yellow: (c, x, y) => flower(c, x, y, "#f2d13d", 71),
  flower_blue: (c, x, y) => flower(c, x, y, "#3d6fd4", 72),
  flower_white: (c, x, y) => flower(c, x, y, "#f5f5f5", 73),
  bamboo: (c, x, y) => { base(c, x, y, "#7fae3f", 74, 10); c.fillStyle = "#5d8a2c"; c.fillRect(x + 6, y, 3, TILE); c.fillRect(x + 20, y, 3, TILE); c.fillStyle = "#a8cc68"; c.fillRect(x + 6, y + 9, 3, 3); c.fillRect(x + 20, y + 22, 3, 3); },
  farmland: (c, x, y) => { base(c, x, y, "#5e4020", 75, 10); c.fillStyle = "#3f2a12"; for (const rx of [4, 12, 20, 28]) c.fillRect(x + rx, y, 2, TILE); },
  wheat_crop: (c, x, y) => { base(c, x, y, "#5e4020", 76, 8); c.strokeStyle = "#d9b23d"; c.lineWidth = 2; for (const rx of [6, 14, 22]) { c.beginPath(); c.moveTo(x + rx, y + 30); c.lineTo(x + rx, y + 8); c.stroke(); c.fillStyle = "#e8c95a"; c.fillRect(x + rx - 2, y + 4, 5, 8); } },
  hay_top: (c, x, y) => base(c, x, y, "#c9a227", 77, 12),
  hay_side: (c, x, y) => { base(c, x, y, "#c9a227", 78, 12); c.fillStyle = "#a33b2e"; c.fillRect(x, y + 13, TILE, 5); },
  diamond_block: (c, x, y) => { base(c, x, y, "#5fe8dd", 79, 6); c.strokeStyle = "#2fa8a0"; c.lineWidth = 2; c.strokeRect(x + 3, y + 3, 26, 26); },
  gold_block: (c, x, y) => { base(c, x, y, "#f5d13d", 80, 6); c.strokeStyle = "#c9a227"; c.lineWidth = 2; c.strokeRect(x + 3, y + 3, 26, 26); },
  emerald_block: (c, x, y) => { base(c, x, y, "#37d95f", 82, 6); c.strokeStyle = "#1f9d43"; c.lineWidth = 2; c.strokeRect(x + 3, y + 3, 26, 26); c.fillStyle = "rgba(255,255,255,0.35)"; c.fillRect(x + 8, y + 8, 6, 6); },
  gravel: (c, x, y) => { base(c, x, y, "#8a8378", 83, 16); dots(c, x, y, "#6e675c", 84, 7, 4); dots(c, x, y, "#a39a8b", 85, 6, 4); dots(c, x, y, "#5d564d", 86, 4, 3); const r = rng(831); c.fillStyle = "rgba(255,255,255,0.18)"; for (let i = 0; i < 5; i++) c.fillRect(x + 3 + Math.floor(r() * 26), y + 3 + Math.floor(r() * 26), 3, 1); },
  // Transparent sprites for the crossed-plane plants (flowers, wheat).
  sprite_flower_red: flowerSprite("#d42b2b", 701),
  sprite_flower_yellow: flowerSprite("#f2d13d", 702),
  sprite_flower_blue: flowerSprite("#3d6fd4", 703),
  sprite_flower_white: flowerSprite("#f5f5f5", 704),
  sprite_wheat: (c, x, y) => {
    c.clearRect(x, y, TILE, TILE);
    c.strokeStyle = "#b8932f"; c.lineWidth = 2;
    for (const rx of [8, 15, 22]) {
      c.beginPath(); c.moveTo(x + rx, y + 31); c.lineTo(x + rx, y + 10); c.stroke();
      c.fillStyle = "#e8c95a";
      for (let g = 0; g < 3; g++) { c.fillRect(x + rx - 3, y + 4 + g * 5, 3, 4); c.fillRect(x + rx + 1, y + 4 + g * 5, 3, 4); }
    }
  },
  furnace_top: (c, x, y) => { base(c, x, y, "#6a6a6a", 87, 8); c.strokeStyle = "rgba(0,0,0,0.35)"; c.lineWidth = 2; c.strokeRect(x + 2, y + 2, 28, 28); c.fillStyle = "#545454"; c.fillRect(x + 9, y + 9, 14, 14); },
  egg: (c, x, y) => { base(c, x, y, "#2b1b3d", 88, 6); dots(c, x, y, "#7a4fa3", 89, 9, 5); dots(c, x, y, "#4a2b66", 90, 6, 4); c.fillStyle = "#9a6fc0"; c.fillRect(x + 14, y + 5, 4, 4); },
  lapis_ore: (c, x, y) => ore(c, x, y, "#2b4fc0", 301),
  redstone_ore: (c, x, y) => ore(c, x, y, "#e03232", 302),
  lapis_block: (c, x, y) => { base(c, x, y, "#2b4fc0", 303, 6); c.strokeStyle = "#1d3577"; c.lineWidth = 2; c.strokeRect(x + 3, y + 3, 26, 26); c.fillStyle = "rgba(255,255,255,0.3)"; c.fillRect(x + 8, y + 8, 6, 6); dots(c, x, y, "#f5d13d", 304, 3, 3); },
  bookshelf: (c, x, y) => {
    planks(c, x, y, "#a07c48", 305);
    const spines = ["#c02727", "#2b4fc0", "#37b95f", "#f2c230", "#7a4fa3", "#e8e8e8"];
    for (const row of [4, 18]) {
      c.fillStyle = "#4c3517"; c.fillRect(x + 2, y + row - 2, 28, 13);
      spines.forEach((s, i) => { c.fillStyle = s; c.fillRect(x + 4 + i * 4.5, y + row, 3.5, 10); });
    }
  },
  enchant_top: (c, x, y) => {
    base(c, x, y, "#3a2440", 306, 6);
    c.fillStyle = "#e8dcb0"; c.fillRect(x + 9, y + 7, 14, 17);
    c.fillStyle = "#c02727"; c.fillRect(x + 14, y + 7, 4, 17);
    c.fillStyle = "#5fe8dd"; c.fillRect(x + 3, y + 3, 4, 4); c.fillRect(x + 25, y + 25, 4, 4);
    c.fillStyle = "#37d95f"; c.fillRect(x + 25, y + 3, 4, 4); c.fillRect(x + 3, y + 25, 4, 4);
  },
  enchant_side: (c, x, y) => {
    base(c, x, y, "#4a2b3d", 307, 6);
    c.fillStyle = "#2b1b3d"; c.fillRect(x, y + 22, TILE, 10);
    c.fillStyle = "#5fe8dd"; c.fillRect(x + 6, y + 10, 5, 5); c.fillRect(x + 21, y + 10, 5, 5);
    c.fillStyle = "rgba(255,255,255,0.25)"; c.fillRect(x + 13, y + 4, 6, 3);
  },
  trapdoor: (c, x, y) => { planks(c, x, y, "#8a6238", 308); c.strokeStyle = "#4c3517"; c.lineWidth = 3; c.strokeRect(x + 2, y + 2, 28, 28); c.fillStyle = "#c9c9c9"; c.fillRect(x + 24, y + 14, 5, 4); },
  ladder: (c, x, y) => {
    base(c, x, y, "#6e5133", 309, 6);
    c.fillStyle = "#8a5a2b"; c.fillRect(x + 4, y, 5, TILE); c.fillRect(x + 23, y, 5, TILE);
    c.fillStyle = "#a07c48"; for (const ry of [4, 14, 24]) c.fillRect(x + 4, y + ry, 24, 4);
  },
  dust: (c, x, y) => {
    base(c, x, y, "#5a4a4a", 310, 8);
    c.fillStyle = "#e03232"; c.fillRect(x + 14, y + 4, 4, 24); c.fillRect(x + 4, y + 14, 24, 4);
    dots(c, x, y, "#ff6a5e", 311, 6, 3);
  },
  rs_torch: (c, x, y) => { base(c, x, y, "#8a5a2b", 312, 8); c.fillStyle = "#6b4f2a"; c.fillRect(x + 14, y + 14, 4, 16); c.fillStyle = "#e03232"; c.fillRect(x + 11, y + 4, 10, 10); c.fillStyle = "#ff9a8a"; c.fillRect(x + 13, y + 6, 6, 6); },
  lever: (c, x, y) => { base(c, x, y, "#7d7d7d", 313, 6); c.fillStyle = "#8a5a2b"; c.fillRect(x + 14, y + 6, 4, 14); c.fillRect(x + 12, y + 4, 8, 5); c.fillStyle = "#3a3a3a"; c.fillRect(x + 10, y + 24, 12, 5); },
  lever_on: (c, x, y) => { base(c, x, y, "#7d7d7d", 314, 6); c.fillStyle = "#8a5a2b"; c.fillRect(x + 14, y + 14, 4, 12); c.fillRect(x + 12, y + 22, 8, 5); c.fillStyle = "#e03232"; c.fillRect(x + 13, y + 2, 6, 6); c.fillStyle = "#3a3a3a"; c.fillRect(x + 10, y + 24, 12, 5); },
  lamp: (c, x, y) => { base(c, x, y, "#a05a2a", 315, 6); c.fillStyle = "#e8d9a0"; c.fillRect(x + 7, y + 7, 18, 18); c.strokeStyle = "#6e3a14"; c.lineWidth = 3; c.strokeRect(x + 5, y + 5, 22, 22); },
  lamp_on: (c, x, y) => { base(c, x, y, "#c97a2e", 316, 4); c.fillStyle = "#ffe98a"; c.fillRect(x + 6, y + 6, 20, 20); c.fillStyle = "#fff6c9"; c.fillRect(x + 10, y + 10, 12, 12); c.strokeStyle = "#6e3a14"; c.lineWidth = 3; c.strokeRect(x + 5, y + 5, 22, 22); },
  piston_top: (c, x, y) => { planks(c, x, y, "#a07c48", 317); c.strokeStyle = "#5a5a5a"; c.lineWidth = 3; c.strokeRect(x + 1, y + 1, 30, 30); },
  piston_side: (c, x, y) => { base(c, x, y, "#7d7d7d", 318, 8); c.fillStyle = "#a07c48"; c.fillRect(x, y, TILE, 9); c.fillStyle = "#5a5a5a"; c.fillRect(x, y + 9, TILE, 3); dots(c, x, y, "#5a5a5a", 319, 5, 4); },
  tnt_top: (c, x, y) => { base(c, x, y, "#d84a4a", 320, 6); c.fillStyle = "#3a3a3a"; c.fillRect(x + 12, y + 12, 8, 8); c.strokeStyle = "#8e2323"; c.lineWidth = 2; c.strokeRect(x + 2, y + 2, 28, 28); },
  tnt_side: (c, x, y) => {
    base(c, x, y, "#d84a4a", 321, 6);
    c.fillStyle = "#f2ede2"; c.fillRect(x, y + 11, TILE, 10);
    c.fillStyle = "#1d2733";
    c.fillRect(x + 5, y + 13, 6, 6); c.fillRect(x + 13, y + 13, 2, 6); c.fillRect(x + 13, y + 13, 6, 2); c.fillRect(x + 13, y + 16, 5, 2); c.fillRect(x + 21, y + 13, 6, 6);
    c.fillStyle = "#f2ede2"; c.fillRect(x + 7, y + 15, 2, 2); c.fillRect(x + 23, y + 15, 2, 2);
  },
  sprite_sapling: (c, x, y) => {
    c.clearRect(x, y, TILE, TILE);
    c.fillStyle = "#6b4f2a"; c.fillRect(x + 14, y + 20, 4, 11);
    c.fillStyle = "#4c8a2e";
    c.fillRect(x + 8, y + 12, 7, 6); c.fillRect(x + 17, y + 10, 7, 6); c.fillRect(x + 12, y + 5, 8, 7);
    c.fillStyle = "#5da23c"; c.fillRect(x + 10, y + 14, 4, 3); c.fillRect(x + 18, y + 7, 4, 3);
  },
};

// Mining crack overlays: transparent tiles drawn over the block being mined;
// the stage (0-4) deepens with mining progress.
function crackPainter(stage: number): Painter {
  return (c, x, y) => {
    c.clearRect(x, y, TILE, TILE);
    c.strokeStyle = "rgba(20,14,8,0.85)";
    c.lineWidth = 2;
    const r = rng(300 + stage * 17);
    const lines = 2 + stage * 2;
    for (let i = 0; i < lines; i++) {
      let px = x + 6 + Math.floor(r() * 20);
      let py = y + 6 + Math.floor(r() * 20);
      c.beginPath(); c.moveTo(px, py);
      const segs = 2 + stage;
      for (let s = 0; s < segs; s++) {
        px += Math.floor((r() - 0.5) * 14);
        py += Math.floor((r() - 0.5) * 14);
        c.lineTo(Math.max(x + 1, Math.min(x + TILE - 1, px)), Math.max(y + 1, Math.min(y + TILE - 1, py)));
      }
      c.stroke();
    }
    if (stage >= 3) {
      c.fillStyle = "rgba(20,14,8,0.35)";
      c.fillRect(x + 10, y + 12, 5, 5); c.fillRect(x + 20, y + 20, 4, 4);
    }
  };
}
for (let s = 0; s < 5; s++) painters[`crack_${s}`] = crackPainter(s);

// ---- Item icons (drawn on transparent background) ----
function toolIcon(blade: string, shape: "sword" | "pick" | "axe" | "shovel" | "hoe"): Painter {
  return (c, x, y) => {
    c.clearRect(x, y, TILE, TILE);
    c.save(); c.translate(x + 16, y + 16); c.rotate(Math.PI / 4);
    if (shape === "sword") {
      c.fillStyle = blade; c.fillRect(-2, -15, 5, 20);
      c.fillStyle = "#5e4020"; c.fillRect(-6, 5, 13, 3); c.fillRect(-2, 8, 4, 7);
      c.restore(); return;
    }
    c.fillStyle = "#8a5a2b"; c.fillRect(-2, -4, 4, 18);
    c.fillStyle = blade;
    if (shape === "pick") c.fillRect(-11, -12, 22, 5);
    else if (shape === "axe") c.fillRect(-3, -13, 12, 11);
    else if (shape === "shovel") c.fillRect(-4, -14, 8, 11);
    else if (shape === "hoe") c.fillRect(-3, -13, 13, 5);
    c.restore();
  };
}
function blob(color: string, seed: number): Painter {
  return (c, x, y) => {
    c.clearRect(x, y, TILE, TILE);
    c.fillStyle = color; c.fillRect(x + 5, y + 8, 22, 16);
    const r = rng(seed);
    const [cr, cg, cb] = hexRgb(color);
    for (let i = 0; i < 24; i++) {
      const d = Math.floor((r() - 0.5) * 24);
      c.fillStyle = `rgb(${clamp(cr + d)},${clamp(cg + d)},${clamp(cb + d)})`;
      c.fillRect(x + 6 + Math.floor(r() * 19), y + 9 + Math.floor(r() * 13), 2, 2);
    }
  };
}
function gemIcon(color: string): Painter {
  return (c, x, y) => {
    c.clearRect(x, y, TILE, TILE);
    c.fillStyle = color;
    c.beginPath(); c.moveTo(x + 16, y + 27); c.lineTo(x + 5, y + 12); c.lineTo(x + 10, y + 5); c.lineTo(x + 22, y + 5); c.lineTo(x + 27, y + 12); c.closePath(); c.fill();
    c.fillStyle = "rgba(255,255,255,0.45)"; c.fillRect(x + 12, y + 8, 5, 8);
  };
}
function ingotIcon(color: string): Painter {
  return (c, x, y) => {
    c.clearRect(x, y, TILE, TILE);
    c.fillStyle = color;
    c.beginPath(); c.moveTo(x + 7, y + 22); c.lineTo(x + 11, y + 12); c.lineTo(x + 21, y + 12); c.lineTo(x + 25, y + 22); c.closePath(); c.fill();
    c.fillStyle = "rgba(255,255,255,0.35)"; c.fillRect(x + 11, y + 13, 10, 3);
  };
}
function armourIcon(kind: string, color: string): Painter {
  return (c, x, y) => {
    c.clearRect(x, y, TILE, TILE);
    c.fillStyle = color;
    if (kind === "helmet") { c.fillRect(x + 6, y + 8, 20, 12); c.fillRect(x + 6, y + 20, 5, 5); c.fillRect(x + 21, y + 20, 5, 5); }
    else if (kind === "chestplate") { c.fillRect(x + 8, y + 6, 16, 20); c.fillRect(x + 3, y + 7, 5, 12); c.fillRect(x + 24, y + 7, 5, 12); }
    else if (kind === "leggings") { c.fillRect(x + 8, y + 5, 16, 9); c.fillRect(x + 8, y + 14, 7, 13); c.fillRect(x + 17, y + 14, 7, 13); }
    else { c.fillRect(x + 5, y + 14, 9, 9); c.fillRect(x + 5, y + 23, 11, 4); c.fillRect(x + 18, y + 14, 9, 9); c.fillRect(x + 16, y + 23, 11, 4); }
    c.fillStyle = "rgba(255,255,255,0.3)";
    c.fillRect(x + 9, y + 8, 4, 6);
  };
}

const MAT_COLORS: Record<string, string> = { wood: "#b08d55", stone: "#8a8a8a", iron: "#e3e3e3", diamond: "#5fe8dd", gold: "#f5d13d", silver: "#e8ecef", titanium: "#8a94a8", ruby: "#e02a4a" };
for (const [mat, col] of Object.entries(MAT_COLORS)) {
  painters[`sword_${mat}`] = toolIcon(col, "sword");
  painters[`pick_${mat}`] = toolIcon(col, "pick");
  painters[`axe_${mat}`] = toolIcon(col, "axe");
  painters[`shovel_${mat}`] = toolIcon(col, "shovel");
  painters[`hoe_${mat}`] = toolIcon(col, "hoe");
}
const ARM_MATS: Record<string, string> = { wooden: "#a07c48", stone: "#7d7d7d", iron: "#d8d8d8", diamond: "#5fe8dd", emerald: "#37d95f", rainbow: "#e86fd0", gold: "#f5d13d", titanium: "#8a94a8" };
for (const [mat, col] of Object.entries(ARM_MATS)) {
  for (const piece of ["helmet", "chestplate", "leggings", "boots"]) {
    painters[`${piece}_${mat}`] = armourIcon(piece, col);
  }
}
Object.assign(painters, {
  shears: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.strokeStyle = "#c9c9c9"; c.lineWidth = 3; c.beginPath(); c.moveTo(x + 8, y + 6); c.lineTo(x + 22, y + 22); c.moveTo(x + 24, y + 6); c.lineTo(x + 10, y + 22); c.stroke(); c.fillStyle = "#8a3030"; c.fillRect(x + 5, y + 22, 7, 6); c.fillRect(x + 20, y + 22, 7, 6); },
  bow: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.strokeStyle = "#8a5a2b"; c.lineWidth = 4; c.beginPath(); c.arc(x + 8, y + 16, 13, -1.1, 1.1); c.stroke(); c.strokeStyle = "#e8e8e8"; c.lineWidth = 1; c.beginPath(); c.moveTo(x + 15, y + 4); c.lineTo(x + 15, y + 28); c.stroke(); },
  shield: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#7d5c30"; c.fillRect(x + 7, y + 4, 18, 20); c.fillStyle = "#c9c9c9"; c.fillRect(x + 14, y + 10, 4, 8); c.strokeStyle = "#4c3517"; c.lineWidth = 2; c.strokeRect(x + 7, y + 4, 18, 20); },
  arrow: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.save(); c.translate(x + 16, y + 16); c.rotate(Math.PI / 4); c.fillStyle = "#8a5a2b"; c.fillRect(-1, -13, 3, 22); c.fillStyle = "#c9c9c9"; c.fillRect(-3, -16, 7, 5); c.fillStyle = "#e84a4a"; c.fillRect(-4, 8, 4, 6); c.fillRect(1, 8, 4, 6); c.restore(); },
  stick: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.save(); c.translate(x + 16, y + 16); c.rotate(Math.PI / 4); c.fillStyle = "#8a5a2b"; c.fillRect(-2, -13, 5, 26); c.restore(); },
  coal: gemIcon("#333333"),
  gem_diamond: gemIcon("#5fe8dd"),
  gem_emerald: gemIcon("#37d95f"),
  gem_rainbow: (c: Ctx, x: number, y: number) => { gemIcon("#e86fd0")(c, x, y); c.fillStyle = "#f5d13d"; c.fillRect(x + 8, y + 10, 4, 4); c.fillStyle = "#3d8fe8"; c.fillRect(x + 20, y + 10, 4, 4); },
  ingot_iron: ingotIcon("#d8d8d8"),
  ingot_gold: ingotIcon("#f5d13d"),
  raw_iron: blob("#d8a58c", 91),
  raw_gold: blob("#f5d13d", 92),
  food_beef: blob("#b04a4a", 93),
  food_cooked_beef: blob("#7d4a2d", 94),
  food_pork: blob("#e08a8a", 95),
  food_cooked_pork: blob("#a05a3a", 96),
  food_chicken: blob("#e8c8b0", 97),
  food_cooked_chicken: blob("#b57a3a", 98),
  food_mutton: blob("#c06a5a", 99),
  food_cooked_mutton: blob("#8a4a30", 100),
  food_rabbit: blob("#d8a088", 101),
  food_cooked_rabbit: blob("#9a6238", 102),
  food_flesh: blob("#7a7a3a", 103),
  food_fish: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#7aa8c9"; c.fillRect(x + 5, y + 11, 17, 10); c.beginPath(); c.moveTo(x + 22, y + 16); c.lineTo(x + 29, y + 9); c.lineTo(x + 29, y + 23); c.closePath(); c.fill(); c.fillStyle = "#1d2733"; c.fillRect(x + 8, y + 14, 3, 3); },
  food_cooked_fish: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#c98a4a"; c.fillRect(x + 5, y + 11, 17, 10); c.beginPath(); c.moveTo(x + 22, y + 16); c.lineTo(x + 29, y + 9); c.lineTo(x + 29, y + 23); c.closePath(); c.fill(); c.fillStyle = "#1d2733"; c.fillRect(x + 8, y + 14, 3, 3); },
  food_bread: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#d9a44d"; c.fillRect(x + 5, y + 12, 22, 12); c.fillRect(x + 8, y + 8, 16, 5); c.fillStyle = "#b57a3a"; c.fillRect(x + 10, y + 10, 3, 4); c.fillRect(x + 17, y + 10, 3, 4); },
  food_cake: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#8a5a2b"; c.fillRect(x + 4, y + 16, 24, 10); c.fillStyle = "#f2e3c8"; c.fillRect(x + 4, y + 11, 24, 6); c.fillStyle = "#d42b2b"; c.fillRect(x + 9, y + 8, 4, 4); c.fillRect(x + 19, y + 8, 4, 4); },
  food_cookies: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#b57a3a"; c.beginPath(); c.arc(x + 12, y + 14, 8, 0, 7); c.arc(x + 21, y + 20, 8, 0, 7); c.fill(); c.fillStyle = "#4c2c14"; c.fillRect(x + 10, y + 12, 3, 3); c.fillRect(x + 20, y + 18, 3, 3); },
  food_stew: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#8a8a8a"; c.fillRect(x + 5, y + 13, 22, 12); c.fillStyle = "#a05a2a"; c.fillRect(x + 7, y + 11, 18, 5); c.fillStyle = "#e8c95a"; c.fillRect(x + 11, y + 12, 4, 3); c.fillRect(x + 19, y + 12, 4, 3); },
  food_egg: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#f5efdd"; c.beginPath(); c.ellipse(x + 16, y + 17, 8, 10, 0, 0, 7); c.fill(); },
  bone: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#efe9d8"; c.save(); c.translate(x + 16, y + 16); c.rotate(Math.PI / 4); c.fillRect(-2, -10, 5, 20); c.fillRect(-5, -13, 6, 6); c.fillRect(1, -13, 6, 6); c.fillRect(-5, 7, 6, 6); c.fillRect(1, 7, 6, 6); c.restore(); },
  string: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.strokeStyle = "#d8d8d8"; c.lineWidth = 2; c.beginPath(); c.arc(x + 16, y + 16, 9, 0, 7); c.stroke(); c.beginPath(); c.arc(x + 16, y + 16, 4, 0, 7); c.stroke(); },
  feather: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#f5f5f5"; c.save(); c.translate(x + 16, y + 16); c.rotate(0.6); c.fillRect(-3, -13, 7, 22); c.restore(); c.strokeStyle = "#c9c9c9"; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 10, y + 26); c.lineTo(x + 22, y + 6); c.stroke(); },
  leather: blob("#a05a30", 104),
  wheat: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.strokeStyle = "#d9b23d"; c.lineWidth = 2; for (const rx of [9, 16, 23]) { c.beginPath(); c.moveTo(x + rx, y + 28); c.lineTo(x + rx, y + 10); c.stroke(); c.fillStyle = "#e8c95a"; c.fillRect(x + rx - 2, y + 5, 5, 8); } },
  seeds: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); dots(c, x, y, "#7fae3f", 105, 8, 4); },
  bucket: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#c9c9c9"; c.beginPath(); c.moveTo(x + 7, y + 10); c.lineTo(x + 25, y + 10); c.lineTo(x + 22, y + 26); c.lineTo(x + 10, y + 26); c.closePath(); c.fill(); },
  bucket_water: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#c9c9c9"; c.beginPath(); c.moveTo(x + 7, y + 10); c.lineTo(x + 25, y + 10); c.lineTo(x + 22, y + 26); c.lineTo(x + 10, y + 26); c.closePath(); c.fill(); c.fillStyle = "#3f76e4"; c.fillRect(x + 8, y + 10, 16, 4); },
  boat: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#a07c48"; c.beginPath(); c.moveTo(x + 3, y + 14); c.lineTo(x + 29, y + 14); c.lineTo(x + 24, y + 24); c.lineTo(x + 8, y + 24); c.closePath(); c.fill(); c.fillStyle = "#8a5a2b"; c.fillRect(x + 14, y + 6, 3, 9); },
  map: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#e8dcb0"; c.fillRect(x + 5, y + 5, 22, 22); c.strokeStyle = "#58b02c"; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 8, y + 20); c.lineTo(x + 14, y + 12); c.lineTo(x + 20, y + 17); c.lineTo(x + 25, y + 10); c.stroke(); c.fillStyle = "#d42b2b"; c.fillRect(x + 22, y + 20, 4, 4); },
  stand: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#a07c48"; c.fillRect(x + 14, y + 5, 4, 18); c.fillRect(x + 6, y + 9, 20, 3); c.fillRect(x + 7, y + 25, 18, 3); },
} satisfies Record<string, Painter>);

Object.assign(painters, {
  // Wheat growth stages: sprouts → green stalks → tall green → ripe gold.
  sprite_wheat_0: (c: Ctx, x: number, y: number) => {
    c.clearRect(x, y, TILE, TILE);
    c.strokeStyle = "#5da23c"; c.lineWidth = 2;
    for (const rx of [9, 16, 23]) { c.beginPath(); c.moveTo(x + rx, y + 31); c.lineTo(x + rx, y + 24); c.stroke(); c.fillStyle = "#7fae3f"; c.fillRect(x + rx - 3, y + 21, 6, 3); }
  },
  sprite_wheat_1: (c: Ctx, x: number, y: number) => {
    c.clearRect(x, y, TILE, TILE);
    c.strokeStyle = "#5d9440"; c.lineWidth = 2;
    for (const rx of [9, 16, 23]) { c.beginPath(); c.moveTo(x + rx, y + 31); c.lineTo(x + rx, y + 15); c.stroke(); c.fillStyle = "#7fae3f"; c.fillRect(x + rx - 3, y + 16, 3, 6); c.fillRect(x + rx + 1, y + 13, 3, 6); }
  },
  sprite_wheat_2: (c: Ctx, x: number, y: number) => {
    c.clearRect(x, y, TILE, TILE);
    c.strokeStyle = "#8a9a3a"; c.lineWidth = 2;
    for (const rx of [9, 16, 23]) { c.beginPath(); c.moveTo(x + rx, y + 31); c.lineTo(x + rx, y + 9); c.stroke(); c.fillStyle = "#b5bd55"; c.fillRect(x + rx - 2, y + 6, 5, 7); }
  },
  sprite_wheat_3: (c: Ctx, x: number, y: number) => {
    c.clearRect(x, y, TILE, TILE);
    c.strokeStyle = "#b8932f"; c.lineWidth = 2;
    for (const rx of [8, 15, 22]) {
      c.beginPath(); c.moveTo(x + rx, y + 31); c.lineTo(x + rx, y + 10); c.stroke();
      c.fillStyle = "#e8c95a";
      for (let g = 0; g < 3; g++) { c.fillRect(x + rx - 3, y + 4 + g * 5, 3, 4); c.fillRect(x + rx + 1, y + 4 + g * 5, 3, 4); }
    }
  },
  gem_lapis: gemIcon("#2b4fc0"),
  gunpowder: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); dots(c, x, y, "#5a5a5a", 330, 14, 4); dots(c, x, y, "#8a8a8a", 331, 7, 3); },
  book: (c: Ctx, x: number, y: number) => {
    c.clearRect(x, y, TILE, TILE);
    c.fillStyle = "#8a4a2a"; c.fillRect(x + 7, y + 5, 18, 22);
    c.fillStyle = "#f2ede2"; c.fillRect(x + 10, y + 7, 13, 18);
    c.fillStyle = "#8a4a2a"; c.fillRect(x + 15, y + 7, 2, 18);
    c.fillStyle = "#c9b458"; c.fillRect(x + 7, y + 5, 3, 22);
  },
  rod: (c: Ctx, x: number, y: number) => {
    c.clearRect(x, y, TILE, TILE);
    c.strokeStyle = "#8a5a2b"; c.lineWidth = 3;
    c.beginPath(); c.moveTo(x + 6, y + 27); c.lineTo(x + 26, y + 5); c.stroke();
    c.strokeStyle = "#e8e8e8"; c.lineWidth = 1;
    c.beginPath(); c.moveTo(x + 26, y + 5); c.lineTo(x + 26, y + 20); c.stroke();
    c.fillStyle = "#d84a4a"; c.fillRect(x + 24, y + 20, 4, 5);
  },
} satisfies Record<string, Painter>);

// ---- Painters for the expanded catalogue (stations, redstone, crops, mod content) ----
function cropSprite(top: string, fruit: string, stage: number): Painter {
  return (c, x, y) => {
    c.clearRect(x, y, TILE, TILE);
    const h = [10, 17, 24, 30][stage]!;
    c.strokeStyle = "#4c7a2e"; c.lineWidth = 2;
    for (const rx of [9, 16, 23]) {
      c.beginPath(); c.moveTo(x + rx, y + 31); c.lineTo(x + rx, y + 31 - h); c.stroke();
      c.fillStyle = top;
      c.fillRect(x + rx - 3, y + 28 - h, 7, 4);
      if (stage >= 2) c.fillRect(x + rx - 4, y + 32 - h, 4, 6);
      if (stage >= 3) { c.fillStyle = fruit; c.fillRect(x + rx - 2, y + 24 - h, 5, 6); }
    }
  };
}
function tntPaint(top: string, side: string, label: string): { top: Painter; side: Painter } {
  return {
    top: (c, x, y) => { base(c, x, y, top, 401, 6); c.fillStyle = "#3a3a3a"; c.fillRect(x + 12, y + 12, 8, 8); c.strokeStyle = "rgba(0,0,0,0.4)"; c.lineWidth = 2; c.strokeRect(x + 2, y + 2, 28, 28); },
    side: (c, x, y) => {
      base(c, x, y, side, 402, 6);
      c.fillStyle = "#f2ede2"; c.fillRect(x, y + 11, TILE, 10);
      c.fillStyle = "#1d2733"; c.font = "bold 9px monospace"; c.textAlign = "center";
      c.fillText(label, x + 16, y + 19);
    },
  };
}
const tntBig = tntPaint("#b03030", "#b03030", "BIG");
const tntFire = tntPaint("#e06a1e", "#e06a1e", "FIRE");
const tntWater = tntPaint("#2a7ae0", "#2a7ae0", "H2O");
const tntCluster = tntPaint("#7a4ae0", "#7a4ae0", "CLSTR");
const tntArrow = tntPaint("#4a7a2a", "#4a7a2a", "ARROW");
Object.assign(painters, {
  barrel_top: (c: Ctx, x: number, y: number) => { planks(c, x, y, "#7d5c30", 410); c.strokeStyle = "#4c3517"; c.lineWidth = 3; c.strokeRect(x + 3, y + 3, 26, 26); },
  barrel_side: (c: Ctx, x: number, y: number) => { planks(c, x, y, "#8a6238", 411); c.fillStyle = "#5a5a5a"; c.fillRect(x, y + 5, TILE, 3); c.fillRect(x, y + 24, TILE, 3); },
  blast_top: (c: Ctx, x: number, y: number) => { base(c, x, y, "#5a5a5a", 412, 7); c.fillStyle = "#3a3a3a"; c.fillRect(x + 8, y + 8, 16, 16); },
  blast_side: (c: Ctx, x: number, y: number) => { base(c, x, y, "#5f5f5f", 413, 7); c.fillStyle = "#2b2b2b"; c.fillRect(x + 7, y + 10, 18, 15); c.fillStyle = "#f58a3d"; c.fillRect(x + 11, y + 18, 10, 6); c.fillStyle = "#8a8a8a"; c.fillRect(x + 4, y + 3, 24, 4); },
  smoker_top: (c: Ctx, x: number, y: number) => { planks(c, x, y, "#6e5133", 414); c.fillStyle = "#3a3a3a"; c.fillRect(x + 10, y + 4, 12, 6); },
  smoker_side: (c: Ctx, x: number, y: number) => { base(c, x, y, "#7a6248", 415, 8); c.fillStyle = "#2b2b2b"; c.fillRect(x + 9, y + 13, 14, 12); c.fillStyle = "#f58a3d"; c.fillRect(x + 12, y + 19, 8, 5); },
  cutter_top: (c: Ctx, x: number, y: number) => { base(c, x, y, "#8a8a8a", 416, 6); c.fillStyle = "#c9c9c9"; c.beginPath(); c.arc(x + 16, y + 16, 9, 0, 7); c.fill(); c.fillStyle = "#5a5a5a"; c.beginPath(); c.arc(x + 16, y + 16, 3, 0, 7); c.fill(); },
  cutter_side: (c: Ctx, x: number, y: number) => { base(c, x, y, "#7d7d7d", 417, 7); c.fillStyle = "#5a5a5a"; c.fillRect(x, y + 22, TILE, 10); },
  anvil_top: (c: Ctx, x: number, y: number) => { base(c, x, y, "#4a4a4a", 418, 5); c.fillStyle = "#6a6a6a"; c.fillRect(x + 4, y + 10, 24, 12); },
  anvil_side: (c: Ctx, x: number, y: number) => { base(c, x, y, "#454545", 419, 5); c.fillStyle = "#5f5f5f"; c.fillRect(x + 2, y + 4, 28, 8); c.fillRect(x + 11, y + 12, 10, 9); c.fillRect(x + 6, y + 21, 20, 8); },
  grind_top: (c: Ctx, x: number, y: number) => { base(c, x, y, "#9a9a9a", 420, 6); c.fillStyle = "#c9c9c9"; c.beginPath(); c.arc(x + 16, y + 16, 10, 0, 7); c.fill(); },
  grind_side: (c: Ctx, x: number, y: number) => { base(c, x, y, "#8a8a8a", 421, 6); c.fillStyle = "#c9c9c9"; c.beginPath(); c.arc(x + 16, y + 12, 9, 0, 7); c.fill(); c.fillStyle = "#6e5133"; c.fillRect(x + 3, y + 20, 5, 12); c.fillRect(x + 24, y + 20, 5, 12); },
  compost_top: (c: Ctx, x: number, y: number) => { base(c, x, y, "#5e4020", 422, 10); dots(c, x, y, "#7fae3f", 423, 6, 4); dots(c, x, y, "#a05a30", 424, 5, 4); },
  compost_side: (c: Ctx, x: number, y: number) => { planks(c, x, y, "#6e5133", 425); c.fillStyle = "rgba(0,0,0,0.3)"; for (const ry of [6, 15, 24]) c.fillRect(x, y + ry, TILE, 3); },
  copper_ore: (c: Ctx, x: number, y: number) => ore(c, x, y, "#e07a4a", 426),
  copper_block: (c: Ctx, x: number, y: number) => { base(c, x, y, "#e07a4a", 427, 5); c.strokeStyle = "#b85a2e"; c.lineWidth = 2; c.strokeRect(x + 3, y + 3, 26, 26); },
  iron_bars: (c: Ctx, x: number, y: number) => { base(c, x, y, "#6a6a6a", 428, 6); c.fillStyle = "#d8d8d8"; for (const bx of [4, 13, 22]) c.fillRect(x + bx, y, 4, TILE); c.fillRect(x, y + 6, TILE, 3); c.fillRect(x, y + 23, TILE, 3); },
  button: (c: Ctx, x: number, y: number) => { base(c, x, y, "#7d7d7d", 429, 6); c.fillStyle = "#9a9a9a"; c.fillRect(x + 10, y + 11, 12, 10); },
  button_on: (c: Ctx, x: number, y: number) => { base(c, x, y, "#7d7d7d", 430, 6); c.fillStyle = "#e03232"; c.fillRect(x + 10, y + 13, 12, 6); },
  plate: (c: Ctx, x: number, y: number) => { base(c, x, y, "#9a9a9a", 431, 5); c.strokeStyle = "#6a6a6a"; c.lineWidth = 2; c.strokeRect(x + 3, y + 3, 26, 26); },
  plate_on: (c: Ctx, x: number, y: number) => { base(c, x, y, "#8a8a8a", 432, 5); c.fillStyle = "#e03232"; c.fillRect(x + 6, y + 6, 20, 20); },
  repeater: (c: Ctx, x: number, y: number) => { base(c, x, y, "#8a8a8a", 433, 5); c.fillStyle = "#e03232"; c.fillRect(x + 14, y + 4, 4, 24); c.fillStyle = "#5a3a2a"; c.fillRect(x + 6, y + 6, 6, 6); c.fillRect(x + 20, y + 20, 6, 6); },
  repeater_on: (c: Ctx, x: number, y: number) => { base(c, x, y, "#8a8a8a", 434, 5); c.fillStyle = "#ff5a4a"; c.fillRect(x + 14, y + 4, 4, 24); dots(c, x, y, "#ffb0a0", 435, 5, 3); },
  comparator: (c: Ctx, x: number, y: number) => { base(c, x, y, "#9a9a9a", 436, 5); c.fillStyle = "#e03232"; c.fillRect(x + 14, y + 6, 4, 20); c.fillStyle = "#c9c9c9"; c.fillRect(x + 5, y + 5, 5, 5); c.fillRect(x + 22, y + 5, 5, 5); c.fillRect(x + 13, y + 22, 6, 6); },
  observer_side: (c: Ctx, x: number, y: number) => { base(c, x, y, "#6a6a6a", 437, 6); c.fillStyle = "#3a3a3a"; c.fillRect(x + 8, y + 10, 6, 6); c.fillRect(x + 18, y + 10, 6, 6); c.fillRect(x + 11, y + 22, 10, 3); },
  observer_on: (c: Ctx, x: number, y: number) => { base(c, x, y, "#7a5a5a", 438, 6); c.fillStyle = "#ff5a4a"; c.fillRect(x + 8, y + 10, 6, 6); c.fillRect(x + 18, y + 10, 6, 6); c.fillRect(x + 11, y + 22, 10, 3); },
  sticky_top: (c: Ctx, x: number, y: number) => { planks(c, x, y, "#a07c48", 439); c.fillStyle = "#7ed957"; c.fillRect(x + 8, y + 8, 16, 16); c.strokeStyle = "#5a5a5a"; c.lineWidth = 3; c.strokeRect(x + 1, y + 1, 30, 30); },
  sticky_side: (c: Ctx, x: number, y: number) => { base(c, x, y, "#7d7d7d", 440, 8); c.fillStyle = "#7ed957"; c.fillRect(x, y, TILE, 9); c.fillStyle = "#5a5a5a"; c.fillRect(x, y + 9, TILE, 3); },
  dispenser_top: (c: Ctx, x: number, y: number) => { base(c, x, y, "#6a6a6a", 441, 7); c.strokeStyle = "rgba(0,0,0,0.3)"; c.strokeRect(x + 2, y + 2, 28, 28); },
  dispenser_side: (c: Ctx, x: number, y: number) => { base(c, x, y, "#6f6f6f", 442, 7); c.fillStyle = "#2b2b2b"; c.beginPath(); c.arc(x + 16, y + 16, 7, 0, 7); c.fill(); c.fillStyle = "#4a4a4a"; c.beginPath(); c.arc(x + 16, y + 16, 4, 0, 7); c.fill(); },
  dropper_top: (c: Ctx, x: number, y: number) => { base(c, x, y, "#7a7a7a", 443, 7); c.strokeStyle = "rgba(0,0,0,0.3)"; c.strokeRect(x + 2, y + 2, 28, 28); },
  dropper_side: (c: Ctx, x: number, y: number) => { base(c, x, y, "#7d7d7d", 444, 7); c.fillStyle = "#2b2b2b"; c.fillRect(x + 9, y + 9, 14, 14); },
  hopper_top: (c: Ctx, x: number, y: number) => { base(c, x, y, "#5a5a5a", 445, 6); c.fillStyle = "#2b2b2b"; c.fillRect(x + 5, y + 5, 22, 22); },
  hopper_side: (c: Ctx, x: number, y: number) => { base(c, x, y, "#5f5f5f", 446, 6); c.fillStyle = "#3a3a3a"; c.beginPath(); c.moveTo(x + 4, y + 4); c.lineTo(x + 28, y + 4); c.lineTo(x + 19, y + 20); c.lineTo(x + 13, y + 20); c.closePath(); c.fill(); c.fillRect(x + 13, y + 20, 6, 9); },
  note_top: (c: Ctx, x: number, y: number) => { planks(c, x, y, "#6e4520", 447); c.fillStyle = "#e8dcb0"; c.fillRect(x + 13, y + 8, 6, 10); c.fillRect(x + 18, y + 6, 3, 4); },
  note_side: (c: Ctx, x: number, y: number) => { planks(c, x, y, "#6e4520", 448); c.strokeStyle = "#3f2a12"; c.lineWidth = 2; c.strokeRect(x + 5, y + 5, 22, 22); },
  rail: (c: Ctx, x: number, y: number) => { base(c, x, y, "#8a8378", 449, 10); c.fillStyle = "#6e5133"; for (const ry of [3, 13, 23]) c.fillRect(x, y + ry, TILE, 4); c.fillStyle = "#c9c9c9"; c.fillRect(x + 5, y, 4, TILE); c.fillRect(x + 23, y, 4, TILE); },
  praill: (c: Ctx, x: number, y: number) => { base(c, x, y, "#8a6a3a", 450, 10); c.fillStyle = "#5e4020"; for (const ry of [3, 13, 23]) c.fillRect(x, y + ry, TILE, 4); c.fillStyle = "#f5d13d"; c.fillRect(x + 5, y, 4, TILE); c.fillRect(x + 23, y, 4, TILE); },
  melon_top: (c: Ctx, x: number, y: number) => { base(c, x, y, "#7ab648", 451, 8); c.fillStyle = "#5d9440"; c.fillRect(x + 14, y + 2, 4, 5); },
  melon_side: (c: Ctx, x: number, y: number) => { base(c, x, y, "#7ab648", 452, 8); c.fillStyle = "#5d9440"; for (const sx of [5, 14, 23]) c.fillRect(x + sx, y, 4, TILE); c.fillStyle = "#93cc63"; c.fillRect(x + 9, y, 3, TILE); c.fillRect(x + 19, y, 3, TILE); },
  pumpkin_top: (c: Ctx, x: number, y: number) => { base(c, x, y, "#d88a1e", 453, 8); c.fillStyle = "#6e7a2a"; c.fillRect(x + 13, y + 3, 6, 6); },
  pumpkin_side: (c: Ctx, x: number, y: number) => { base(c, x, y, "#d88a1e", 454, 8); c.fillStyle = "#b86e14"; for (const sx of [6, 15, 24]) c.fillRect(x + sx, y, 3, TILE); },
  pumpkin_face: (c: Ctx, x: number, y: number) => { base(c, x, y, "#d88a1e", 455, 8); c.fillStyle = "#3a2a10"; c.fillRect(x + 6, y + 9, 6, 6); c.fillRect(x + 20, y + 9, 6, 6); c.fillRect(x + 8, y + 21, 16, 4); c.fillRect(x + 13, y + 18, 6, 3); },
  jack_face: (c: Ctx, x: number, y: number) => { base(c, x, y, "#d88a1e", 456, 8); c.fillStyle = "#ffd76a"; c.fillRect(x + 6, y + 9, 6, 6); c.fillRect(x + 20, y + 9, 6, 6); c.fillRect(x + 8, y + 21, 16, 4); c.fillStyle = "#fff0b0"; c.fillRect(x + 14, y + 14, 4, 4); },
  sugar_cane: (c: Ctx, x: number, y: number) => { base(c, x, y, "#8ac96a", 457, 8); c.fillStyle = "#6aa84e"; c.fillRect(x + 7, y, 4, TILE); c.fillRect(x + 20, y, 4, TILE); c.fillStyle = "#b5e39a"; c.fillRect(x + 7, y + 10, 4, 3); c.fillRect(x + 20, y + 22, 4, 3); },
  cactus_top: (c: Ctx, x: number, y: number) => { base(c, x, y, "#2e7d32", 458, 8); c.fillStyle = "#4cae50"; c.fillRect(x + 8, y + 8, 16, 16); },
  cactus_side: (c: Ctx, x: number, y: number) => { base(c, x, y, "#2e7d32", 459, 8); c.fillStyle = "#4cae50"; c.fillRect(x + 5, y, 3, TILE); c.fillRect(x + 24, y, 3, TILE); dots(c, x, y, "#cfe8cf", 460, 7, 2); },
  tin_ore: (c: Ctx, x: number, y: number) => ore(c, x, y, "#c9d4d8", 461),
  silver_ore: (c: Ctx, x: number, y: number) => ore(c, x, y, "#eef2f5", 462),
  ruby_ore: (c: Ctx, x: number, y: number) => ore(c, x, y, "#e02a4a", 463),
  sapphire_ore: (c: Ctx, x: number, y: number) => ore(c, x, y, "#2a5ae0", 464),
  amethyst_ore: (c: Ctx, x: number, y: number) => ore(c, x, y, "#a06ae0", 465),
  titanium_ore: (c: Ctx, x: number, y: number) => ore(c, x, y, "#aab4c8", 466),
  titanium_block: (c: Ctx, x: number, y: number) => { base(c, x, y, "#8a94a8", 467, 5); c.strokeStyle = "#626c80"; c.lineWidth = 2; c.strokeRect(x + 3, y + 3, 26, 26); },
  tntbig_top: tntBig.top, tntbig_side: tntBig.side,
  tntfire_top: tntFire.top, tntfire_side: tntFire.side,
  tntwater_top: tntWater.top, tntwater_side: tntWater.side,
  tntcluster_top: tntCluster.top, tntcluster_side: tntCluster.side,
  tntarrow_top: tntArrow.top, tntarrow_side: tntArrow.side,
  lucky: (c: Ctx, x: number, y: number) => { base(c, x, y, "#f5d13d", 470, 5); c.fillStyle = "#1d2733"; c.font = "bold 22px monospace"; c.textAlign = "center"; c.fillText("?", x + 16, y + 24); c.strokeStyle = "#c9a227"; c.lineWidth = 3; c.strokeRect(x + 1, y + 1, 30, 30); },
  solar_top: (c: Ctx, x: number, y: number) => { base(c, x, y, "#2a4a8a", 471, 4); c.strokeStyle = "#7ab0e8"; c.lineWidth = 2; c.strokeRect(x + 4, y + 4, 24, 24); c.beginPath(); c.moveTo(x + 16, y + 4); c.lineTo(x + 16, y + 28); c.moveTo(x + 4, y + 16); c.lineTo(x + 28, y + 16); c.stroke(); },
  solar_side: (c: Ctx, x: number, y: number) => { base(c, x, y, "#5a5a5a", 472, 6); c.fillStyle = "#2a4a8a"; c.fillRect(x, y, TILE, 8); },
  linked_top: (c: Ctx, x: number, y: number) => { planks(c, x, y, "#5a2d8e", 473); c.fillStyle = "#2fa88a"; c.fillRect(x + 13, y + 10, 6, 8); },
  linked_side: (c: Ctx, x: number, y: number) => { planks(c, x, y, "#6a3aa0", 474); c.fillStyle = "rgba(0,0,0,0.3)"; c.fillRect(x, y + 10, TILE, 2); c.fillStyle = "#2fa88a"; c.fillRect(x + 13, y + 11, 6, 9); },
  ender_top: (c: Ctx, x: number, y: number) => { base(c, x, y, "#17102a", 475, 5); c.strokeStyle = "#3d2a6e"; c.lineWidth = 2; c.strokeRect(x + 2, y + 2, 28, 28); c.fillStyle = "#2fa88a"; c.fillRect(x + 13, y + 11, 6, 10); c.fillStyle = "#0b3d33"; c.fillRect(x + 15, y + 14, 2, 4); },
  ender_side: (c: Ctx, x: number, y: number) => { base(c, x, y, "#1d1430", 476, 5); c.fillStyle = "rgba(0,0,0,0.45)"; c.fillRect(x, y + 10, TILE, 2); c.fillStyle = "#c9a227"; c.fillRect(x + 13, y + 11, 6, 5); c.fillStyle = "#2fa88a"; c.fillRect(x + 14, y + 20, 4, 4); },
  cake_top: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#f7f0e0"; c.fillRect(x + 2, y + 2, 28, 28); c.fillStyle = "#e8d9b8"; c.fillRect(x + 2, y + 26, 28, 4); c.fillStyle = "#d42b2b"; c.fillRect(x + 7, y + 7, 5, 5); c.fillRect(x + 20, y + 6, 5, 5); c.fillRect(x + 13, y + 14, 5, 5); c.fillRect(x + 6, y + 19, 5, 5); c.fillRect(x + 21, y + 20, 5, 5); },
  cake_side: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#8a5a2b"; c.fillRect(x + 2, y + 14, 28, 16); c.fillStyle = "#a06a35"; c.fillRect(x + 2, y + 20, 28, 3); c.fillStyle = "#f7f0e0"; c.fillRect(x + 2, y + 2, 28, 12); c.fillRect(x + 5, y + 14, 4, 4); c.fillRect(x + 14, y + 14, 4, 4); c.fillRect(x + 23, y + 14, 4, 4); c.fillStyle = "#d42b2b"; c.fillRect(x + 8, y + 5, 4, 4); c.fillRect(x + 19, y + 5, 4, 4); },
  sprite_carrot_0: cropSprite("#5da23c", "#e07a2a", 0), sprite_carrot_1: cropSprite("#5da23c", "#e07a2a", 1), sprite_carrot_2: cropSprite("#5da23c", "#e07a2a", 2), sprite_carrot_3: cropSprite("#5da23c", "#e07a2a", 3),
  sprite_potato_0: cropSprite("#6a9a4a", "#c9a86a", 0), sprite_potato_1: cropSprite("#6a9a4a", "#c9a86a", 1), sprite_potato_2: cropSprite("#6a9a4a", "#c9a86a", 2), sprite_potato_3: cropSprite("#6a9a4a", "#c9a86a", 3),
  sprite_beet_0: cropSprite("#7a3a5a", "#a02848", 0), sprite_beet_1: cropSprite("#7a3a5a", "#a02848", 1), sprite_beet_2: cropSprite("#7a3a5a", "#a02848", 2), sprite_beet_3: cropSprite("#7a3a5a", "#a02848", 3),
  sprite_corn_0: cropSprite("#5da23c", "#f2c230", 0), sprite_corn_1: cropSprite("#5da23c", "#f2c230", 1), sprite_corn_2: cropSprite("#5da23c", "#f2c230", 2), sprite_corn_3: cropSprite("#5da23c", "#f2c230", 3),
  sprite_stem_0: cropSprite("#8a9a3a", "#7ab648", 0), sprite_stem_1: cropSprite("#8a9a3a", "#7ab648", 1), sprite_stem_2: cropSprite("#8a9a3a", "#7ab648", 2),
  // Item icons
  gun_pistol: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#4a4a4a"; c.fillRect(x + 6, y + 10, 20, 7); c.fillRect(x + 8, y + 17, 6, 10); c.fillStyle = "#2b2b2b"; c.fillRect(x + 22, y + 8, 5, 4); },
  gun_rifle: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#3a3a3a"; c.fillRect(x + 2, y + 12, 28, 5); c.fillStyle = "#6e5133"; c.fillRect(x + 4, y + 17, 9, 6); c.fillRect(x + 18, y + 17, 5, 8); c.fillStyle = "#2b2b2b"; c.fillRect(x + 14, y + 8, 3, 4); },
  gun_shotgun: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#4a4a4a"; c.fillRect(x + 2, y + 11, 28, 4); c.fillRect(x + 2, y + 16, 28, 3); c.fillStyle = "#6e5133"; c.fillRect(x + 5, y + 19, 10, 6); c.fillRect(x + 20, y + 19, 6, 8); },
  gun_sniper: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#2e3a46"; c.fillRect(x + 1, y + 13, 30, 4); c.fillStyle = "#1d2733"; c.fillRect(x + 10, y + 7, 10, 5); c.fillStyle = "#7ec8f7"; c.fillRect(x + 13, y + 8, 4, 3); c.fillStyle = "#2e3a46"; c.fillRect(x + 20, y + 17, 5, 8); },
  ammo_bullet: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#d8a028"; c.fillRect(x + 12, y + 16, 8, 11); c.fillStyle = "#b87333"; c.beginPath(); c.moveTo(x + 12, y + 16); c.lineTo(x + 16, y + 5); c.lineTo(x + 20, y + 16); c.closePath(); c.fill(); },
  ammo_shell: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#c02727"; c.fillRect(x + 11, y + 10, 10, 13); c.fillStyle = "#d8a028"; c.fillRect(x + 11, y + 23, 10, 5); },
  ammo_heavy: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#8a8a8a"; c.fillRect(x + 11, y + 15, 10, 13); c.fillStyle = "#5a5a5a"; c.beginPath(); c.moveTo(x + 11, y + 15); c.lineTo(x + 16, y + 4); c.lineTo(x + 21, y + 15); c.closePath(); c.fill(); },
  raw_tin: blob("#c9d4d8", 480), raw_silver: blob("#e8ecef", 481), raw_titanium: blob("#8a94a8", 482), raw_copper: blob("#e07a4a", 483),
  ingot_tin: ingotIcon("#c9d4d8"), ingot_silver: ingotIcon("#eef2f5"), ingot_titanium: ingotIcon("#8a94a8"), ingot_copper: ingotIcon("#e07a4a"),
  gem_ruby: gemIcon("#e02a4a"), gem_sapphire: gemIcon("#2a5ae0"), gem_amethyst: gemIcon("#a06ae0"),
  food_carrot: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#e07a2a"; c.beginPath(); c.moveTo(x + 10, y + 10); c.lineTo(x + 20, y + 10); c.lineTo(x + 15, y + 28); c.closePath(); c.fill(); c.fillStyle = "#4c8a2e"; c.fillRect(x + 12, y + 4, 3, 7); c.fillRect(x + 17, y + 4, 3, 7); },
  food_gcarrot: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#f5d13d"; c.beginPath(); c.moveTo(x + 10, y + 10); c.lineTo(x + 20, y + 10); c.lineTo(x + 15, y + 28); c.closePath(); c.fill(); c.fillStyle = "#4c8a2e"; c.fillRect(x + 13, y + 4, 4, 7); },
  food_potato: blob("#c9a86a", 484), food_bpotato: blob("#a87f3f", 485), food_beet: blob("#a02848", 486),
  food_melon: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#7ab648"; c.beginPath(); c.moveTo(x + 5, y + 10); c.quadraticCurveTo(x + 16, y + 26, x + 27, y + 10); c.closePath(); c.fill(); c.fillStyle = "#e84a6a"; c.beginPath(); c.moveTo(x + 7, y + 11); c.quadraticCurveTo(x + 16, y + 23, x + 25, y + 11); c.closePath(); c.fill(); c.fillStyle = "#1d2733"; c.fillRect(x + 13, y + 15, 2, 3); c.fillRect(x + 18, y + 15, 2, 3); },
  food_pie: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#d88a1e"; c.beginPath(); c.arc(x + 16, y + 17, 11, 0, 7); c.fill(); c.fillStyle = "#b86e14"; c.fillRect(x + 8, y + 15, 16, 3); c.fillRect(x + 14, y + 9, 3, 16); },
  food_apple: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#d42b2b"; c.beginPath(); c.arc(x + 12, y + 18, 7, 0, 7); c.arc(x + 20, y + 18, 7, 0, 7); c.fill(); c.fillStyle = "#6b4f2a"; c.fillRect(x + 15, y + 6, 3, 6); c.fillStyle = "#4c8a2e"; c.fillRect(x + 18, y + 6, 7, 4); },
  food_gapple: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#f5d13d"; c.beginPath(); c.arc(x + 12, y + 18, 7, 0, 7); c.arc(x + 20, y + 18, 7, 0, 7); c.fill(); c.fillStyle = "#6b4f2a"; c.fillRect(x + 15, y + 6, 3, 6); c.fillStyle = "#fff0b0"; c.fillRect(x + 9, y + 13, 4, 4); },
  food_corn: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#f2c230"; c.fillRect(x + 11, y + 6, 10, 20); dots(c, x + 0, y + 0, "#d8a028", 487, 8, 2); c.fillStyle = "#4c8a2e"; c.fillRect(x + 8, y + 22, 5, 7); c.fillRect(x + 19, y + 22, 5, 7); },
  seeds_beet: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); dots(c, x, y, "#a02848", 488, 8, 4); },
  compass: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#d8a028"; c.beginPath(); c.arc(x + 16, y + 16, 12, 0, 7); c.fill(); c.fillStyle = "#f2ede2"; c.beginPath(); c.arc(x + 16, y + 16, 9, 0, 7); c.fill(); c.fillStyle = "#c02727"; c.beginPath(); c.moveTo(x + 16, y + 8); c.lineTo(x + 19, y + 16); c.lineTo(x + 13, y + 16); c.closePath(); c.fill(); c.fillStyle = "#3a3a3a"; c.beginPath(); c.moveTo(x + 16, y + 24); c.lineTo(x + 19, y + 16); c.lineTo(x + 13, y + 16); c.closePath(); c.fill(); },
  clock: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#d8a028"; c.beginPath(); c.arc(x + 16, y + 16, 12, 0, 7); c.fill(); c.fillStyle = "#f2ede2"; c.beginPath(); c.arc(x + 16, y + 16, 9, 0, 7); c.fill(); c.strokeStyle = "#1d2733"; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 16, y + 16); c.lineTo(x + 16, y + 10); c.moveTo(x + 16, y + 16); c.lineTo(x + 21, y + 18); c.stroke(); },
  lead: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.strokeStyle = "#c9b458"; c.lineWidth = 3; c.beginPath(); c.arc(x + 14, y + 13, 7, 0, 7); c.stroke(); c.beginPath(); c.moveTo(x + 19, y + 18); c.lineTo(x + 25, y + 27); c.stroke(); },
  saddle: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#a05a30"; c.fillRect(x + 6, y + 12, 20, 8); c.fillStyle = "#7d4520"; c.fillRect(x + 12, y + 8, 8, 5); c.fillStyle = "#c9c9c9"; c.fillRect(x + 7, y + 20, 4, 6); c.fillRect(x + 21, y + 20, 4, 6); },
  nametag: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#e8dcb0"; c.fillRect(x + 7, y + 11, 18, 11); c.strokeStyle = "#8a7a4a"; c.lineWidth = 2; c.strokeRect(x + 7, y + 11, 18, 11); c.fillStyle = "#8a7a4a"; c.fillRect(x + 10, y + 15, 12, 2); c.fillRect(x + 10, y + 18, 8, 2); },
  minecart: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#8a8a8a"; c.beginPath(); c.moveTo(x + 5, y + 10); c.lineTo(x + 27, y + 10); c.lineTo(x + 23, y + 22); c.lineTo(x + 9, y + 22); c.closePath(); c.fill(); c.fillStyle = "#3a3a3a"; c.beginPath(); c.arc(x + 10, y + 25, 3, 0, 7); c.arc(x + 22, y + 25, 3, 0, 7); c.fill(); },
  slimeball: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#7ed957"; c.beginPath(); c.arc(x + 16, y + 17, 10, 0, 7); c.fill(); c.fillStyle = "#aef28a"; c.beginPath(); c.arc(x + 12, y + 13, 4, 0, 7); c.fill(); },
  bonemeal: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); dots(c, x, y, "#f2ede2", 489, 12, 4); dots(c, x, y, "#d8d0bc", 490, 6, 3); },
  sugar: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); dots(c, x, y, "#ffffff", 491, 14, 3); },
  paper: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#f2ede2"; c.fillRect(x + 8, y + 4, 16, 24); c.fillStyle = "#d8d0bc"; c.fillRect(x + 11, y + 9, 10, 2); c.fillRect(x + 11, y + 14, 10, 2); c.fillRect(x + 11, y + 19, 7, 2); },
  bucket_milk: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#c9c9c9"; c.beginPath(); c.moveTo(x + 7, y + 10); c.lineTo(x + 25, y + 10); c.lineTo(x + 22, y + 26); c.lineTo(x + 10, y + 26); c.closePath(); c.fill(); c.fillStyle = "#ffffff"; c.fillRect(x + 8, y + 10, 16, 4); },
  pearl: gemIcon("#2fa88a"),
  spyglass: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.save(); c.translate(x + 16, y + 16); c.rotate(0.7); c.fillStyle = "#d8a028"; c.fillRect(-3, -14, 7, 20); c.fillStyle = "#8a6a1e"; c.fillRect(-4, -15, 9, 5); c.fillStyle = "#7ec8f7"; c.fillRect(-2, -13, 4, 3); c.restore(); },
  flint: blob("#3a3a3a", 492),
  flint_steel: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#3a3a3a"; c.fillRect(x + 6, y + 14, 10, 12); c.strokeStyle = "#c9c9c9"; c.lineWidth = 4; c.beginPath(); c.arc(x + 20, y + 15, 8, 0.6, 5.2); c.stroke(); },
  trident: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#3fa8a0"; c.fillRect(x + 15, y + 12, 3, 17); c.fillRect(x + 8, y + 8, 17, 3); c.fillRect(x + 8, y + 4, 3, 7); c.fillRect(x + 15, y + 3, 3, 8); c.fillRect(x + 22, y + 4, 3, 7); },
  trident_loyal: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#5ad0c8"; c.fillRect(x + 15, y + 12, 3, 17); c.fillRect(x + 8, y + 8, 17, 3); c.fillRect(x + 8, y + 4, 3, 7); c.fillRect(x + 15, y + 3, 3, 8); c.fillRect(x + 22, y + 4, 3, 7); c.fillStyle = "#b04ae8"; c.fillRect(x + 14, y + 20, 5, 5); },
  trident_riptide: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#2a7ae0"; c.fillRect(x + 15, y + 12, 3, 17); c.fillRect(x + 8, y + 8, 17, 3); c.fillRect(x + 8, y + 4, 3, 7); c.fillRect(x + 15, y + 3, 3, 8); c.fillRect(x + 22, y + 4, 3, 7); c.fillStyle = "#7ec8f7"; c.fillRect(x + 5, y + 24, 22, 3); },
  backpack: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#8a5a2b"; c.fillRect(x + 7, y + 8, 18, 20); c.fillStyle = "#6e4520"; c.fillRect(x + 7, y + 8, 18, 6); c.fillStyle = "#a87f3f"; c.fillRect(x + 11, y + 17, 10, 8); c.fillStyle = "#5e4020"; c.fillRect(x + 10, y + 4, 4, 6); c.fillRect(x + 18, y + 4, 4, 6); },
  backpack_big: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#5a2d8e"; c.fillRect(x + 5, y + 6, 22, 23); c.fillStyle = "#3f1f66"; c.fillRect(x + 5, y + 6, 22, 6); c.fillStyle = "#7a4fa3"; c.fillRect(x + 10, y + 16, 12, 9); c.fillStyle = "#f5d13d"; c.fillRect(x + 14, y + 19, 4, 4); },
  grapple: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.strokeStyle = "#8a8a8a"; c.lineWidth = 3; c.beginPath(); c.moveTo(x + 10, y + 26); c.lineTo(x + 20, y + 12); c.stroke(); c.beginPath(); c.arc(x + 22, y + 9, 5, 0, 7); c.stroke(); c.fillStyle = "#5e4020"; c.fillRect(x + 6, y + 24, 8, 6); },
  jetpack: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#8a8a8a"; c.fillRect(x + 7, y + 6, 8, 18); c.fillRect(x + 17, y + 6, 8, 18); c.fillStyle = "#d84a4a"; c.fillRect(x + 7, y + 6, 8, 5); c.fillRect(x + 17, y + 6, 8, 5); c.fillStyle = "#f58a3d"; c.fillRect(x + 9, y + 25, 4, 4); c.fillRect(x + 19, y + 25, 4, 4); },
  boots_speed: armourIcon("boots", "#3fc9c0"),
  goggles: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#37d95f"; c.fillRect(x + 5, y + 12, 10, 9); c.fillRect(x + 17, y + 12, 10, 9); c.fillStyle = "#1d5c2e"; c.fillRect(x + 7, y + 14, 6, 5); c.fillRect(x + 19, y + 14, 6, 5); c.fillStyle = "#3a3a3a"; c.fillRect(x + 14, y + 15, 4, 3); },
  magnet: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.strokeStyle = "#c02727"; c.lineWidth = 6; c.beginPath(); c.arc(x + 16, y + 14, 9, 3.14, 0); c.stroke(); c.fillStyle = "#c9c9c9"; c.fillRect(x + 4, y + 14, 6, 9); c.fillRect(x + 22, y + 14, 6, 9); },
  wand_weather: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.save(); c.translate(x + 16, y + 16); c.rotate(0.6); c.fillStyle = "#8a5a2b"; c.fillRect(-2, -4, 4, 17); c.restore(); c.fillStyle = "#3d8fe8"; c.beginPath(); c.arc(x + 21, y + 8, 5, 0, 7); c.fill(); c.fillStyle = "#a8cdea"; c.fillRect(x + 17, y + 20, 3, 7); c.fillRect(x + 23, y + 22, 3, 6); },
  wand_time: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.save(); c.translate(x + 16, y + 16); c.rotate(0.6); c.fillStyle = "#8a5a2b"; c.fillRect(-2, -4, 4, 17); c.restore(); c.fillStyle = "#f2c230"; c.beginPath(); c.arc(x + 21, y + 8, 5, 0, 7); c.fill(); },
  boat_motor: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#d84a4a"; c.beginPath(); c.moveTo(x + 3, y + 14); c.lineTo(x + 29, y + 14); c.lineTo(x + 24, y + 24); c.lineTo(x + 8, y + 24); c.closePath(); c.fill(); c.fillStyle = "#3a3a3a"; c.fillRect(x + 24, y + 6, 5, 9); },
  car: (c: Ctx, x: number, y: number) => { c.clearRect(x, y, TILE, TILE); c.fillStyle = "#3d8fe8"; c.fillRect(x + 3, y + 15, 26, 8); c.fillRect(x + 8, y + 8, 15, 8); c.fillStyle = "#bfe3ff"; c.fillRect(x + 10, y + 10, 5, 5); c.fillRect(x + 17, y + 10, 5, 5); c.fillStyle = "#1d2733"; c.beginPath(); c.arc(x + 9, y + 24, 4, 0, 7); c.arc(x + 23, y + 24, 4, 0, 7); c.fill(); },
} satisfies Record<string, Painter>);

import { BLOCKS, ITEMS } from "./blocks";
for (const b of BLOCKS) for (const t of b.tiles) if (t) tileIdx(t);
for (const i of ITEMS) tileIdx(i.tile);
tileIdx("face");
for (let s = 0; s < 5; s++) tileIdx(`crack_${s}`);
for (const s of ["sprite_flower_red", "sprite_flower_yellow", "sprite_flower_blue", "sprite_flower_white", "sprite_wheat", "sprite_sapling", "sprite_wheat_0", "sprite_wheat_1", "sprite_wheat_2", "sprite_wheat_3",
  "sprite_carrot_0", "sprite_carrot_1", "sprite_carrot_2", "sprite_carrot_3", "sprite_potato_0", "sprite_potato_1", "sprite_potato_2", "sprite_potato_3",
  "sprite_beet_0", "sprite_beet_1", "sprite_beet_2", "sprite_beet_3", "sprite_corn_0", "sprite_corn_1", "sprite_corn_2", "sprite_corn_3",
  "sprite_stem_0", "sprite_stem_1", "sprite_stem_2"]) tileIdx(s);

/**
 * Dedicated flowing-water texture (not part of the atlas): its own canvas
 * with soft current streaks, repeat-wrapped so the engine can scroll the
 * offset every frame and the surface visibly moves. UVs are world-based,
 * so the scroll reads as one continuous current across many blocks.
 */
export function buildWaterTexture(): THREE.CanvasTexture {
  const S = 64;
  const canvas = document.createElement("canvas");
  canvas.width = S; canvas.height = S;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#2f6fd0";
  c.fillRect(0, 0, S, S);
  const r = rng(4242);
  // Depth mottling.
  for (let i = 0; i < 130; i++) {
    const d = Math.floor((r() - 0.5) * 22);
    c.fillStyle = `rgb(${47 + d},${111 + d},${208 + d})`;
    c.fillRect(Math.floor(r() * S), Math.floor(r() * S), 3, 3);
  }
  // Current streaks: long soft horizontal bands that tile seamlessly.
  for (let i = 0; i < 9; i++) {
    const y0 = Math.floor(r() * S);
    c.fillStyle = "rgba(255,255,255,0.20)";
    c.fillRect(0, y0, S, 2);
    c.fillStyle = "rgba(255,255,255,0.10)";
    c.fillRect(Math.floor(r() * 20), (y0 + 3) % S, S, 1);
  }
  for (let i = 0; i < 5; i++) {
    c.fillStyle = "rgba(16,52,130,0.28)";
    c.fillRect(0, Math.floor(r() * S), S, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Mods can register brand-new tiles at runtime (custom blocks/items). The
// painter is a coloured pixel base (blocks) or a gem/food blob (items), so a
// mod's creations get real textures without any external image files.
let builtTileCount = -1;
export function registerModTile(name: string, color: string, kind: "block" | "gem" | "food" = "block") {
  if (!painters[name]) {
    let seed = 7;
    for (let i = 0; i < name.length; i++) seed = (seed * 31 + name.charCodeAt(i)) % 100000;
    painters[name] = kind === "block"
      ? (c, x, y) => { base(c, x, y, color, seed, 12); dots(c, x, y, "rgba(255,255,255,0.4)", seed + 3, 5, 4); dots(c, x, y, "rgba(0,0,0,0.25)", seed + 5, 4, 4); }
      : kind === "gem"
        ? gemIcon(color)
        : blob(color, seed);
  }
  tileIdx(name);
}

let atlasURL: string | null = null;

// Texture-pack tints (built-in mods): tile name → translucent wash applied
// over the painted tile. Changing the set rebuilds the atlas.
let activeTints: Record<string, string> = {};
let tintSig = "";
let builtTintSig = "__none__";
export function setTextureTints(t: Record<string, string>) {
  activeTints = t;
  tintSig = JSON.stringify(t);
}

export function buildAtlas(): { texture: THREE.Texture; url: string } {
  const rows = Math.ceil(tileNames.length / COLS);
  const canvas = document.createElement("canvas");
  canvas.width = COLS * TILE;
  canvas.height = rows * TILE;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  tileNames.forEach((name, i) => {
    const ox = (i % COLS) * TILE;
    const oy = Math.floor(i / COLS) * TILE;
    const painter = painters[name];
    if (painter) painter(ctx, ox, oy);
    else base(ctx, ox, oy, "#b04ae8", 999);
    const tint = activeTints[name];
    if (tint) {
      ctx.save();
      ctx.beginPath(); ctx.rect(ox, oy, TILE, TILE); ctx.clip();
      ctx.globalCompositeOperation = "source-atop";
      ctx.fillStyle = tint;
      ctx.fillRect(ox, oy, TILE, TILE);
      ctx.restore();
      ctx.globalCompositeOperation = "source-over";
    }
  });
  builtTintSig = tintSig;
  const fi = tileIndex.get("face")!;
  const fx = (fi % COLS) * TILE, fy = Math.floor(fi / COLS) * TILE;
  base(ctx, fx, fy, "#e8b88a", 200, 5);
  ctx.fillStyle = "#1d2733";
  ctx.fillRect(fx + 8, fy + 12, 4, 5); ctx.fillRect(fx + 20, fy + 12, 4, 5);
  ctx.fillRect(fx + 12, fy + 23, 8, 2);
  ctx.fillStyle = "#8a5a2b"; ctx.fillRect(fx, fy, TILE, 7);
  atlasURL = canvas.toDataURL();
  builtTileCount = tileNames.length;
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  return { texture, url: atlasURL };
}

export function atlasDataURL(): string {
  // Rebuild when mods have registered new tiles since the last build, or
  // when the active texture-pack tints changed.
  if (!atlasURL || builtTileCount !== tileNames.length || builtTintSig !== tintSig) buildAtlas();
  return atlasURL!;
}
export function atlasRows(): number {
  return Math.ceil(tileNames.length / COLS);
}
export function tilePosition(name: string): { x: number; y: number } {
  const i = tileIdx(name);
  return { x: i % COLS, y: Math.floor(i / COLS) };
}
