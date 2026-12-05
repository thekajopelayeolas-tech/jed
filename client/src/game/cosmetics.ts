// Cosmetics: capes, movement trails, emotes and character customisation.
// Capes and trails are bought with coins in the lobby; equipping is free.
// Everything here is original art (canvas-drawn cape patterns, coloured
// particles) — no Nether, no chat, no social features.

export interface CapeDef {
  id: string;
  name: string;
  cost: number;
  base: string;   // main cloth colour
  accent: string; // pattern colour
  pattern: "plain" | "star" | "stripes" | "checker" | "rainbow" | "gem";
}

export const CAPES: CapeDef[] = [
  { id: "traveller", name: "Traveller Cape", cost: 0, base: "#8a5a2b", accent: "#6e4520", pattern: "plain" },
  { id: "crimson", name: "Crimson Cape", cost: 60, base: "#c0392b", accent: "#8e2a20", pattern: "plain" },
  { id: "ocean", name: "Ocean Cape", cost: 60, base: "#2470c2", accent: "#f2e14e", pattern: "stripes" },
  { id: "forest", name: "Forest Cape", cost: 60, base: "#3e7d24", accent: "#2c5a18", pattern: "plain" },
  { id: "checker", name: "Racer Cape", cost: 120, base: "#f4f4f4", accent: "#1d2733", pattern: "checker" },
  { id: "golden", name: "Golden Cape", cost: 150, base: "#f2c14e", accent: "#d89a26", pattern: "plain" },
  { id: "starlight", name: "Starlight Cape", cost: 220, base: "#2c3a6e", accent: "#ffe98a", pattern: "star" },
  { id: "gem", name: "Gem Cape", cost: 260, base: "#7a3fa0", accent: "#5ff2c8", pattern: "gem" },
  { id: "rainbow", name: "Rainbow Cape", cost: 300, base: "#e84a4a", accent: "#ffffff", pattern: "rainbow" },
];

export interface TrailDef {
  id: string;
  name: string;
  cost: number;
  colors: number[];
  kind: "sparkle" | "rise" | "fall";
}

export const TRAILS: TrailDef[] = [
  { id: "sparkles", name: "Sparkle Trail", cost: 80, colors: [0xffe98a, 0xffffff, 0xf2c14e], kind: "sparkle" },
  { id: "flames", name: "Flame Trail", cost: 120, colors: [0xf26a1c, 0xe83d1c, 0xf2c14e], kind: "rise" },
  { id: "bubbles", name: "Bubble Trail", cost: 100, colors: [0x9fd8f2, 0xd8f2ff, 0xffffff], kind: "rise" },
  { id: "leaves", name: "Leaf Trail", cost: 90, colors: [0x58b02c, 0x3e7d24, 0x8ad84e], kind: "fall" },
  { id: "hearts", name: "Heart Trail", cost: 180, colors: [0xf28ab0, 0xe84a7a, 0xffc8dd], kind: "rise" },
  { id: "rainbow", name: "Rainbow Trail", cost: 250, colors: [0xe84a4a, 0xf5a13d, 0xf5d13d, 0x37d95f, 0x3d8fe8, 0xb04ae8], kind: "sparkle" },
];

export interface EmoteDef { id: string; name: string; key: string; hint: string }

export const EMOTES: EmoteDef[] = [
  { id: "wave", name: "Wave", key: "Z", hint: "A friendly wave" },
  { id: "dance", name: "Dance", key: "X", hint: "Boogie for a few seconds" },
  { id: "spin", name: "Jump Spin", key: "G", hint: "Hop and spin around" },
  { id: "sit", name: "Sit", key: "V", hint: "Take a seat for a while" },
  { id: "bow", name: "Bow", key: "B", hint: "A polite bow" },
  { id: "cheer", name: "Cheer", key: "N", hint: "Both arms up — hooray!" },
];

export const HAIR_STYLES = [
  { id: "classic", name: "Classic" },
  { id: "mohawk", name: "Mohawk" },
  { id: "long", name: "Long" },
  { id: "bald", name: "Bald" },
];

export const HAIR_COLORS = ["#6b4423", "#20242a", "#e8c96a", "#b4502a", "#3d6fe8", "#e87ab0"];

export const HATS = [
  { id: "none", name: "No hat" },
  { id: "cap", name: "Cap" },
  { id: "crown", name: "Crown" },
  { id: "wizard", name: "Wizard hat" },
];

/** Shirt-colour overrides; "" keeps the chosen skin's own shirt. */
export const OUTFITS = ["", "#c0392b", "#2470c2", "#3e7d24", "#7a3fa0", "#f26a1c", "#20242a", "#f4f4f4"];

export function capeById(id: string | undefined): CapeDef | null {
  return CAPES.find((c) => c.id === id) ?? null;
}
export function trailById(id: string | undefined): TrailDef | null {
  return TRAILS.find((t) => t.id === id) ?? null;
}
