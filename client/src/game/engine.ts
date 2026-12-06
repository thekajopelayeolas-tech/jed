// Voxelcraft engine: Three.js first-person voxel play.
// Pointer-lock mouse look on desktop, joystick + buttons on touch.
// No chat, no friends, no social systems exist in this engine — it is a
// purely solo game.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { BLOCK_MAP, ITEM_MAP, RECIPES, SMELT_IDS, GUNS, VILLAGER_TRADES, BLAST_INPUTS, SMOKER_INPUTS, isBlock, itemName, itemColor, toolDurability, requiredPickaxeTier, pickaxeNameForTier, type BlockDef } from "./blocks";
import { buildAtlas, buildWaterTexture, tileUV } from "./textures";
import { generate, ChunkWorld, type ModeId, type BedwarsTeam, type IWorld } from "./worldgen";
import type { GameConfig, ModEffects } from "./creator";
import { NO_EFFECTS } from "./creator";
import { skinById } from "./skins";
import { capeById, trailById } from "./cosmetics";

/** A Creator Studio game being played: its config plus the resolved mod effects. */
export interface CustomSpec {
  name: string;
  config: GameConfig;
  effects: ModEffects;
}

export interface Settings {
  sensitivity: number;
  fov: number;
  sound: boolean;
  /** Chunk streaming radius (in chunks) for Survival / Creative worlds. */
  renderDistance: number;
  /** Selected skin id (see skins.ts). */
  skin: string;
  /** SFX volume 0..1 (default 1). */
  volume?: number;
  /** Graphics quality: "low" | "med" | "high" (default "med"). */
  quality?: string;
  /** Texture-pack mod id from the lobby settings, if any. */
  texturePack?: string;
  /** Chrome shine: the polished metallic look from the Chrome edition
   * (default on in the combined game; purely a UI theme). */
  chromeShine?: boolean;
  /** Music volume 0..1 (default 0.7) — separate from SFX volume. */
  musicVolume?: number;
  /** Equipped cape id (cosmetics.ts), or "" for none. */
  cape?: string;
  /** Equipped movement-trail id (cosmetics.ts), or "" for none. */
  trail?: string;
  /** Hair style id: classic | mohawk | long | bald. */
  hairStyle?: string;
  /** Hair colour hex, e.g. "#6b4423". */
  hairColor?: string;
  /** Hat id: none | cap | crown | wizard. */
  hat?: string;
  /** Shirt colour override hex, or "" to keep the skin's shirt. */
  outfit?: string;
}

/** Local checkpoint for resuming a built-in Survival or Creative world. */
export interface PlayerSaveState {
  position: [number, number, number];
  yaw: number;
  pitch: number;
  counts: Record<string, number>;
  hotbar: string[];
  selected: number;
  armorSlots: ArmorSlots;
  durability: Record<string, number>;
  enchants: Record<string, Record<string, number>>;
  everHad: string[];
  xpTotal: number;
  flying: boolean;
}
export type ArmorSlot = "helmet" | "chest" | "legs" | "boots" | "shield";
export type ArmorSlots = Record<ArmorSlot, string>;
const EMPTY_ARMOR: ArmorSlots = { helmet: "", chest: "", legs: "", boots: "", shield: "" };

function armorSlotForItem(id: string): ArmorSlot | null {
  if (id === "shield") return "shield";
  if (id === "jetpack") return "chest";
  if (id === "night_goggles") return "helmet";
  if (id === "speed_boots") return "boots";
  if (id.endsWith("_helmet")) return "helmet";
  if (id.endsWith("_chest")) return "chest";
  if (id.endsWith("_legs")) return "legs";
  if (id.endsWith("_boots")) return "boots";
  return null;
}
export type RecordKey = "parkour_best_ms" | "spleef_wins" | "arena_best_wave" | "sky_diamonds" | "bedwars_wins" | "eggwars_wins" | "bridgeduels_wins" | "coins";

/** Bed Wars shop catalogue: bought with generator currency held in the backpack. */
export interface BedwarsShopItem {
  id: string;
  give: string;
  count: number;
  label: string;
  costId: string;
  cost: number;
}
export const BEDWARS_SHOP: BedwarsShopItem[] = [
  { id: "bw_wool", give: "wool_white", count: 16, label: "Wool ×16 (your team's colour)", costId: "iron_ingot", cost: 4 },
  { id: "bw_cobble", give: "cobblestone", count: 16, label: "Cobblestone ×16", costId: "iron_ingot", cost: 8 },
  { id: "bw_stone_sword", give: "stone_sword", count: 1, label: "Stone Sword", costId: "iron_ingot", cost: 10 },
  { id: "bw_beef", give: "cooked_beef", count: 2, label: "Cooked Beef ×2", costId: "iron_ingot", cost: 4 },
  { id: "bw_iron_sword", give: "iron_sword", count: 1, label: "Iron Sword", costId: "gold_ingot", cost: 4 },
  { id: "bw_iron_pick", give: "iron_pickaxe", count: 1, label: "Iron Pickaxe", costId: "gold_ingot", cost: 3 },
  { id: "bw_bow", give: "bow", count: 1, label: "Bow", costId: "gold_ingot", cost: 6 },
  { id: "bw_arrows", give: "arrow", count: 8, label: "Arrows ×8", costId: "gold_ingot", cost: 2 },
  { id: "bw_iron_chest", give: "iron_chest", count: 1, label: "Iron Chestplate", costId: "gold_ingot", cost: 6 },
  { id: "bw_diamond_sword", give: "diamond_sword", count: 1, label: "Diamond Sword", costId: "emerald", cost: 4 },
];

/** Live Bed Wars match state surfaced to the React shell. */
export interface BedwarsHud {
  phase: "queue" | "countdown" | "playing";
  joined: number;
  needed: number;
  names: string[]; // everyone in the match, in join order (you first)
  countdown: number; // seconds left in the start countdown (0 otherwise)
  teams: { name: string; color: string; bedAlive: boolean; standing: number; eliminated: boolean; you: boolean }[];
  yourBedAlive: boolean;
  respawnIn: number; // seconds until you respawn (0 = alive)
}

export interface HudState {
  health: number;
  hunger: number;
  selected: number;
  hotbar: string[];
  counts: Record<string, number>;
  armorSlots: ArmorSlots;
  creative: boolean;
  flying: boolean;
  locked: boolean;
  dragLook: boolean;
  mineProgress: number;
  /** Pickaxe warning while aiming at a block the held pickaxe can't harvest
   * (names the pickaxe needed), or "" when mining is fine. */
  mineHint: string;
  /** Every item/block id the player has ever held this session (plus the
   * current backpack) — drives the step-by-step survival guide. */
  everHad: string[];
  message: string;
  objective: string;
  stat: string;
  finished: boolean;
  finishTitle: string;
  finishDetail: string;
  dead: boolean;
  crouching: boolean;
  bedwars: BedwarsHud | null;
  /** Experience: current level and 0..1 progress toward the next. */
  xpLevel: number;
  xpProgress: number;
  /** Held tool's remaining durability, when the held item wears out. */
  tool: { name: string; left: number; max: number } | null;
  /** Air left while the head is underwater (10 = full). */
  air: number;
  /** "Day" / "Night" plus weather, for the objective plate. */
  timeLabel: string;
  /** Held gun state for the HUD ammo readout. */
  gun: { name: string; mag: number; magSize: number; reserve: number; reloading: boolean } | null;
  /** What the player is riding ("Boat", "Minecart", "Horse", "Car"), or "". */
  riding: string;
  /** Compass heading label when a compass is carried, else "". */
  compass: string;
}

export interface EngineEvents {
  onHud: (h: HudState) => void;
  onEdit: (key: string, id: string) => void;
  onRecord: (key: RecordKey, value: number) => void;
  onPauseChange: (paused: boolean) => void;
  onInventoryRequest: () => void;
  onChestRequest: (key: string) => void;
  onChestChange: (key: string, contents: Record<string, number>) => void;
  onFurnaceRequest: (key: string) => void;
  onEnchantRequest: () => void;
  onStationRequest: (kind: "craft" | "cutter" | "anvil" | "grindstone", key: string) => void;
  onTradeRequest: (uid: number) => void;
  onMapRequest: () => void;
  onNameRequest: (uid: number) => void;
  /** Gameplay activity for quests/achievements: (kind, subject id, count). */
  onActivity: (kind: string, id: string, n: number) => void;
}

/** One furnace's live state: input burns down over time on coal fuel. */
export interface FurnaceState {
  inputId: string; inputCount: number;
  fuel: number; burnLeft: number;
  progress: number; // 0..1 toward the current item finishing
  outputId: string; outputCount: number;
}

/** GLB models used for matching held items; tier variants share their base tool model. */
function heldModelFile(id: string): string | null {
  const kind = ITEM_MAP.get(id)?.kind;
  if (kind === "axe" || id.endsWith("_axe")) return "axe";
  if (kind === "pickaxe" || id.endsWith("_pickaxe")) return "pickaxe";
  if (kind === "shovel" || id.endsWith("_shovel")) return "shovel";
  if (kind === "sword" || id.endsWith("_sword")) return "sword";
  if (kind === "hoe" || id.endsWith("_hoe")) return "hoe";
  const named: Record<string, string> = {
    arrow: "arrow", bow: "bow", fishing_rod: "fishing_rod", shield: "shield_rectangle",
    boat: "rowing_boat", motorboat: "rowing_boat", car: "future_racer",
    anvil: "anvil", crafting_table: "workbench", torch: "wall_torch",
  };
  if (id.startsWith("bed_")) return "bed_single_b";
  return named[id] ?? null;
}

const FACES: {
  dir: [number, number, number];
  shade: number;
  tile: 0 | 1 | 2;
  corners: { pos: [number, number, number]; uv: [number, number] }[];
}[] = [
  { dir: [-1, 0, 0], shade: 0.78, tile: 1, corners: [{ pos: [0, 1, 0], uv: [0, 1] }, { pos: [0, 0, 0], uv: [0, 0] }, { pos: [0, 1, 1], uv: [1, 1] }, { pos: [0, 0, 1], uv: [1, 0] }] },
  { dir: [1, 0, 0], shade: 0.78, tile: 1, corners: [{ pos: [1, 1, 1], uv: [0, 1] }, { pos: [1, 0, 1], uv: [0, 0] }, { pos: [1, 1, 0], uv: [1, 1] }, { pos: [1, 0, 0], uv: [1, 0] }] },
  { dir: [0, -1, 0], shade: 0.72, tile: 2, corners: [{ pos: [1, 0, 1], uv: [1, 0] }, { pos: [0, 0, 1], uv: [0, 0] }, { pos: [1, 0, 0], uv: [1, 1] }, { pos: [0, 0, 0], uv: [0, 1] }] },
  { dir: [0, 1, 0], shade: 1.0, tile: 0, corners: [{ pos: [0, 1, 1], uv: [1, 1] }, { pos: [1, 1, 1], uv: [0, 1] }, { pos: [0, 1, 0], uv: [1, 0] }, { pos: [1, 1, 0], uv: [0, 0] }] },
  { dir: [0, 0, -1], shade: 0.88, tile: 1, corners: [{ pos: [1, 0, 0], uv: [0, 0] }, { pos: [0, 0, 0], uv: [1, 0] }, { pos: [1, 1, 0], uv: [0, 1] }, { pos: [0, 1, 0], uv: [1, 1] }] },
  { dir: [0, 0, 1], shade: 0.88, tile: 1, corners: [{ pos: [0, 0, 1], uv: [0, 0] }, { pos: [1, 0, 1], uv: [1, 0] }, { pos: [0, 1, 1], uv: [0, 1] }, { pos: [1, 1, 1], uv: [1, 1] }] },
];

// ---- Real shapes for blocks that aren't cubes ----
// Torches, slabs, stairs, doors, chests and beds render (and collide) as
// their real shapes instead of full cubes. Flowers and wheat render as
// crossed sprite planes. Stairs and doors remember the way the player was
// facing when they were placed (orientation 0..3: -z, +x, +z, -x).
export interface ShapeBox { min: [number, number, number]; max: [number, number, number] }
const EPS = 0.002; // inset so shaped faces never z-fight a neighbour's face
function box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): ShapeBox {
  return { min: [x0 + EPS, y0 + (y0 > 0 ? EPS : 0), z0 + EPS], max: [x1 - EPS, y1 - (y1 < 1 ? EPS : 0), z1 - EPS] };
}
export const CROSS_SPRITES: Record<string, string> = {
  flower_red: "sprite_flower_red",
  flower_yellow: "sprite_flower_yellow",
  flower_blue: "sprite_flower_blue",
  flower_white: "sprite_flower_white",
  wheat_crop: "sprite_wheat",
  oak_sapling: "sprite_sapling",
  crop_0: "sprite_wheat_0",
  crop_1: "sprite_wheat_1",
  crop_2: "sprite_wheat_2",
  crop_3: "sprite_wheat_3",
  carrot_0: "sprite_carrot_0",
  carrot_1: "sprite_carrot_1",
  carrot_2: "sprite_carrot_2",
  carrot_3: "sprite_carrot_3",
  potato_0: "sprite_potato_0",
  potato_1: "sprite_potato_1",
  potato_2: "sprite_potato_2",
  potato_3: "sprite_potato_3",
  beet_0: "sprite_beet_0",
  beet_1: "sprite_beet_1",
  beet_2: "sprite_beet_2",
  beet_3: "sprite_beet_3",
  corn_0: "sprite_corn_0",
  corn_1: "sprite_corn_1",
  corn_2: "sprite_corn_2",
  corn_3: "sprite_corn_3",
  melon_stem_0: "sprite_stem_0",
  melon_stem_1: "sprite_stem_1",
  melon_stem_2: "sprite_stem_2",
  pumpkin_stem_0: "sprite_stem_0",
  pumpkin_stem_1: "sprite_stem_1",
  pumpkin_stem_2: "sprite_stem_2",
};
const SLAB_IDS = new Set(["wood_slab", "stone_slab", "brick_slab"]);
const STAIR_IDS = new Set(["wood_stairs", "stone_stairs", "brick_stairs"]);
const THIN_IDS = new Set(["redstone_dust", "redstone_torch", "lever", "lever_on", "ladder", "oak_fence", "fence_gate", "trapdoor", "piston_head"]);
const FLAT_IDS = new Set(["rail", "powered_rail", "stone_button", "stone_button_on", "pressure_plate", "pressure_plate_on", "repeater", "repeater_on", "comparator", "snow_layer",
  "carpet_white", "carpet_red", "carpet_blue", "carpet_green", "carpet_yellow"]);
const SLABTOP_IDS = new Set(["solar_panel", "stonecutter", "hopper", "anvil", "grindstone", "linked_chest", "ender_chest"]);
export function isShaped(id: string): boolean {
  return SLAB_IDS.has(id) || STAIR_IDS.has(id) || id === "torch" || id === "door" || id === "chest"
    || id === "bamboo" || id === "iron_bars" || id === "sugar_cane" || id === "cactus"
    || id.startsWith("bed_") || id.startsWith("cake_block") || id in CROSS_SPRITES || THIN_IDS.has(id) || FLAT_IDS.has(id) || SLABTOP_IDS.has(id);
}
/** A full opaque cube for face-culling / occlusion purposes. */
export function isOpaqueCube(id: string): boolean {
  return !!id && id !== "water" && id !== "glass" && !isShaped(id);
}
/** The boxes a block is drawn as inside its cell. */
export function shapeBoxes(id: string, orient: number): ShapeBox[] {
  if (id in CROSS_SPRITES) return []; // drawn as crossed sprite planes instead
  if (id === "torch") return [box(0.42, 0, 0.42, 0.58, 0.62, 0.58)];
  if (SLAB_IDS.has(id)) return [box(0, 0, 0, 1, 0.5, 1)];
  if (STAIR_IDS.has(id)) {
    const lower = box(0, 0, 0, 1, 0.5, 1);
    const upper = [
      box(0, 0.5, 0, 1, 1, 0.5), // ascends toward -z
      box(0.5, 0.5, 0, 1, 1, 1), // +x
      box(0, 0.5, 0.5, 1, 1, 1), // +z
      box(0, 0.5, 0, 0.5, 1, 1), // -x
    ][orient & 3]!;
    return [lower, upper];
  }
  if (id === "door" || id === "fence_gate") {
    // orient >= 4 means swung open: the panel rests against the side wall.
    if (orient >= 4) return (orient & 1) === 0 ? [box(0, 0, 0, 0.18, 1, 1)] : [box(0, 0, 0, 1, 1, 0.18)];
    return (orient & 1) === 0 ? [box(0, 0, 0.4, 1, 1, 0.6)] : [box(0.4, 0, 0, 0.6, 1, 1)];
  }
  if (id === "trapdoor") {
    if (orient >= 4) return [box(0, 0, 0, 1, 1, 0.16)]; // flipped up against the wall
    return [box(0, 0, 0, 1, 0.18, 1)]; // lying flat, flush with the floor
  }
  if (id === "ladder") {
    return (orient & 1) === 0 ? [box(0, 0, 0.8, 1, 1, 0.98)] : [box(0.8, 0, 0, 0.98, 1, 1)];
  }
  if (id === "oak_fence") return [box(0.34, 0, 0.34, 0.66, 1, 0.66), box(0, 0.35, 0.42, 1, 0.5, 0.58), box(0.42, 0.35, 0, 0.58, 0.5, 1), box(0, 0.7, 0.42, 1, 0.85, 0.58), box(0.42, 0.7, 0, 0.58, 0.85, 1)];
  if (id === "redstone_dust") return [box(0, 0, 0, 1, 0.08, 1)];
  if (id === "redstone_torch") return [box(0.42, 0, 0.42, 0.58, 0.62, 0.58)];
  if (id === "lever" || id === "lever_on") return [box(0.28, 0, 0.28, 0.72, 0.5, 0.72)];
  if (id === "piston_head") {
    // The extended plate, on the side the piston faces (orient 0..3).
    return [[
      box(0, 0, 0, 1, 1, 0.34), box(0.66, 0, 0, 1, 1, 1), box(0, 0, 0.66, 1, 1, 1), box(0, 0, 0, 0.34, 1, 1),
    ][orient & 3]!];
  }
  if (id === "chest" || id === "linked_chest" || id === "ender_chest") return [box(0.06, 0, 0.06, 0.94, 0.86, 0.94)];
  if (id === "cake_block" || id.startsWith("cake_block_")) {
    // A half-height cake that shrinks from the right as slices are eaten:
    // cake_block is whole (6 slices), cake_block_N has N slices left.
    const slices = id === "cake_block" ? 6 : parseInt(id.slice(-1), 10);
    const right = 0.07 + 0.86 * (Number.isFinite(slices) ? slices : 6) / 6;
    return [box(0.07, 0, 0.07, right, 0.5, 0.93)];
  }
  if (id === "bamboo") return [box(0.32, 0, 0.32, 0.68, 1, 0.68)];
  if (id === "rail" || id === "powered_rail") return [box(0, 0, 0, 1, 0.12, 1)];
  if (id === "stone_button" || id === "stone_button_on") return [box(0.34, 0, 0.34, 0.66, 0.22, 0.66)];
  if (id === "pressure_plate" || id === "pressure_plate_on") return [box(0.04, 0, 0.04, 0.96, 0.1, 0.96)];
  if (id === "repeater" || id === "repeater_on" || id === "comparator") return [box(0, 0, 0, 1, 0.16, 1)];
  if (id === "snow_layer") return [box(0, 0, 0, 1, 0.14, 1)];
  if (id.startsWith("carpet_")) return [box(0, 0, 0, 1, 0.08, 1)];
  if (id === "iron_bars") return [box(0.44, 0, 0, 0.56, 1, 1), box(0, 0, 0.44, 1, 1, 0.56)];
  if (id === "sugar_cane") return [box(0.28, 0, 0.28, 0.72, 1, 0.72)];
  if (id === "cactus") return [box(0.08, 0, 0.08, 0.92, 1, 0.92)];
  if (id === "solar_panel") return [box(0, 0, 0, 1, 0.5, 1)];
  if (id === "stonecutter") return [box(0, 0, 0, 1, 0.6, 1), box(0.1, 0.6, 0.1, 0.9, 0.75, 0.9)];
  if (id === "hopper") return [box(0, 0.6, 0, 1, 1, 1), box(0.34, 0, 0.34, 0.66, 0.6, 0.66)];
  if (id === "anvil") return [box(0.12, 0, 0.12, 0.88, 0.28, 0.88), box(0.3, 0.28, 0.3, 0.7, 0.62, 0.7), box(0.04, 0.62, 0.2, 0.96, 1, 0.8)];
  if (id === "grindstone") return [box(0.2, 0, 0.2, 0.8, 0.55, 0.8), box(0.1, 0.55, 0.1, 0.9, 1, 0.9)];
  if (id.startsWith("bed_")) return [box(0, 0, 0, 1, 0.55, 1)];
  return [box(0, 0, 0, 1, 1, 1)];
}
/** Collision boxes: torches and plants are walk-through, everything else
 * collides as the shape it is drawn as. */
export function collisionBoxes(id: string, orient: number): ShapeBox[] {
  if (id in CROSS_SPRITES || id === "torch" || id === "redstone_torch" || id === "redstone_dust"
    || id === "lever" || id === "lever_on" || id === "ladder" || id === "rail" || id === "powered_rail"
    || id === "stone_button" || id === "stone_button_on" || id === "pressure_plate" || id === "pressure_plate_on"
    || id === "repeater" || id === "repeater_on" || id === "comparator" || id === "snow_layer"
    || id.startsWith("carpet_") || id === "sugar_cane") return [];
  // Fences collide 1.5 high, like Minecraft: you can't jump over them.
  if (id === "oak_fence") return [box(0.34, 0, 0.34, 0.66, 1.5, 0.66)];
  if (id === "iron_bars") return [box(0.44, 0, 0, 0.56, 1, 1), box(0, 0, 0.44, 1, 1, 0.56)];
  return shapeBoxes(id, orient);
}
/** Ambient-occlusion brightness per corner occlusion level (0 = deep corner). */
const AO_SHADE = [0.52, 0.68, 0.84, 1.0];
/** Natural blocks get a hash-flipped texture orientation per cell so large
 * areas don't show an obvious repeating tile grid. */
const NATURAL_IDS = new Set(["grass", "dirt", "stone", "sand", "gravel", "snow", "cobblestone",
  "oak_leaves", "birch_leaves", "spruce_leaves", "dark_oak_leaves", "jungle_leaves"]);
function cellHash(x: number, y: number, z: number): number {
  let h = (x * 374761393 + y * 668265263 + z * 1274126177) | 0;
  h = (h ^ (h >> 13)) | 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

export class Sfx {
  private ctx: AudioContext | null = null;
  enabled = true;
  volume = 1;
  noteBlock(step: number) {
    const scale = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24];
    const semi = scale[Math.abs(step) % scale.length]!;
    this.tone(220 * Math.pow(2, semi / 12), 0.35, "triangle", 0.16);
  }
  gunshot(big = false) { this.noiseBurst(big ? 0.22 : 0.12, big ? 0.3 : 0.2); this.tone(big ? 90 : 140, 0.1, "square", 0.08, -60); }
  reload() { this.tone(300, 0.06, "square", 0.1); setTimeout(() => this.tone(420, 0.06, "square", 0.1), 160); }
  // Ambient music: a slow, gentle pentatonic loop generated with the same
  // WebAudio context as the SFX, with its own volume (Settings.musicVolume).
  musicVolume = 0.7;
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private musicBeat = 0;
  startMusic() {
    if (this.musicTimer) return;
    const roots = [130.81, 110.0, 87.31, 98.0]; // C3 A2 F2 G2 pads
    const melody = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
    this.musicTimer = setInterval(() => {
      if (!this.enabled || !this.ctx || this.ctx.state !== "running" || this.musicVolume <= 0.01) return;
      const beat = this.musicBeat++;
      if (beat % 8 === 0) {
        const root = roots[(beat / 8) % roots.length]!;
        this.musicTone(root, 3.4, 0.05);
        this.musicTone(root * 1.5, 3.4, 0.03);
      }
      if (Math.random() < 0.55) {
        const note = melody[Math.floor(Math.random() * melody.length)]!;
        this.musicTone(note, 0.9, 0.045);
      }
    }, 430);
  }
  stopMusic() {
    if (this.musicTimer) { clearInterval(this.musicTimer); this.musicTimer = null; }
  }
  private musicTone(freq: number, dur: number, vol: number) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * this.musicVolume), t + 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.ctx.destination);
    o.start(t); o.stop(t + dur);
  }
  ensure() {
    if (!this.ctx) {
      try { this.ctx = new AudioContext(); } catch { /* no audio */ }
    }
    if (this.ctx?.state === "suspended") void this.ctx.resume();
  }
  private tone(freq: number, dur: number, type: OscillatorType, vol = 0.12, slide = 0) {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol * this.volume, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.ctx.destination);
    o.start(t); o.stop(t + dur);
  }
  private noiseBurst(dur: number, vol = 0.15) {
    if (!this.enabled || !this.ctx) return;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const g = this.ctx.createGain(); g.gain.value = vol * this.volume;
    src.connect(g).connect(this.ctx.destination); src.start();
  }
  breakBlock() { this.noiseBurst(0.12, 0.2); this.tone(140, 0.08, "square", 0.05, -60); }
  place() { this.tone(220, 0.06, "square", 0.08); }
  step() { this.noiseBurst(0.05, 0.05); }
  hurt() { this.tone(160, 0.15, "sawtooth", 0.1, -70); }
  eat() { this.tone(300, 0.07, "square", 0.07); setTimeout(() => this.tone(260, 0.07, "square", 0.07), 90); }
  pop() { this.tone(520, 0.08, "sine", 0.1, 160); }
  shoot() { this.noiseBurst(0.08, 0.1); this.tone(700, 0.1, "square", 0.05, -400); }
  hit() { this.tone(200, 0.07, "square", 0.09, -50); }
  splash() { this.noiseBurst(0.22, 0.16); this.tone(300, 0.18, "sine", 0.06, -160); }
  checkpoint() { this.tone(660, 0.1, "sine", 0.1); setTimeout(() => this.tone(880, 0.14, "sine", 0.1), 100); }
  win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.tone(f, 0.22, "triangle", 0.12), i * 130)); }
  lose() { [400, 340, 280, 200].forEach((f, i) => setTimeout(() => this.tone(f, 0.22, "triangle", 0.1), i * 140)); }
}

interface Vehicle {
  mesh: THREE.Group;
  kind: "boat" | "motorboat" | "car" | "minecart";
  pos: THREE.Vector3;
  yaw: number;
  speed: number;
}

interface Bot {
  group: THREE.Group;
  legL: THREE.Group; legR: THREE.Group; armL: THREE.Group; armR: THREE.Group;
  bar: THREE.Mesh; barBg: THREE.Mesh;
  pos: THREE.Vector3; vel: THREE.Vector3;
  hp: number; maxHp: number;
  speed: number; damage: number;
  kind: "bot" | "pig" | "cow" | "sheep" | "chicken" | "horse" | "wolf" | "cat" | "rabbit" | "fox" | "bee" | "fish" | "squid" | "villager";
  hostile: boolean;
  alive: boolean;
  wanderT: number; target: THREE.Vector3 | null;
  attackCd: number; breakCd: number; hitFlash: number;
  onGround: boolean;
  // Animals / villagers
  uid?: number;
  profession?: string;
  tamed?: boolean;
  leashed?: boolean;
  saddled?: boolean;
  baby?: boolean;
  growAt?: number;
  loveUntil?: number;
  breedReadyAt?: number;
  provoked?: boolean;
  armoured?: boolean;
  armsForward?: boolean;
  nameText?: string;
  nameSprite?: THREE.Sprite;
  shorn?: boolean;
  tail?: THREE.Object3D;
  wingL?: THREE.Object3D;
  wingR?: THREE.Object3D;
  headG?: THREE.Object3D;
  saddleMesh?: THREE.Object3D;
  collarMesh?: THREE.Object3D;
  hopT?: number;
  // Bed Wars only
  name?: string;
  /** Night monster type for survival spawns (drops + XP + behaviour). */
  mob?: "zombie" | "skeleton" | "spider" | "creeper" | "enderman" | "slime" | "witch" | "pillager" | "drowned" | "husk" | "stray";
  teamIdx?: number;
  bwRole?: "rusher" | "defender" | "collector";
  bwTargetTeam?: number;
  bedTimer?: number;
  respawnAt?: number; // elapsed time to respawn at base (bed alive), else 0
  bwIron?: number;   // resources gathered from the team's generators
  bwGold?: number;
  bwGear?: number;   // bought gear tier 0..2 (damage / health / speed)
  bwBuildT?: number; // cooldown between bed-defence blocks placed
  bwStuckT?: number; // time since the bot last made real progress to its goal
  bwLastX?: number;
  bwLastZ?: number;
  bwDodge?: THREE.Vector3 | null; // sidestep direction while unsticking itself
  bwDodgeT?: number;
}

const BOT_COLORS = [0xd84a4a, 0x3d8fe8, 0x37b95f, 0xf5a13d, 0xb04ae8, 0x3fc9c0];

export class Engine {
  mode: ModeId;
  private canvas: HTMLCanvasElement;
  private events: EngineEvents;
  private settings: Settings;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private world: IWorld;
  private spawn: [number, number, number];
  private meta: Record<string, unknown>;
  private atlasTex: THREE.Texture;
  private faceTex: THREE.Texture;
  private worldGroup = new THREE.Group();
  private chunkMeshes = new Map<string, THREE.Mesh[]>();
  // Chunk streaming (Survival / Creative chunked worlds)
  private streaming = false;
  private streamT = 0;
  // Flowing water simulation. Levels: 0 = source/full, 1..7 = flowing
  // (thinner as the number grows). `waterFalling` marks water dropping
  // straight down; it renders near-full height and only spreads sideways
  // once it lands. The sim only ever touches cells in loaded chunks.
  private waterLevel = new Map<string, number>();
  private waterSource = new Set<string>();
  private waterFalling = new Set<string>();
  private waterQueue: string[] = [];
  private waterQueued = new Set<string>();
  private waterDirtyChunks = new Set<string>();
  private simT = 0;
  private waterTex: THREE.Texture;
  private waterMat: THREE.Material;
  private crossMat: THREE.Material;
  private baseSky = new THREE.Color("#87c5eb");
  private baseFogNear = 55;
  private baseFogFar = 160;
  private underwaterNow = false;
  private wasInWater = false;
  private bubbleT = 0;
  private splashCd = 0;
  /** Placement facing for stairs/doors, keyed "x,y,z" -> 0..3. */
  private orient = new Map<string, number>();
  private sunDisc!: THREE.Mesh;
  private sunGlow!: THREE.Mesh;
  // Mining crack overlay + first-person arm (skin colours)
  private crackMesh: THREE.Mesh;
  private crackTex: THREE.Texture;
  private crackStage = -1;
  private armGroup = new THREE.Group();
  private heldModelRoot = new THREE.Group();
  private heldModelId = "";
  private heldModelRequest = 0;
  private armSkinMat = new THREE.MeshLambertMaterial({ color: 0xe8b88a });
  private armShirtMat = new THREE.MeshLambertMaterial({ color: 0x3d8fe8 });
  private highlight: THREE.LineSegments;
  private sfx = new Sfx();
  private raf = 0;
  private preview = false;
  private lastT = 0;
  private disposed = false;

  // player state
  pos = new THREE.Vector3();
  vel = new THREE.Vector3();
  yaw = 0; pitch = 0;
  onGround = false;
  // Sneak edge-guard memory: where/when the player last stood on ground, so
  // the guard survives a brief airborne flicker over uneven ground (dips
  // between slabs, snow layers, farmland) right at an edge.
  private lastGroundY = 0;
  private lastGroundAt = -10;
  flying = false;
  health = 20; hunger = 20;
  private fallStart = 0;
  private hungerT = 0; private starveT = 0; private regenT = 0;
  private deadFlag = false;

  // inventory
  counts: Record<string, number> = {};
  hotbar: string[] = Array(9).fill("");
  private armorSlots: ArmorSlots = { ...EMPTY_ARMOR };
  selected = 0;
  creative: boolean;

  // input
  private keys = new Set<string>();
  private mineHeld = false;
  private touchMove = { x: 0, z: 0 };
  private touchButtons = { jump: false, mine: false, flyUp: false, flyDown: false };
  // Crouch (Shift / touch toggle) and sprint (double-tap W). Crouching
  // carries the Minecraft sneak edge-guard (see updatePlayer): a crouched
  // player stops at block edges instead of walking off them.
  private touchCrouch = false;
  private lastWTapAt = -10;
  private sprintLatch = false;
  locked = false;
  // Drag-look fallback: some webviews (including the Muse app view) refuse
  // pointer lock, so a click must still start the game — the player then
  // looks around by dragging the mouse instead. A refusal is never treated
  // as permanent: Chrome also rejects requests made during its ~1.25s
  // post-exit cooldown, so later clicks keep retrying the lock.
  private dragLook = false;
  private lockTimer: ReturnType<typeof setTimeout> | null = null;
  private lastLockAttemptAt = 0;
  private dragging = false;
  private dragMoved = false;
  private dragStart = { x: 0, y: 0 };
  private lastDrag = { x: 0, y: 0 };
  uiOpen = false;
  started = false;
  private finishedFlag = false;
  private finishTitle = ""; private finishDetail = "";
  private message = ""; private messageT = 0;
  private mineTarget: string = "";
  private mineTime = 0;
  mineProgress = 0;
  private mineHint = "";
  private everHadSet = new Set<string>();
  private mineHintMsgAt = -99;

  private bots: Bot[] = [];
  private arrows: { mesh: THREE.Object3D; vel: THREE.Vector3; hostile?: boolean; dmg?: number }[] = [];
  private particles: { points: THREE.Points; vel: Float32Array; life: number; rise?: boolean }[] = [];
  private clouds: THREE.Mesh[] = [];
  private elapsed = 0;
  private hudT = 0;
  private armSwing = 0;

  // mode state
  private parkourStart = -1;
  private parkourTime = 0;
  private checkpointIdx = 0;
  private wave = 0;
  private waveState: "intro" | "fight" | "rest" = "intro";
  private waveT = 0;
  private kitArmour = 0;
  private skyDiamonds = 0;
  private spleefOver = false;
  private animalT = 0;

  // Bed Wars state
  private bwPhase: "queue" | "countdown" | "playing" = "queue";
  private bwNames: string[] = [];
  private bwJoinT = 0;
  private bwCountdown = 0;
  private bwBedAlive: boolean[] = [true, true, true, true];
  private bwEliminated: boolean[] = [false, false, false, false];
  private bwPlayerOut = false;
  private bwRespawnIn = 0;
  private bwGenT = { iron: 0, gold: 0, diamond: 0, emerald: 0 };
  private bwOver = false;

  // Creator Studio custom game state (null for the built-in modes)
  private custom: CustomSpec | null = null;
  private effects: ModEffects = NO_EFFECTS;
  private islandsWorld = false;
  private goalCollected = 0;
  private timeLeft = -1;

  // Bridge Duels + One Block state
  private bdScoreYou = 0;
  private bdScoreBot = 0;
  private bdBot: Bot | null = null;
  private bdResetT = 0;
  private obCount = 0;
  private obNextChestAt = 20;

  // Minecraft-style living-world systems (day/night, XP, durability,
  // farming, redstone, weather). All overworld — no Nether anything.
  private dayT = 0.06; // 0 = sunrise, 0.25 = noon, 0.5 = sunset, 0.75 = midnight
  private static DAY_LEN = 600; // seconds per full day/night cycle
  private hemiLight: THREE.HemisphereLight | null = null;
  private sunLight: THREE.DirectionalLight | null = null;
  private xpTotal = 0;
  private saturation = 5;
  private airT = 10;
  private drownT = 0;
  private durability = new Map<string, number>();
  private enchants = new Map<string, Record<string, number>>();
  private chests = new Map<string, Record<string, number>>();
  private furnaces = new Map<string, FurnaceState>();
  private bedSpawn: [number, number, number] | null = null;
  private growT = 0;
  private mobSpawnT = 5;
  private weatherT = 180;
  private raining = false;
  private rainPoints: THREE.Points | null = null;
  private fishBiteAt = -1; // elapsed time when the fish bites (-1 = no cast)
  private fishWindowUntil = -1;
  private pistonState = new Map<string, boolean>();
  private rsBusy = false;

  // Expansion state: world item drops, vehicles, guns, villagers, mods.
  private drops: { mesh: THREE.Mesh; id: string; count: number; pos: THREE.Vector3; vel: THREE.Vector3; bornAt: number }[] = [];
  private vehicles: Vehicle[] = [];
  private riding: { type: "vehicle"; v: Vehicle } | { type: "horse"; bot: Bot } | null = null;
  private gunMag = new Map<string, number>();
  private gunReloadUntil = 0;
  private gunCdUntil = 0;
  private crossbowCdUntil = 0;
  private nextUid = 1;
  private poisonT = 0;
  private poisonTickT = 0;
  private zoomOn = false;
  private comboCount = 0;
  private comboT = 0;
  private comboBest = 0;
  private eventT = 240;
  private jumpsUsed = 0;
  private deathPos: [number, number, number] | null = null;
  private buttonTimers = new Map<string, number>();
  private observerUntil = new Map<string, number>();
  private dispenserWasOn = new Map<string, boolean>();
  private pendingBooms: { x: number; y: number; z: number; at: number; kind: string }[] = [];
  private hopperT = 0;
  private torchBuddyT = 25;
  private catGiftT = 150;
  private tntRainT = 18;
  private jetpackFuelT = 0;
  private cactusT = 0;
  private jumpPrev = false;
  private compostLevels = new Map<string, number>();
  // Custom player model (third person), emotes, cape and movement trails.
  private playerModel: { group: THREE.Group; legL: THREE.Group; legR: THREE.Group; armL: THREE.Group; armR: THREE.Group; cape: THREE.Mesh | null } | null = null;
  private lastCosmeticSig = "";
  private thirdPerson = false;
  private emote: { id: string; start: number; dur: number } | null = null;
  private walkPhase = 0;
  private trailParts: { mesh: THREE.Mesh; vel: THREE.Vector3; ttl: number; max: number }[] = [];
  private trailT = 0;
  private trailTick = 0;
  private prevVy = 0;
  private wasAirborne = false;
  private landT = 0;
  private stepCycle = 0;
  private pearls: { mesh: THREE.Mesh; vel: THREE.Vector3 }[] = [];
  private tridents: { mesh: THREE.Mesh; vel: THREE.Vector3; itemId: string; returning: boolean; age: number }[] = [];

  private glbCache = new Map<string, Promise<THREE.Group | null>>();
  private loadGlbAsset(file: string, scale = 1): Promise<THREE.Group | null> {
    const key = `${file}:${scale}`;
    const cached = this.glbCache.get(key);
    if (cached) return cached;
    const promise = new Promise<THREE.Group | null>((resolve) => {
      const url = new URL(`./assets/models/${encodeURIComponent(file)}.glb`, document.baseURI).href;
      new GLTFLoader().load(url, (gltf) => {
        const group = gltf.scene.clone(true) as THREE.Group;
        group.name = file;
        group.scale.setScalar(scale);
        group.traverse((obj) => { if (obj instanceof THREE.Mesh) { obj.castShadow = true; obj.receiveShadow = true; } });
        resolve(group);
      }, undefined, () => resolve(null));
    });
    this.glbCache.set(key, promise);
    return promise;
  }

  private updateHeldModel() {
    const id = this.heldId();
    if (id === this.heldModelId) return;
    this.heldModelId = id;
    const request = ++this.heldModelRequest;
    this.clearHeldModel();
    if (!id) return;
    const fallback = this.makeHeldFallback(id);
    if (fallback) this.heldModelRoot.add(fallback);
    const file = heldModelFile(id);
    if (!file) return;
    const scale = file === "arrow" ? 0.18 : file === "rowing_boat" ? 0.2 : 0.27;
    void this.loadGlbAsset(file, scale).then((asset) => {
      if (!asset || this.disposed || request !== this.heldModelRequest) return;
      this.clearHeldModel();
      const model = asset.clone(true);
      model.position.set(0.06, -0.15, 0.18);
      this.heldModelRoot.add(model);
    });
  }

  private makeHeldFallback(id: string): THREE.Group | null {
    const block = BLOCK_MAP.get(id);
    const item = ITEM_MAP.get(id);
    const tile = block?.tiles[0] ?? item?.tile;
    if (!tile) return null;
    const uv = tileUV(tile);
    const group = new THREE.Group();
    group.name = "held-item-fallback";
    group.userData.heldFallback = true;
    for (const turn of [0, Math.PI / 2]) {
      const geometry = new THREE.PlaneGeometry(0.32, 0.32);
      const coords = geometry.getAttribute("uv");
      for (let i = 0; i < coords.count; i++) {
        coords.setXY(i,
          uv.u0 + coords.getX(i) * (uv.u1 - uv.u0),
          uv.v0 + coords.getY(i) * (uv.v1 - uv.v0),
        );
      }
      coords.needsUpdate = true;
      const plane = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
        map: this.atlasTex, alphaTest: 0.12, side: THREE.DoubleSide,
      }));
      plane.rotation.y = turn;
      group.add(plane);
    }
    group.position.set(0.06, -0.18, 0.18);
    return group;
  }

  private clearHeldModel() {
    for (const child of this.heldModelRoot.children) {
      if (!child.userData.heldFallback) continue;
      child.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) material.dispose();
      });
    }
    this.heldModelRoot.clear();
  }

  private spawnArrow(start: THREE.Vector3, velocity: THREE.Vector3, options: { hostile?: boolean; dmg?: number } = {}) {
    const fallback = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.06, 0.5),
      new THREE.MeshLambertMaterial({ color: 0xd8c9a0 }),
    );
    fallback.position.copy(start);
    fallback.lookAt(start.clone().add(velocity));
    this.scene.add(fallback);
    const arrow = { mesh: fallback as THREE.Object3D, vel: velocity, ...options };
    this.arrows.push(arrow);
    void this.loadGlbAsset("arrow", 0.22).then((asset) => {
      if (!asset || this.disposed || !this.arrows.includes(arrow)) return;
      const model = asset.clone(true);
      model.position.copy(arrow.mesh.position);
      model.quaternion.copy(arrow.mesh.quaternion);
      this.scene.remove(arrow.mesh);
      this.scene.add(model);
      arrow.mesh = model;
    });
  }

  /** Bed Wars and Egg Wars share the team-battle machinery (beds vs eggs). */
  private get teamBattle(): boolean {
    return this.mode === "bedwars" || this.mode === "eggwars";
  }
  private get teamNoun(): string {
    return this.mode === "eggwars" ? "egg" : "bed";
  }
  private awardCoins(n: number) {
    if (n > 0) this.events.onRecord("coins", Math.round(n * (this.effects.coinMul ?? 1)));
  }

  constructor(
    canvas: HTMLCanvasElement,
    mode: ModeId,
    seed: number,
    edits: Record<string, string>,
    settings: Settings,
    events: EngineEvents,
    preview = false,
    custom: CustomSpec | null = null,
    effects: ModEffects = NO_EFFECTS,
    chestData: Record<string, Record<string, number>> = {},
    playerSave?: PlayerSaveState,
  ) {
    // Chest contents saved with the world (restored by the shell).
    for (const [k, v] of Object.entries(chestData)) this.chests.set(k, { ...v });
    this.preview = preview;
    this.canvas = canvas;
    this.mode = mode;
    this.events = events;
    this.settings = settings;
    this.sfx.enabled = settings.sound;
    this.sfx.musicVolume = settings.musicVolume ?? 0.7;
    if (settings.sound) this.sfx.startMusic();
    this.creative = mode === "creative";
    this.custom = custom;
    this.effects = custom ? custom.effects : effects;
    this.obNextChestAt = this.effects.obLuck ? 12 : 20;
    const cfg = custom?.config;
    this.islandsWorld = cfg?.biome === "islands" && (mode === "survival" || mode === "creative");
    const gen = generate(mode, seed, edits, {
      ...(cfg ? {
        biome: cfg.biome,
        palette: cfg.palette,
        goal: cfg.winCondition === "vault" && !this.islandsWorld,
      } : {}),
      extraOres: this.effects.extraOres,
      oreMul: this.effects.oreMul,
      bigCaves: this.effects.bigCaves,
      structures: this.effects.structures,
      villagePlus: this.effects.villagePlus,
      luckyWorld: this.effects.lucky,
    });
    this.world = gen.world;
    this.spawn = gen.spawn;
    this.meta = gen.meta;

    const { texture } = buildAtlas();
    this.atlasTex = texture;
    // Water gets its own scrolling texture + material (translucent, seen
    // from both sides so the surface reads from underwater too), and the
    // crossed plant sprites get a double-sided cutout material.
    this.waterTex = buildWaterTexture();
    this.waterMat = new THREE.MeshLambertMaterial({
      map: this.waterTex, transparent: true, opacity: 0.78, depthWrite: false, side: THREE.DoubleSide,
    });
    // Unlit so a sprite reads the same from both sides (a lit DoubleSide
    // material flips its normal for back faces and would darken them).
    this.crossMat = new THREE.MeshBasicMaterial({
      map: this.atlasTex, alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: true,
    });
    // Face texture: a clone of the atlas narrowed to the "face" tile.
    const fuv = tileUV("face");
    this.faceTex = texture.clone();
    this.faceTex.repeat.set(fuv.u1 - fuv.u0, fuv.v1 - fuv.v0);
    this.faceTex.offset.set(fuv.u0, fuv.v0);
    this.faceTex.needsUpdate = true;
    // Crack overlay texture: another atlas clone we re-point at crack_0..4.
    this.crackTex = texture.clone();
    this.crackTex.needsUpdate = true;

    this.sfx.volume = settings.volume ?? 1;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
    const quality = settings.quality ?? "med";
    this.renderer.setPixelRatio(quality === "low" ? 1 : quality === "high" ? Math.min(window.devicePixelRatio, 2) : Math.min(window.devicePixelRatio, 1.5));
    this.streaming = this.world.chunked;
    const viewFar = this.streaming ? this.chunkRadius() * 16 + 64 : 400;
    this.camera = new THREE.PerspectiveCamera(settings.fov, 1, 0.1, viewFar);
    const skyHex = this.effects.skyColor || cfg?.skyColor || "#87c5eb";
    this.baseSky = new THREE.Color(skyHex);
    this.scene.background = this.baseSky.clone();
    if (this.streaming) {
      this.baseFogNear = this.chunkRadius() * 16 * 0.45;
      this.baseFogFar = this.chunkRadius() * 16 * 0.98;
    }
    this.scene.fog = new THREE.Fog(skyHex, this.baseFogNear, this.baseFogFar);
    this.scene.add(this.camera);
    // First-person arm in the player's skin colours (hidden in the lobby preview).
    {
      const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.34, 0.17), this.armShirtMat);
      sleeve.position.y = 0.12;
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.22, 0.15), this.armSkinMat);
      hand.position.y = -0.16;
      this.armGroup.add(sleeve, hand, this.heldModelRoot);
      this.armGroup.position.set(0.52, -0.52, -0.75);
      this.armGroup.rotation.set(0.35, 0, 0.12);
      this.armGroup.visible = !preview;
      this.camera.add(this.armGroup);
      this.applySkin();
    }
    this.hemiLight = new THREE.HemisphereLight(0xcfe8ff, 0x5d8a3c, 0.95);
    this.scene.add(this.hemiLight);
    const sun = new THREE.DirectionalLight(0xfff2d8, 1.1);
    sun.position.set(40, 80, 25);
    this.sunLight = sun;
    this.scene.add(sun);
    // A visible sun: bright disc + soft halo, repositioned each frame to
    // stay in the light's direction at the edge of the view distance.
    {
      const glow = new THREE.Mesh(
        new THREE.CircleGeometry(30, 24),
        new THREE.MeshBasicMaterial({ color: 0xffeeb0, transparent: true, opacity: 0.28, fog: false, depthWrite: false }),
      );
      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(13, 24),
        new THREE.MeshBasicMaterial({ color: 0xfff6c9, fog: false, depthWrite: false }),
      );
      this.sunGlow = glow;
      this.sunDisc = disc;
      this.scene.add(glow, disc);
    }
    this.scene.add(this.worldGroup);

    const hlGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.002, 1.002, 1.002));
    this.highlight = new THREE.LineSegments(hlGeo, new THREE.LineBasicMaterial({ color: 0x1d2733 }));
    this.highlight.visible = false;
    this.scene.add(this.highlight);

    this.crackMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.004, 1.004, 1.004),
      new THREE.MeshBasicMaterial({ map: this.crackTex, transparent: true, depthWrite: false }),
    );
    this.crackMesh.visible = false;
    this.scene.add(this.crackMesh);

    this.buildAllChunks();
    this.makeClouds();
    this.resetPlayer();
    this.setupMode();
    if (playerSave && (mode === "survival" || mode === "creative")) this.restorePlayerSave(playerSave);
    this.bindInput();
    this.resize();
    window.addEventListener("resize", this.resize);
    this.lastT = performance.now();
    const loop = (t: number) => {
      if (this.disposed) return;
      try {
        // rAF timestamps and performance.now() can disagree (iframe clock
        // offsets), so never let dt go negative or huge: a negative first
        // dt would reverse gravity and teleport the player through the floor.
        if (this.lastT === 0) this.lastT = t;
        const raw = (t - this.lastT) / 1000;
        this.lastT = t;
        const dt = Number.isFinite(raw) ? Math.min(0.05, Math.max(0, raw)) : 0.016;
        this.tick(dt);
        this.renderer.render(this.scene, this.camera);
      } catch (err) {
        console.error("Voxelcraft frame error", err);
      } finally {
        this.raf = requestAnimationFrame(loop);
      }
    };
    this.raf = requestAnimationFrame(loop);
    this.pushHud();
  }

  // ---------- public API used by the React shell ----------
  setSettings(s: Settings) {
    this.settings = s;
    this.sfx.enabled = s.sound;
    this.sfx.volume = s.volume ?? 1;
    this.sfx.musicVolume = s.musicVolume ?? 0.7;
    if (s.sound) this.sfx.startMusic(); else this.sfx.stopMusic();
    this.camera.fov = s.fov;
    this.camera.updateProjectionMatrix();
    this.applySkin();
    if (this.cosmeticSig() !== this.lastCosmeticSig) {
      this.lastCosmeticSig = this.cosmeticSig();
      this.buildPlayerModel();
    }
    if (this.streaming) this.applyViewDistance();
  }
  private chunkRadius(): number {
    const r = Math.round(this.settings.renderDistance) || 3;
    return Math.max(2, Math.min(5, r));
  }
  private applyViewDistance() {
    const R = this.chunkRadius();
    this.camera.far = R * 16 + 64;
    this.camera.updateProjectionMatrix();
    this.baseFogNear = R * 16 * 0.45;
    this.baseFogFar = R * 16 * 0.98;
    this.streamT = 0; // re-stream at the new radius right away
  }
  private applySkin() {
    const skin = skinById(this.settings.skin);
    this.armSkinMat.color.set(skin.skin);
    this.armShirtMat.color.set(skin.shirt);
  }

  // ---------- custom player model, capes, emotes, trails ----------
  private cosmeticSig(): string {
    const s = this.settings;
    return [s.skin, s.cape ?? "", s.hairStyle ?? "", s.hairColor ?? "", s.hat ?? "", s.outfit ?? ""].join("|");
  }

  private capeTexture(capeId: string): THREE.Texture | null {
    const cape = capeById(capeId);
    if (!cape) return null;
    const cv = document.createElement("canvas");
    cv.width = 64; cv.height = 96;
    const g = cv.getContext("2d");
    if (!g) return null;
    g.fillStyle = cape.base; g.fillRect(0, 0, 64, 96);
    g.fillStyle = cape.accent;
    if (cape.pattern === "stripes") { g.fillRect(0, 30, 64, 10); g.fillRect(0, 62, 64, 10); }
    if (cape.pattern === "checker") { for (let y = 0; y < 6; y++) for (let x = 0; x < 4; x++) if ((x + y) % 2 === 0) g.fillRect(x * 16, y * 16, 16, 16); }
    if (cape.pattern === "rainbow") {
      const bands = ["#e84a4a", "#f5a13d", "#f5d13d", "#37d95f", "#3d8fe8", "#b04ae8"];
      bands.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * 16, 64, 16); });
    }
    if (cape.pattern === "star") {
      g.font = "28px sans-serif"; g.textAlign = "center";
      g.fillText("★", 32, 42); g.fillText("★", 16, 74); g.fillText("★", 48, 74);
    }
    if (cape.pattern === "gem") {
      g.save(); g.translate(32, 46); g.rotate(Math.PI / 4); g.fillRect(-11, -11, 22, 22); g.restore();
    }
    g.fillStyle = "rgba(0,0,0,0.18)"; g.fillRect(0, 88, 64, 8);
    const tex = new THREE.CanvasTexture(cv);
    tex.magFilter = THREE.NearestFilter;
    return tex;
  }

  private loadSelectedPlayer(): Promise<THREE.Group | null> {
    const skinFiles: Record<string, string> = {
      alex: "alex", sam: "sam", jamie: "jamie", riley: "riley",
      casey: "casey", jordan: "jordan", taylor: "taylor", morgan: "morgan",
      quinn: "quinn", max: "max", sky: "sky", chidi: "chidi",
      "alex-2": "alex 2",
    };
    const file = skinFiles[this.settings.skin];
    return file ? this.loadGlbAsset(file, 0.425) : Promise.resolve(null);
  }

  /** (Re)builds the third-person player model from the current look:
   * skin colours, outfit override, hair style/colour, hat and cape. */
  private buildPlayerModel() {
    if (this.playerModel) {
      this.scene.remove(this.playerModel.group);
      this.playerModel = null;
    }
    const skin = skinById(this.settings.skin);
    const shirt = this.settings.outfit ? new THREE.Color(this.settings.outfit).getHex() : new THREE.Color(skin.shirt).getHex();
    const parts = this.makeBotGroup(shirt, "bot");
    parts.bar.visible = false;
    parts.barBg.visible = false;
    const hairMat = new THREE.MeshLambertMaterial({ color: new THREE.Color(this.settings.hairColor ?? skin.hair).getHex() });
    const hairStyle = this.settings.hairStyle ?? "classic";
    if (hairStyle === "classic") {
      const hair = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.16, 0.58), hairMat);
      hair.position.y = 2.1; parts.group.add(hair);
    } else if (hairStyle === "mohawk") {
      const hair = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.58), hairMat);
      hair.position.y = 2.14; parts.group.add(hair);
    } else if (hairStyle === "long") {
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.16, 0.58), hairMat);
      top.position.y = 2.1;
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.62, 0.12), hairMat);
      back.position.set(0, 1.78, -0.26);
      parts.group.add(top, back);
    }
    const hat = this.settings.hat ?? "none";
    if (hat === "cap") {
      const mat = new THREE.MeshLambertMaterial({ color: shirt });
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.6), mat);
      top.position.y = 2.16;
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, 0.34), mat);
      brim.position.set(0, 2.11, 0.42);
      parts.group.add(top, brim);
    } else if (hat === "crown") {
      const crown = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.2, 0.52),
        new THREE.MeshLambertMaterial({ color: 0xf2c14e, emissive: 0x6e5210 }));
      crown.position.y = 2.16; parts.group.add(crown);
    } else if (hat === "wizard") {
      const mat = new THREE.MeshLambertMaterial({ color: 0x2c3a6e });
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.07, 0.72), mat);
      brim.position.y = 2.08;
      const cone = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.5, 0.36), mat);
      cone.position.y = 2.36;
      parts.group.add(brim, cone);
    }
    let capeMesh: THREE.Mesh | null = null;
    const capeTex = this.settings.cape ? this.capeTexture(this.settings.cape) : null;
    if (capeTex) {
      capeMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.58, 1.0),
        new THREE.MeshLambertMaterial({ map: capeTex, side: THREE.DoubleSide }),
      );
      capeMesh.position.set(0, 1.28, -0.22);
      capeMesh.rotation.x = 0.1;
      parts.group.add(capeMesh);
    }
    parts.group.visible = false;
    this.scene.add(parts.group);
    this.playerModel = { group: parts.group, legL: parts.legL, legR: parts.legR, armL: parts.armL, armR: parts.armR, cape: capeMesh };
    this.lastCosmeticSig = this.cosmeticSig();

    // Attach the selected character GLB as the real third-person player model if available.
    void this.loadSelectedPlayer().then((selectedGroup) => {
      if (!selectedGroup || !this.playerModel) return;
      const oldGroup = this.playerModel.group;
      const legL = selectedGroup.getObjectByName("leg-left") as THREE.Object3D | undefined;
      const legR = selectedGroup.getObjectByName("leg-right") as THREE.Object3D | undefined;
      const armL = selectedGroup.getObjectByName("arm-left") as THREE.Object3D | undefined;
      const armR = selectedGroup.getObjectByName("arm-right") as THREE.Object3D | undefined;
      if (!legL || !legR || !armL || !armR) return;
      selectedGroup.visible = false;
      this.scene.remove(oldGroup);
      this.scene.add(selectedGroup);
      this.playerModel = {
        group: selectedGroup,
        legL: legL as THREE.Group,
        legR: legR as THREE.Group,
        armL: armL as THREE.Group,
        armR: armR as THREE.Group,
        cape: capeMesh,
      };
    });
  }

  toggleThirdPerson() {
    this.thirdPerson = !this.thirdPerson;
    this.setMessage(this.thirdPerson ? "Third-person view — press T or View to go back." : "First-person view.");
    this.pushHud();
  }

  playEmote(id: string) {
    const durs: Record<string, number> = { wave: 2.4, dance: 3.6, spin: 1.1, sit: 4, bow: 2, cheer: 2 };
    this.emote = { id, start: this.elapsed, dur: durs[id] ?? 2 };
    if (id === "cheer") this.sfx.checkpoint();
    else this.sfx.pop();
  }

  /** Small dust puff at the player's feet (footsteps, landings). */
  private spawnPuff(n: number, color: number) {
    for (let i = 0; i < n; i++) {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.11, 0.11),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75 }),
      );
      mesh.position.set(this.pos.x + (Math.random() - 0.5) * 0.5, this.pos.y + 0.08, this.pos.z + (Math.random() - 0.5) * 0.5);
      const vel = new THREE.Vector3((Math.random() - 0.5) * 1.1, 0.5 + Math.random() * 0.7, (Math.random() - 0.5) * 1.1);
      this.scene.add(mesh);
      this.trailParts.push({ mesh, vel, ttl: 0.5, max: 0.5 });
    }
    if (this.trailParts.length > 160) {
      const old = this.trailParts.shift()!;
      this.scene.remove(old.mesh);
    }
  }

  /** Positions/animates the player model and drives the third-person
   * camera and movement trails. Called from the render loop. */
  private updatePlayerModel(dt: number) {
    if (!this.playerModel) this.buildPlayerModel();
    const pm = this.playerModel;
    if (!pm) return;
    const riding = !!this.riding;
    const show = this.thirdPerson && !this.preview && !riding;
    pm.group.visible = show;
    // Movement trails (any view — they show behind you in first person too).
    const trail = trailById(this.settings.trail);
    if (trail && !this.preview && !this.deadFlag) {
      const hSpeed = Math.hypot(this.vel.x, this.vel.z);
      this.trailT -= dt;
      if (hSpeed > 1.6 && this.trailT <= 0) {
        this.trailT = 0.07;
        const color = trail.colors[this.trailTick++ % trail.colors.length]!;
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.15, 0.15, 0.15),
          new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }),
        );
        mesh.position.set(this.pos.x + (Math.random() - 0.5) * 0.4, this.pos.y + 0.25 + Math.random() * 0.3, this.pos.z + (Math.random() - 0.5) * 0.4);
        const vel = new THREE.Vector3((Math.random() - 0.5) * 0.3, trail.kind === "fall" ? -0.5 : 0.9, (Math.random() - 0.5) * 0.3);
        this.scene.add(mesh);
        this.trailParts.push({ mesh, vel, ttl: 0.75, max: 0.75 });
        if (this.trailParts.length > 140) {
          const old = this.trailParts.shift()!;
          this.scene.remove(old.mesh);
        }
      }
    }
    for (let i = this.trailParts.length - 1; i >= 0; i--) {
      const p = this.trailParts[i]!;
      p.ttl -= dt;
      if (p.ttl <= 0) {
        this.scene.remove(p.mesh);
        this.trailParts.splice(i, 1);
        continue;
      }
      p.mesh.position.addScaledVector(p.vel, dt);
      const m = p.mesh.material as THREE.MeshBasicMaterial;
      m.opacity = 0.9 * (p.ttl / p.max);
      const s = 0.4 + 0.6 * (p.ttl / p.max);
      p.mesh.scale.setScalar(s);
    }
    // Footstep + landing dust (visible in every view).
    if (!this.preview && !this.deadFlag) {
      const hSpeed0 = Math.hypot(this.vel.x, this.vel.z);
      this.walkPhase += dt * (2 + hSpeed0 * 1.6) * (hSpeed0 > 0.2 ? 1 : 0);
      if (this.onGround && hSpeed0 > 1.4) {
        const cyc = Math.floor(this.walkPhase / Math.PI);
        if (cyc !== this.stepCycle) {
          this.stepCycle = cyc;
          this.spawnPuff(2, 0xcfc4ae);
        }
      }
      if (!this.wasAirborne && !this.onGround) this.wasAirborne = true;
      if (this.wasAirborne && this.onGround) {
        this.wasAirborne = false;
        if (this.prevVy < -7) {
          this.landT = 0.18;
          this.spawnPuff(9, 0xcfc4ae);
          this.sfx.step();
        }
      }
      this.prevVy = this.vel.y;
    }
    if (!show) return;
    const hSpeed = Math.hypot(this.vel.x, this.vel.z);
    const sprinting = hSpeed > 5.6;
    const swingAmp = sprinting ? 0.95 : 0.65;
    const swing = hSpeed > 0.2 ? Math.sin(this.walkPhase) * swingAmp : 0;
    pm.group.position.copy(this.pos);
    pm.group.rotation.set(0, this.yaw + Math.PI, 0);
    // Scale to villager size for third-person player model
    pm.group.scale.set(0.82, 0.82, 0.82);
    pm.armL.rotation.z = 0;
    pm.armR.rotation.z = 0;
    if (!this.onGround && !this.flying) {
      // Airborne pose: legs split, arms slightly out for balance.
      pm.legL.rotation.x = this.vel.y > 0 ? 0.6 : 0.35;
      pm.legR.rotation.x = this.vel.y > 0 ? -0.3 : -0.55;
      pm.armL.rotation.x = -0.35;
      pm.armR.rotation.x = -0.35;
      pm.armL.rotation.z = 0.22;
      pm.armR.rotation.z = -0.22;
    } else if (this.crouching) {
      // Sneak pose: knees bent, slight forward hunch.
      pm.legL.rotation.x = -0.85;
      pm.legR.rotation.x = 0.45;
      pm.armL.rotation.x = -0.25;
      pm.armR.rotation.x = -0.25;
      pm.group.rotation.x = 0.14;
    } else if (hSpeed > 0.2) {
      // Walk / run: bigger swing and a forward lean at sprint speed.
      pm.legL.rotation.x = swing;
      pm.legR.rotation.x = -swing;
      pm.armL.rotation.x = -swing * 0.8;
      pm.armR.rotation.x = swing * 0.8;
      if (sprinting) pm.group.rotation.x = 0.13;
    } else {
      // Idle: gentle breathing sway.
      const b = Math.sin(this.elapsed * 1.7) * 0.045;
      pm.legL.rotation.x = 0;
      pm.legR.rotation.x = 0;
      pm.armL.rotation.x = b;
      pm.armR.rotation.x = -b;
      pm.group.position.y = this.pos.y + Math.sin(this.elapsed * 1.7) * 0.015;
    }
    // Landing squash.
    if (this.landT > 0) {
      this.landT -= dt;
      const k = Math.max(0, this.landT / 0.18);
      pm.group.scale.set(1 + (1 - k) * 0.06, 1 - (1 - k) * 0.1, 1 + (1 - k) * 0.06);
    }
    // Cape flutter: streams back with speed, lifts while falling, and
    // ripples gently at rest.
    if (pm.cape) {
      const fallLift = Math.max(0, -this.vel.y) * 0.035;
      pm.cape.rotation.x = 0.1 + Math.min(0.55, hSpeed * 0.07) + fallLift
        + Math.sin(this.elapsed * (3 + hSpeed)) * (0.035 + hSpeed * 0.008);
      pm.cape.rotation.y = Math.sin(this.elapsed * 2.2) * 0.05;
    }
    // Emotes override the base pose while they run.
    if (this.emote) {
      const t = this.elapsed - this.emote.start;
      if (t >= this.emote.dur) this.emote = null;
      else {
        const id = this.emote.id;
        if (id === "wave") {
          pm.armR.rotation.x = -2.7 + Math.sin(t * 9) * 0.45;
        } else if (id === "dance") {
          pm.group.position.y = this.pos.y + Math.abs(Math.sin(t * 7)) * 0.22;
          pm.armL.rotation.x = Math.sin(t * 7) * 1.4 - 1.2;
          pm.armR.rotation.x = Math.cos(t * 7) * 1.4 - 1.2;
          pm.group.rotation.y = this.yaw + Math.PI + Math.sin(t * 3.5) * 0.4;
        } else if (id === "spin") {
          pm.group.rotation.y = this.yaw + Math.PI + (t / this.emote.dur) * Math.PI * 2;
          pm.group.position.y = this.pos.y + Math.sin((t / this.emote.dur) * Math.PI) * 0.5;
          pm.armL.rotation.x = -1.4; pm.armR.rotation.x = -1.4;
        } else if (id === "sit") {
          pm.group.position.y = this.pos.y - 0.48;
          pm.legL.rotation.x = -1.5; pm.legR.rotation.x = -1.5;
          pm.armL.rotation.x = -0.4; pm.armR.rotation.x = -0.4;
        } else if (id === "bow") {
          const bend = Math.sin((t / this.emote.dur) * Math.PI) * 0.55;
          pm.group.rotation.x = bend;
          pm.armL.rotation.x = 0.3; pm.armR.rotation.x = 0.3;
        } else if (id === "cheer") {
          pm.armL.rotation.x = Math.PI - 0.3;
          pm.armR.rotation.x = Math.PI - 0.3;
          pm.group.position.y = this.pos.y + Math.abs(Math.sin(t * 6)) * 0.16;
        }
      }
    }
    // Third-person camera: pull back along the look direction, stopping
    // early if a solid block is in the way.
    const eye = new THREE.Vector3(this.pos.x, this.pos.y + this.eyeHeight(), this.pos.z);
    const look = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(this.pitch, this.yaw, 0, "YXZ"));
    let dist = 4.4;
    for (let d = 0.4; d <= 4.4; d += 0.25) {
      const p = eye.clone().addScaledVector(look, -d);
      const id = this.world.get(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z));
      if (id && id !== "water" && !(id in CROSS_SPRITES) && !FLAT_IDS.has(id)) { dist = Math.max(0.6, d - 0.3); break; }
      dist = d;
    }
    this.camera.position.copy(eye).addScaledVector(look, -dist).add(new THREE.Vector3(0, 0.35, 0));
    this.camera.lookAt(eye.clone().addScaledVector(look, 6));
  }
  /**
   * Chunk streaming for the endless Survival/Creative worlds: keep chunk
   * meshes loaded within the render-distance radius of the focus point
   * (the player, or the spawn in the lobby preview) and unload the rest.
   */
  private updateStreaming(focus: THREE.Vector3) {
    if (!this.streaming) return;
    const R = this.chunkRadius();
    const pcx = Math.floor(focus.x / 16), pcz = Math.floor(focus.z / 16);
    if (this.world instanceof ChunkWorld) this.world.setCenter(focus.x, focus.z);
    // Load the nearest missing chunks first (a few per pass to spread cost).
    const missing: { cx: number; cz: number; d: number }[] = [];
    for (let cx = pcx - R; cx <= pcx + R; cx++) for (let cz = pcz - R; cz <= pcz + R; cz++) {
      if (!this.chunkMeshes.has(`${cx},${cz}`)) {
        missing.push({ cx, cz, d: Math.max(Math.abs(cx - pcx), Math.abs(cz - pcz)) });
      }
    }
    missing.sort((a, b) => a.d - b.d);
    for (const m of missing.slice(0, 3)) this.buildChunk(m.cx, m.cz);
    // Unload chunks beyond the radius.
    for (const key of [...this.chunkMeshes.keys()]) {
      const [cx, cz] = key.split(",").map(Number);
      if (cx === undefined || cz === undefined) continue;
      if (Math.max(Math.abs(cx - pcx), Math.abs(cz - pcz)) > R + 1) {
        const meshes = this.chunkMeshes.get(key);
        if (meshes) for (const m of meshes) { this.worldGroup.remove(m); m.geometry.dispose(); }
        this.chunkMeshes.delete(key);
      }
    }
  }
  setUiOpen(open: boolean) {
    this.uiOpen = open;
    if (open) { this.mineHeld = false; this.keys.clear(); }
  }
  private lockPointer() {
    if (this.locked || this.isTouch()) return;
    const now = performance.now();
    // Chrome rejects a lock request made while one is still pending or
    // within ~1.25s of the previous lock ending (e.g. right after Esc or
    // closing the backpack). That refusal is transient, so don't hammer the
    // API inside the window — drag-look covers the gap and the next click
    // after the window retries for real.
    if (now - this.lastLockAttemptAt < 1300) {
      this.enterDragFallback();
      return;
    }
    this.lastLockAttemptAt = now;
    try {
      const p = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined;
      if (p && typeof p.catch === "function") p.catch(() => this.enterDragFallback());
    } catch { this.enterDragFallback(); return; }
    // Some webviews accept the call but never grant the lock and never fire
    // an error. If the lock hasn't landed shortly after asking, fall back to
    // drag-look so the click still starts the game — a later click retries.
    if (this.lockTimer) clearTimeout(this.lockTimer);
    this.lockTimer = setTimeout(() => {
      if (!this.locked && !this.disposed) this.enterDragFallback();
    }, 700);
  }
  private enterDragFallback() {
    // Pointer lock isn't available right now — drag-look keeps the game
    // playable instead of leaving the "Click to play" panel stuck on
    // screen, and every later click on the game view retries the lock.
    if (this.locked || this.dragLook) return;
    this.dragLook = true;
    this.pushHud();
  }
  beginPlay() {
    this.sfx.ensure();
    this.started = true;
    this.uiOpen = false;
    if (!this.isTouch()) this.lockPointer();
    this.pushHud();
  }
  resume() {
    this.events.onPauseChange(false);
    this.beginPlay();
  }
  startTouch() {
    this.started = true;
    this.sfx.ensure();
  }
  isTouch() {
    return window.matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;
  }
  select(i: number) {
    this.selected = Math.max(0, Math.min(8, i));
    this.resetMine();
    this.pushHud();
  }
  setHotbarSlot(i: number, id: string) {
    const old = this.hotbar.indexOf(id);
    if (old >= 0 && old !== i) this.hotbar[old] = "";
    this.hotbar[i] = id;
    this.selected = i;
    this.pushHud();
  }
  equipArmor(id: string): boolean {
    const slot = armorSlotForItem(id);
    if (!slot || (!this.creative && (this.counts[id] ?? 0) <= 0)) return false;
    const old = this.armorSlots[slot];
    if (!this.creative) {
      this.counts[id] = (this.counts[id] ?? 0) - 1;
      if (old) this.addItem(old, 1);
    }
    this.armorSlots[slot] = id;
    this.pushHud();
    return true;
  }
  unequipArmor(slot: ArmorSlot) {
    const id = this.armorSlots[slot];
    if (!id) return;
    this.armorSlots[slot] = "";
    if (!this.creative) this.addItem(id, 1);
    this.pushHud();
  }
  getCount(id: string): number {
    if (this.creative) return 999;
    return this.counts[id] ?? 0;
  }
  getPlayerSaveState(): PlayerSaveState | null {
    if (this.mode !== "survival" && this.mode !== "creative") return null;
    return {
      position: [this.pos.x, this.pos.y, this.pos.z],
      yaw: this.yaw,
      pitch: this.pitch,
      counts: { ...this.counts },
      hotbar: [...this.hotbar],
      selected: this.selected,
      armorSlots: { ...this.armorSlots },
      durability: Object.fromEntries(this.durability),
      enchants: Object.fromEntries([...this.enchants].map(([id, levels]) => [id, { ...levels }])),
      everHad: [...this.everHadSet],
      xpTotal: this.xpTotal,
      flying: this.flying,
    };
  }
  private restorePlayerSave(save: PlayerSaveState) {
    const validItem = (id: string) => ITEM_MAP.has(id) || BLOCK_MAP.has(id);
    if (Array.isArray(save.position) && save.position.length === 3 && save.position.every(Number.isFinite)) {
      const [x, y, z] = save.position;
      this.pos.set(x, Math.min(this.world.sy - 3, Math.max(1, y)), z);
      if (this.world instanceof ChunkWorld) this.world.setCenter(x, z);
      let guard = 0;
      while (this.collidesH(this.pos, 1.8) && guard++ < 20 && this.pos.y < this.world.sy - 3) this.pos.y += 1;
      this.fallStart = this.pos.y;
    }
    if (Number.isFinite(save.yaw)) this.yaw = save.yaw;
    if (Number.isFinite(save.pitch)) this.pitch = Math.max(-1.55, Math.min(1.55, save.pitch));
    this.counts = {};
    for (const [id, count] of Object.entries(save.counts ?? {})) {
      if (validItem(id) && Number.isFinite(count) && count > 0) this.counts[id] = Math.floor(count);
    }
    this.hotbar = Array.from({ length: 9 }, (_, i) => {
      const id = save.hotbar?.[i];
      return typeof id === "string" && (!id || validItem(id)) ? id : "";
    });
    this.selected = Number.isFinite(save.selected) ? Math.max(0, Math.min(8, Math.floor(save.selected))) : 0;
    this.armorSlots = { ...EMPTY_ARMOR };
    for (const [slot, id] of Object.entries(save.armorSlots ?? {})) {
      if (slot in this.armorSlots && armorSlotForItem(id) === slot && ITEM_MAP.has(id)) {
        this.armorSlots[slot as ArmorSlot] = id;
      }
    }
    this.durability.clear();
    for (const [id, value] of Object.entries(save.durability ?? {})) {
      if (ITEM_MAP.has(id) && Number.isFinite(value) && value > 0) this.durability.set(id, value);
    }
    this.enchants.clear();
    for (const [id, levels] of Object.entries(save.enchants ?? {})) {
      if (!ITEM_MAP.has(id) || !levels || typeof levels !== "object") continue;
      const clean = Object.fromEntries(Object.entries(levels).filter(([, level]) => Number.isFinite(level) && level > 0));
      if (Object.keys(clean).length) this.enchants.set(id, clean);
    }
    this.everHadSet = new Set((save.everHad ?? []).filter((id) => typeof id === "string" && validItem(id)));
    this.xpTotal = Number.isFinite(save.xpTotal) && save.xpTotal > 0 ? save.xpTotal : 0;
    this.flying = this.mode === "creative" && !!save.flying;
    this.vel.set(0, 0, 0);
  }
  addItem(id: string, n: number) {
    if (n > 0) this.everHadSet.add(id);
    if (this.creative) return;
    this.counts[id] = (this.counts[id] ?? 0) + n;
    if (this.custom?.config.winCondition === "collect" && id === this.custom.config.goalItem) {
      this.goalCollected += n;
    }
    if (!this.hotbar.includes(id) && isBlock(id)) {
      const empty = this.hotbar.indexOf("");
      if (empty >= 0) this.hotbar[empty] = id;
    }
  }
  craft(recipeId: string): boolean {
    const r = RECIPES.find((x) => x.id === recipeId);
    if (!r) return false;
    // Mod recipes only exist while their mod is switched on for this world.
    if (r.mod && !(this.effects.mods ?? []).includes(r.mod)) return false;
    if (!this.creative) {
      for (const [id, n] of Object.entries(r.needs)) if ((this.counts[id] ?? 0) < n) return false;
      for (const [id, n] of Object.entries(r.needs)) this.counts[id] = (this.counts[id] ?? 0) - n;
    }
    this.addItem(r.out, r.outCount);
    this.activity("craft", r.out, r.outCount);
    if (!this.hotbar.includes(r.out)) {
      const empty = this.hotbar.indexOf("");
      if (empty >= 0) this.hotbar[empty] = r.out;
    }
    this.sfx.ensure(); this.sfx.pop();
    this.setMessage(`Crafted ${r.outCount > 1 ? `${r.outCount}× ` : ""}${ITEM_MAP.get(r.out)?.name ?? BLOCK_MAP.get(r.out)?.name ?? r.out}`);
    this.pushHud();
    return true;
  }
  setKit(kit: "knight" | "archer" | "builder") {
    this.counts = {};
    this.hotbar = Array(9).fill("");
    if (kit === "knight") {
      this.counts = { iron_sword: 1, shield: 1, cooked_beef: 3 };
      this.hotbar = ["iron_sword", "shield", "cooked_beef", "", "", "", "", "", ""];
      this.kitArmour = 9;
    } else if (kit === "archer") {
      this.counts = { bow: 1, arrow: 40, stone_sword: 1, cooked_chicken: 3 };
      this.hotbar = ["bow", "stone_sword", "cooked_chicken", "", "", "", "", "", ""];
      this.kitArmour = 4;
    } else {
      this.counts = { stone_sword: 1, stone_pickaxe: 1, cobblestone: 64, oak_planks: 32, cooked_pork: 3 };
      this.hotbar = ["stone_sword", "cobblestone", "oak_planks", "cooked_pork", "", "", "", "", ""];
      this.kitArmour = 5;
    }
    this.selected = 0;
    this.waveState = "intro"; this.waveT = 1.2; this.wave = 0;
    this.pushHud();
  }
  respawn() {
    this.deadFlag = false;
    this.health = 20; this.hunger = 20;
    if (this.mode === "survival" && this.deathPos && this.deathPos[1] > 1 && this.deathPos[1] < this.world.sy - 2) {
      this.pos.set(...this.deathPos);
      let guard = 0;
      while (this.collidesH(this.pos, 1.8) && guard++ < 20 && this.pos.y < this.world.sy - 3) this.pos.y += 1;
      this.vel.set(0, 0, 0);
      this.fallStart = this.pos.y;
    } else {
      this.resetPlayer();
    }
    this.deathPos = null;
    this.pushHud();
  }
  setTouchMove(x: number, z: number) { this.touchMove = { x, z }; if (x !== 0 || z !== 0) this.noteParkourStart(); }
  setTouchButton(name: "jump" | "mine" | "flyUp" | "flyDown", down: boolean) {
    this.touchButtons[name] = down;
    if (name === "mine" && down) this.pressAttack();
    if (name === "mine" && !down) this.mineHeld = false;
    if (down) this.noteParkourStart();
  }
  /** Touch crouch toggle (keyboard players hold Shift instead). */
  setTouchCrouch(on: boolean) { this.touchCrouch = on; this.pushHud(); }
  get crouching(): boolean {
    return this.keys.has("ShiftLeft") || this.keys.has("ShiftRight") || this.touchCrouch;
  }
  private eyeHeight(): number { return this.crouching && !this.flying ? 1.05 : 1.38; }
  private bodyHeight(): number { return this.crouching && !this.flying ? 1.12 : 1.42; }
  /** Team-battle shop: pay generator currency from the backpack for an item. */
  buyBedwarsItem(shopId: string): boolean {
    if (!this.teamBattle || this.bwPhase !== "playing" || this.finishedFlag) return false;
    const item = BEDWARS_SHOP.find((s) => s.id === shopId);
    if (!item) return false;
    if ((this.counts[item.costId] ?? 0) < item.cost) {
      this.setMessage(`Not enough ${itemName(item.costId)} — you need ${item.cost}.`);
      this.pushHud();
      return false;
    }
    this.counts[item.costId] = (this.counts[item.costId] ?? 0) - item.cost;
    const teams = this.meta.teams as BedwarsTeam[] | undefined;
    const give = item.id === "bw_wool" ? (teams?.[0]?.wool ?? item.give) : item.give;
    this.addItem(give, item.count);
    if (!this.hotbar.includes(give)) {
      const empty = this.hotbar.indexOf("");
      if (empty >= 0) this.hotbar[empty] = give;
    }
    this.sfx.ensure(); this.sfx.pop();
    this.setMessage(`Bought ${item.label}!`);
    this.pushHud();
    return true;
  }
  pressPlace() { this.doUse(); }
  dispose() {
    this.disposed = true;
    this.sfx.stopMusic();
    if (this.lockTimer) { clearTimeout(this.lockTimer); this.lockTimer = null; }
    cancelAnimationFrame(this.raf);
    window.removeEventListener("resize", this.resize);
    this.unbindInput();
    // Leaving the game screen must never strand the mouse in pointer lock.
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    this.renderer.dispose();
    this.atlasTex.dispose();
    this.crackTex.dispose();
    this.waterTex.dispose();
  }

  // ---------- setup ----------
  private resetPlayer() {
    this.pos.set(this.spawn[0], this.spawn[1], this.spawn[2]);
    // If the spawn cells are blocked (tree, or blocks a player placed over
    // spawn in a saved world), lift until the player fits.
    let guard = 0;
    while (this.collidesH(this.pos, 1.8) && guard++ < 20) this.pos.y += 1;
    this.vel.set(0, 0, 0);
    if (this.mode === "parkour") {
      this.yaw = Math.PI; // the course runs toward +z
    } else if (this.mode === "spleef" || this.mode === "arena") {
      this.yaw = Math.PI * 0.75;
    } else if (this.world.chunked) {
      this.yaw = 0; // endless world: face -z across the spawn clearing
    } else {
      // Face the middle of the world so the first view is terrain, not the edge.
      const dx = this.world.sx / 2 - this.pos.x;
      const dz = this.world.sz / 2 - this.pos.z;
      this.yaw = Math.atan2(-dx, -dz);
    }
    this.pitch = 0;
    this.fallStart = this.pos.y;
  }
  private setupMode() {
    const cfg = this.custom?.config;
    if (this.mode === "survival") {
      this.counts = { bread: 2 };
      this.hotbar = ["", "", "", "bread", "", "", "", "", ""];
      if (!this.islandsWorld) this.spawnAnimals();
      this.spawnVillagers();
      // Sky starter kit (mod): a few tools and food so the climb is fair.
      if (this.effects.skyKit) {
        this.addItem("stone_pickaxe", 1); this.addItem("stone_sword", 1); this.addItem("bread", 4); this.addItem("torch", 8);
      }
    } else if (this.mode === "creative") {
      this.hotbar = ["grass", "stone", "oak_planks", "oak_log", "glass", "torch", "wool_red", "diamond_block", "gold_block"];
      if (cfg && cfg.palette.length) {
        // A custom creative game leads with its own palette blocks.
        const lead = cfg.palette.slice(0, 9);
        this.hotbar = [...lead, ...this.hotbar.slice(lead.length)].slice(0, 9);
      }
      this.flying = true;
    } else if (this.mode === "sky") {
      this.counts = { wooden_pickaxe: 1, bread: 2 };
      this.hotbar = ["wooden_pickaxe", "", "", "bread", "", "", "", "", ""];
    } else if (this.mode === "spleef") {
      this.counts = { iron_shovel: 1 };
      this.hotbar = ["iron_shovel", "", "", "", "", "", "", "", ""];
      const n = Math.max(1, Math.min(6, cfg ? cfg.botCount : 3));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + 0.6;
        const cx = (this.meta.cx as number) + Math.cos(a) * 8;
        const cz = (this.meta.cz as number) + Math.sin(a) * 8;
        this.spawnBot(new THREE.Vector3(cx, (this.meta.floorY as number) + 1.01, cz), i, true);
      }
    } else if (this.mode === "arena") {
      this.setKit("knight");
    } else if (this.mode === "bedwars") {
      // Public queue: you are player 1 of 16. The match starts at 16/16.
      this.counts = { wooden_sword: 1, wooden_pickaxe: 1 };
      this.hotbar = ["wooden_sword", "wooden_pickaxe", "", "", "", "", "", "", ""];
      this.bwNames = ["You"];
      this.bwJoinT = 0.7;
    } else if (this.mode === "eggwars") {
      // Public match, no queue: 8 players (you + a teammate + 6 rivals) drop in at once.
      this.counts = { wooden_sword: 1, wooden_pickaxe: 1 };
      this.hotbar = ["wooden_sword", "wooden_pickaxe", "", "", "", "", "", "", ""];
      this.bwPhase = "playing";
      this.ewStartMatch();
    } else if (this.mode === "bridgeduels") {
      this.counts = { stone_sword: 1, wooden_pickaxe: 1, wool_white: 32, cooked_beef: 2 };
      this.hotbar = ["stone_sword", "wool_white", "wooden_pickaxe", "cooked_beef", "", "", "", "", ""];
      const es = this.meta.enemySpawn as [number, number, number];
      this.bdBot = this.spawnBot(new THREE.Vector3(es[0], es[1], es[2]), 1, true, 20, 3.0, 2);
      this.bdBot.name = "BridgeRival";
    } else if (this.mode === "oneblock") {
      this.counts = { wooden_pickaxe: 1, bread: 3 };
      this.hotbar = ["wooden_pickaxe", "bread", "", "", "", "", "", "", ""];
    }
    // Custom games hand over their starting items (survival-style templates).
    if (cfg && (this.mode === "survival" || this.mode === "sky")) {
      for (const s of cfg.startItems) this.addItem(s.id, s.count);
    }
  }
  private makeClouds() {
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
    const rng = (n: number) => {
      let s = n * 1234567 % 99991;
      return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    };
    const r = rng(42);
    for (let i = 0; i < 14; i++) {
      // Each cloud is a flat slab plus a smaller puff on top, so the sky
      // reads as drifting cloud shapes rather than floating planks.
      const w = 6 + r() * 10, d = 4 + r() * 6;
      const cy = 36 + r() * 9;
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1.2, d), mat);
      m.position.set(r() * 160 - 40, cy, r() * 220 - 20);
      const puff = new THREE.Mesh(new THREE.BoxGeometry(w * 0.55, 1.1, d * 0.6), mat);
      puff.position.set((r() - 0.5) * w * 0.3, 1.1, (r() - 0.5) * d * 0.3);
      m.add(puff);
      this.clouds.push(m);
      this.scene.add(m);
    }
  }

  // ---------- meshing ----------
  private buildAllChunks() {
    const CH = 16;
    if (this.streaming) {
      // Endless world: pre-load a small radius around the spawn chunk now;
      // updateStreaming fills the rest of the render distance in play.
      const R = Math.min(2, this.chunkRadius());
      const pcx = Math.floor(this.spawn[0] / CH), pcz = Math.floor(this.spawn[2] / CH);
      for (let cx = pcx - R; cx <= pcx + R; cx++)
        for (let cz = pcz - R; cz <= pcz + R; cz++)
          this.buildChunk(cx, cz);
      return;
    }
    for (let cx = 0; cx < Math.ceil(this.world.sx / CH); cx++)
      for (let cz = 0; cz < Math.ceil(this.world.sz / CH); cz++)
        this.buildChunk(cx, cz);
  }
  /** Rendered water surface height (0..1 of the cell) from the sim level. */
  private waterHeightAt(x: number, y: number, z: number): number {
    const key = `${x},${y},${z}`;
    if (this.waterFalling.has(key)) return 0.94;
    const lvl = this.waterLevel.get(key) ?? 0;
    return 0.9 - lvl * 0.1;
  }
  private buildChunk(cx: number, cz: number) {
    const CH = 16;
    const key = `${cx},${cz}`;
    const firstBuild = !this.chunkMeshes.has(key);
    const old = this.chunkMeshes.get(key);
    if (old) for (const m of old) { this.worldGroup.remove(m); m.geometry.dispose(); }
    const meshes: THREE.Mesh[] = [];
    const pos: number[] = [], norm: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [];
    const xpos: number[] = [], xnorm: number[] = [], xuv: number[] = [], xcol: number[] = [], xidx: number[] = [];
    const wpos: number[] = [], wnorm: number[] = [], wuv: number[] = [], widx: number[] = [];
    const world = this.world;
    const x0 = cx * CH, z0 = cz * CH;
    const x1 = Math.min(world.sx, x0 + CH), z1 = Math.min(world.sz, z0 + CH);

    // One cube face with per-corner ambient occlusion: corners tucked
    // against other blocks darken, which gives every structure soft
    // contact shadows without a shadow-map pass.
    const emitCubeFace = (x: number, y: number, z: number, id: string, def: BlockDef, face: (typeof FACES)[number]) => {
      const nx = x + face.dir[0], ny = y + face.dir[1], nz = z + face.dir[2];
      const nid = world.get(nx, ny, nz);
      if (nid !== "water" && nid) {
        if (isOpaqueCube(nid)) return;
        if (nid === "glass" && id === "glass") return;
      }
      const tileName = def.tiles[face.tile] ?? def.tiles[1];
      const t = tileUV(tileName);
      const flip = NATURAL_IDS.has(id) ? Math.floor(cellHash(x, y, z) * 4) : 0;
      const axis = face.dir[0] !== 0 ? 0 : face.dir[1] !== 0 ? 1 : 2;
      const t1 = (axis + 1) % 3, t2 = (axis + 2) % 3;
      const occl = (ox: number, oy: number, oz: number) => (isOpaqueCube(world.get(ox, oy, oz)) ? 1 : 0);
      const aos: number[] = [];
      for (const c of face.corners) {
        const o1 = [0, 0, 0], o2 = [0, 0, 0], oc = [0, 0, 0];
        o1[t1] = c.pos[t1] === 1 ? 1 : -1;
        o2[t2] = c.pos[t2] === 1 ? 1 : -1;
        oc[t1] = o1[t1]; oc[t2] = o2[t2];
        const s1 = occl(nx + o1[0]!, ny + o1[1]!, nz + o1[2]!);
        const s2 = occl(nx + o2[0]!, ny + o2[1]!, nz + o2[2]!);
        const cc = occl(nx + oc[0]!, ny + oc[1]!, nz + oc[2]!);
        aos.push(s1 && s2 ? 0 : 3 - (s1 + s2 + cc));
      }
      const ndx = pos.length / 3;
      face.corners.forEach((c, i) => {
        pos.push(x + c.pos[0], y + c.pos[1], z + c.pos[2]);
        norm.push(face.dir[0], face.dir[1], face.dir[2]);
        let uu = c.uv[0], vv = c.uv[1];
        if (flip === 1) uu = 1 - uu;
        else if (flip === 2) vv = 1 - vv;
        else if (flip === 3) { uu = 1 - uu; vv = 1 - vv; }
        uv.push(uu === 0 ? t.u0 : t.u1, vv === 0 ? t.v0 : t.v1);
        const s = face.shade * (id === "glass" ? 1 : AO_SHADE[aos[i]!]!);
        col.push(s, s, s);
      });
      // Flip the quad diagonal toward the brighter pair to keep the AO
      // gradient smooth (classic voxel-AO anisotropy fix).
      if ((aos[0]! + aos[3]!) > (aos[1]! + aos[2]!)) idx.push(ndx, ndx + 1, ndx + 3, ndx, ndx + 3, ndx + 2);
      else idx.push(ndx, ndx + 1, ndx + 2, ndx + 2, ndx + 1, ndx + 3);
    };

    // A shaped block (slab, stair step, torch, door…) drawn box by box.
    const emitShaped = (x: number, y: number, z: number, id: string, def: BlockDef) => {
      const orient = this.orient.get(`${x},${y},${z}`) ?? 0;
      const sideFromTop = SLAB_IDS.has(id) || STAIR_IDS.has(id);
      for (const b of shapeBoxes(id, orient)) {
        for (const face of FACES) {
          const axis = face.dir[0] !== 0 ? 0 : face.dir[1] !== 0 ? 1 : 2;
          const plane = face.dir[axis]! > 0 ? b.max[axis]! : b.min[axis]!;
          const atBoundary = face.dir[axis]! > 0 ? plane > 0.999 : plane < 0.001;
          if (atBoundary) {
            const nid = world.get(x + face.dir[0], y + face.dir[1], z + face.dir[2]);
            if (isOpaqueCube(nid)) continue;
          }
          const tileName = face.tile === 1 && sideFromTop ? def.tiles[0] : (def.tiles[face.tile] ?? def.tiles[1]);
          const t = tileUV(tileName);
          const ndx = pos.length / 3;
          for (const c of face.corners) {
            pos.push(
              x + b.min[0] + c.pos[0] * (b.max[0] - b.min[0]),
              y + b.min[1] + c.pos[1] * (b.max[1] - b.min[1]),
              z + b.min[2] + c.pos[2] * (b.max[2] - b.min[2]),
            );
            norm.push(face.dir[0], face.dir[1], face.dir[2]);
            uv.push(c.uv[0] === 0 ? t.u0 : t.u1, c.uv[1] === 0 ? t.v0 : t.v1);
            col.push(face.shade, face.shade, face.shade);
          }
          idx.push(ndx, ndx + 1, ndx + 2, ndx + 2, ndx + 1, ndx + 3);
        }
      }
    };

    // Crossed sprite planes for flowers and wheat.
    const emitCross = (x: number, y: number, z: number, tileName: string) => {
      const t = tileUV(tileName);
      const quads: [number, number, number][][] = [
        [[0, 0, 0], [1, 0, 1], [1, 1, 1], [0, 1, 0]],
        [[1, 0, 0], [0, 0, 1], [0, 1, 1], [1, 1, 0]],
      ];
      for (const q of quads) {
        const ndx = xpos.length / 3;
        q.forEach((p, i) => {
          xpos.push(x + p[0]!, y + p[1]!, z + p[2]!);
          xnorm.push(0, 1, 0);
          xuv.push(i === 0 || i === 3 ? t.u0 : t.u1, i < 2 ? t.v0 : t.v1);
          xcol.push(0.92, 0.92, 0.92);
        });
        xidx.push(ndx, ndx + 1, ndx + 2, ndx, ndx + 2, ndx + 3);
      }
    };

    // Water: surface height follows the flow level, sides step down
    // between cells of different levels, UVs are world-based so the
    // scrolling current texture flows continuously across blocks.
    const wquad = (verts: [number, number, number][], n: [number, number, number], uvs: [number, number][]) => {
      const ndx = wpos.length / 3;
      verts.forEach((v, i) => {
        wpos.push(v[0], v[1], v[2]);
        wnorm.push(n[0], n[1], n[2]);
        wuv.push(uvs[i]![0], uvs[i]![1]);
      });
      widx.push(ndx, ndx + 1, ndx + 2, ndx, ndx + 2, ndx + 3);
    };
    const emitWater = (x: number, y: number, z: number) => {
      const h = this.waterHeightAt(x, y, z);
      const yT = y + h;
      // Windings matter: the water material is DoubleSide, and three.js
      // flips the shading normal of back faces — a downward-wound top
      // face would be lit as if it faced the ground (near-black).
      if (world.get(x, y + 1, z) !== "water") {
        wquad(
          [[x, yT, z], [x, yT, z + 1], [x + 1, yT, z + 1], [x + 1, yT, z]],
          [0, 1, 0],
          [[x, z], [x, z + 1], [x + 1, z + 1], [x + 1, z]],
        );
      }
      const below = world.get(x, y - 1, z);
      if (below !== "water" && !isOpaqueCube(below)) {
        wquad(
          [[x, y, z], [x + 1, y, z], [x + 1, y, z + 1], [x, y, z + 1]],
          [0, -1, 0],
          [[x, z], [x + 1, z], [x + 1, z + 1], [x, z + 1]],
        );
      }
      const sides: { d: [number, number, number]; mk: (yB: number) => { v: [number, number, number][]; uv: [number, number][] } }[] = [
        { d: [1, 0, 0], mk: (yB) => ({ v: [[x + 1, yB, z + 1], [x + 1, yB, z], [x + 1, yT, z], [x + 1, yT, z + 1]], uv: [[z + 1, yB], [z, yB], [z, yT], [z + 1, yT]] }) },
        { d: [-1, 0, 0], mk: (yB) => ({ v: [[x, yB, z], [x, yB, z + 1], [x, yT, z + 1], [x, yT, z]], uv: [[z, yB], [z + 1, yB], [z + 1, yT], [z, yT]] }) },
        { d: [0, 0, 1], mk: (yB) => ({ v: [[x, yB, z + 1], [x + 1, yB, z + 1], [x + 1, yT, z + 1], [x, yT, z + 1]], uv: [[x, yB], [x + 1, yB], [x + 1, yT], [x, yT]] }) },
        { d: [0, 0, -1], mk: (yB) => ({ v: [[x + 1, yB, z], [x, yB, z], [x, yT, z], [x + 1, yT, z]], uv: [[x + 1, yB], [x, yB], [x, yT], [x + 1, yT]] }) },
      ];
      for (const s of sides) {
        const nx = x + s.d[0], nz = z + s.d[2];
        const nid = world.get(nx, y, nz);
        if (isOpaqueCube(nid)) continue;
        let yB = y;
        if (nid === "water") {
          const nh = this.waterHeightAt(nx, y, nz);
          if (nh >= h - 0.001) continue;
          yB = y + nh;
        }
        const { v, uv: suv } = s.mk(yB);
        wquad(v, s.d, suv);
      }
    };

    for (let y = 0; y < world.sy; y++) for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) {
      const id = world.get(x, y, z);
      if (!id) continue;
      const def = BLOCK_MAP.get(id);
      if (!def) continue;
      if (id === "water") {
        // Natural water (worldgen lakes, saved worlds) starts as a
        // source — but ONLY on this chunk's first build. On a remesh the
        // sim already owns every flowing cell here; re-registering one
        // as a source would make streams impossible to drain.
        const wkey = `${x},${y},${z}`;
        if (firstBuild && !this.waterLevel.has(wkey)) {
          this.waterLevel.set(wkey, 0);
          this.waterSource.add(wkey);
        }
        emitWater(x, y, z);
        continue;
      }
      const sprite = CROSS_SPRITES[id];
      if (sprite) { emitCross(x, y, z, sprite); continue; }
      if (isShaped(id)) { emitShaped(x, y, z, id, def); continue; }
      for (const face of FACES) emitCubeFace(x, y, z, id, def, face);
    }
    const mk = (P: number[], N: number[], U: number[], I: number[], C: number[] | null, mat: THREE.Material) => {
      if (I.length === 0) return;
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2));
      if (C) g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3));
      g.setIndex(I);
      const mesh = new THREE.Mesh(g, mat);
      mesh.matrixAutoUpdate = false;
      meshes.push(mesh);
      this.worldGroup.add(mesh);
    };
    mk(pos, norm, uv, idx, col, new THREE.MeshLambertMaterial({ map: this.atlasTex, vertexColors: true, alphaTest: 0.5 }));
    mk(xpos, xnorm, xuv, xidx, xcol, this.crossMat);
    mk(wpos, wnorm, wuv, widx, null, this.waterMat);
    this.chunkMeshes.set(key, meshes);
  }
  private rebuildAt(x: number, z: number) {
    const CH = 16;
    const cx = Math.floor(x / CH), cz = Math.floor(z / CH);
    // In a streaming world only loaded chunks have meshes to rebuild; an
    // unloaded chunk picks the edit up from the world data when it loads.
    const loaded = (mx: number, mz: number) => !this.streaming || this.chunkMeshes.has(`${mx},${mz}`);
    const lx = x - cx * CH, lz = z - cz * CH;
    if (loaded(cx, cz)) this.buildChunk(cx, cz);
    if (lx === 0 && loaded(cx - 1, cz)) this.buildChunk(cx - 1, cz);
    if (lx === CH - 1 && loaded(cx + 1, cz)) this.buildChunk(cx + 1, cz);
    if (lz === 0 && loaded(cx, cz - 1)) this.buildChunk(cx, cz - 1);
    if (lz === CH - 1 && loaded(cx, cz + 1)) this.buildChunk(cx, cz + 1);
  }
  private setBlock(x: number, y: number, z: number, id: string, record = true) {
    const old = this.world.get(x, y, z);
    this.world.set(x, y, z, id);
    // Water bookkeeping comes before the remesh so heights render right:
    // placed water is a source, removed water wakes its neighbours up.
    const key = `${x},${y},${z}`;
    if (id === "water") {
      this.waterLevel.set(key, 0);
      this.waterSource.add(key);
      this.waterFalling.delete(key);
      this.enqueueWater(x, y, z);
    } else {
      if (old === "water") {
        this.waterLevel.delete(key);
        this.waterSource.delete(key);
        this.waterFalling.delete(key);
      }
      if (id === "") this.orient.delete(key);
    }
    if (old === "water" || id === "water" || this.nearWater(x, y, z)) {
      this.enqueueWater(x, y, z);
      this.enqueueWaterNeighbors(x, y, z);
    }
    // Observers pulse when the block in front of them changes.
    if (!this.rsBusy && id !== "observer_on" && old !== "observer_on") {
      const faceDirs = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]] as const;
      for (let di = 0; di < 4; di++) {
        const [dx, , dz] = faceDirs[di]!;
        const ox = x - dx, oz = z - dz;
        if (this.world.get(ox, y, oz) === "observer" && ((this.orient.get(`${ox},${y},${oz}`) ?? 0) & 3) === di) {
          this.observerUntil.set(`${ox},${y},${oz}`, this.elapsed + 0.35);
          this.setBlock(ox, y, oz, "observer_on", false);
        }
      }
    }
    this.rebuildAt(x, z);
    if (record && (this.mode === "survival" || this.mode === "creative" || this.mode === "sky" || this.mode === "oneblock")) {
      this.events.onEdit(`${x},${y},${z}`, id);
    }
    // Redstone: any circuit block changing re-evaluates the neighbourhood.
    if (Engine.RS_IDS.has(id) || Engine.RS_IDS.has(old)) this.refreshRedstone(x, y, z);
  }

  // ---------- flowing water simulation ----------
  // A bounded cellular fluid sim: sources (level 0) feed falling water
  // straight down and flowing water sideways at level+1, up to level 7.
  // Unsupported water thins one level per step and dries up, so damming a
  // stream drains it and breaching a dam lets it pour through. Only cells
  // in loaded chunks are ever simulated, and each step has a work budget.
  private static WKEY(x: number, y: number, z: number) { return `${x},${y},${z}`; }
  private nearWater(x: number, y: number, z: number): boolean {
    return this.world.get(x + 1, y, z) === "water" || this.world.get(x - 1, y, z) === "water"
      || this.world.get(x, y + 1, z) === "water" || this.world.get(x, y - 1, z) === "water"
      || this.world.get(x, y, z + 1) === "water" || this.world.get(x, y, z - 1) === "water";
  }
  private enqueueWater(x: number, y: number, z: number) {
    const key = Engine.WKEY(x, y, z);
    if (this.waterQueued.has(key)) return;
    this.waterQueued.add(key);
    this.waterQueue.push(key);
  }
  private enqueueWaterNeighbors(x: number, y: number, z: number) {
    this.enqueueWater(x + 1, y, z); this.enqueueWater(x - 1, y, z);
    this.enqueueWater(x, y + 1, z); this.enqueueWater(x, y - 1, z);
    this.enqueueWater(x, y, z + 1); this.enqueueWater(x, y, z - 1);
  }
  /** Sim may only touch cells whose chunk mesh is loaded (all cells in
   * fixed-size worlds, the streamed radius in endless worlds). */
  private cellActive(x: number, z: number): boolean {
    if (!this.streaming) return true;
    return this.chunkMeshes.has(`${Math.floor(x / 16)},${Math.floor(z / 16)}`);
  }
  private markWaterDirty(x: number, z: number) {
    this.waterDirtyChunks.add(`${Math.floor(x / 16)},${Math.floor(z / 16)}`);
  }
  /** Level a neighbouring cell can support this one with, or Infinity.
   * A supporter must itself be resting on something solid or on settled
   * water — not on air, and not on falling water. (Resting on a falling
   * column would let a second layer of water flow along the top of a
   * stream and stack up layer by layer.) */
  private supporterLevel(x: number, y: number, z: number): number {
    if (this.world.get(x, y, z) !== "water") return Infinity;
    const below = this.world.get(x, y - 1, z);
    if (below === "") return Infinity;
    if (below === "water" && this.waterFalling.has(Engine.WKEY(x, y - 1, z))) return Infinity;
    return this.waterLevel.get(Engine.WKEY(x, y, z)) ?? 0;
  }
  private simSetWater(x: number, y: number, z: number, level: number, falling: boolean) {
    const key = Engine.WKEY(x, y, z);
    this.world.setTransient(x, y, z, "water");
    this.waterLevel.set(key, level);
    if (falling) this.waterFalling.add(key); else this.waterFalling.delete(key);
    this.markWaterDirty(x, z);
    this.enqueueWater(x, y, z);
    this.enqueueWaterNeighbors(x, y, z);
  }
  private simClearWater(x: number, y: number, z: number) {
    const key = Engine.WKEY(x, y, z);
    this.world.setTransient(x, y, z, "");
    this.waterLevel.delete(key);
    this.waterSource.delete(key);
    this.waterFalling.delete(key);
    this.markWaterDirty(x, z);
    this.enqueueWaterNeighbors(x, y, z);
  }
  /** Let the water at (x,y,z) flow: down first (a waterfall), then
   * sideways at level+1 once it has something to rest on. */
  private spreadWater(x: number, y: number, z: number, level: number) {
    const below = this.world.get(x, y - 1, z);
    if (below === "") {
      if (this.cellActive(x, z)) this.simSetWater(x, y - 1, z, level, true);
      return;
    }
    if (level >= 7) return;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx, nz = z + dz;
      if (this.world.get(nx, y, nz) === "" && this.cellActive(nx, nz)) {
        this.simSetWater(nx, y, nz, level + 1, false);
      }
    }
  }
  private evalWaterCell(x: number, y: number, z: number) {
    const key = Engine.WKEY(x, y, z);
    const level = this.waterLevel.get(key) ?? 0;
    if (this.waterSource.has(key)) {
      if (level !== 0) { this.waterLevel.set(key, 0); this.markWaterDirty(x, z); }
      this.waterFalling.delete(key);
      this.spreadWater(x, y, z, 0);
      return;
    }
    const above = this.world.get(x, y + 1, z);
    if (above === "water") {
      // Fed from above: falling water. Falling doesn't use up flow
      // distance — when it lands it spreads fresh (level 0 here), the
      // way a real waterfall feeds its pool.
      if (!this.waterFalling.has(key) || level !== 0) {
        this.waterFalling.add(key);
        this.waterLevel.set(key, 0);
        this.markWaterDirty(x, z);
        this.enqueueWaterNeighbors(x, y, z);
      }
      this.spreadWater(x, y, z, 0);
      return;
    }
    if (this.waterFalling.has(key)) { this.waterFalling.delete(key); this.markWaterDirty(x, z); }
    // Justified level: one more than the best-supported neighbour.
    let best = Infinity;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      best = Math.min(best, this.supporterLevel(x + dx, y, z + dz));
    }
    const expected = best + 1;
    if (expected > 7) {
      // No support left: thin out one step at a time, then dry up.
      if (level >= 7) { this.simClearWater(x, y, z); return; }
      this.waterLevel.set(key, level + 1);
      this.markWaterDirty(x, z);
      this.enqueueWater(x, y, z);
      this.enqueueWaterNeighbors(x, y, z);
      return;
    }
    if (level > expected) {
      this.waterLevel.set(key, level - 1); // settle one step per tick
      this.markWaterDirty(x, z);
      this.enqueueWater(x, y, z);
      this.enqueueWaterNeighbors(x, y, z);
      return;
    }
    if (level < expected) {
      // Thinning toward the justified level: neighbours must re-check
      // their own justification against the new level, or a mutually
      // supporting cluster would freeze mid-drain and never dry up.
      this.waterLevel.set(key, expected);
      this.markWaterDirty(x, z);
      this.enqueueWaterNeighbors(x, y, z);
    }
    this.spreadWater(x, y, z, expected);
  }
  private evalEmptyCell(x: number, y: number, z: number) {
    // Water above falls in on its own step; here we only catch sideways
    // inflow so a freshly mined gap beside a stream fills promptly.
    if (this.world.get(x, y + 1, z) === "water") { this.enqueueWater(x, y + 1, z); return; }
    let best = Infinity;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      best = Math.min(best, this.supporterLevel(x + dx, y, z + dz));
    }
    if (best + 1 <= 7 && this.cellActive(x, z)) this.simSetWater(x, y, z, best + 1, false);
  }
  private stepWaterSim() {
    let budget = 400;
    while (budget-- > 0 && this.waterQueue.length > 0) {
      const key = this.waterQueue.shift()!;
      this.waterQueued.delete(key);
      const [x, y, z] = key.split(",").map(Number);
      if (x === undefined || y === undefined || z === undefined) continue;
      if (!this.cellActive(x, z)) continue;
      if (Math.abs(x - this.pos.x) > 56 || Math.abs(z - this.pos.z) > 56) continue;
      const id = this.world.get(x, y, z);
      if (id === "water") this.evalWaterCell(x, y, z);
      else if (id === "") this.evalEmptyCell(x, y, z);
      else {
        // Stale bookkeeping for a cell that is no longer water.
        this.waterLevel.delete(key);
        this.waterSource.delete(key);
        this.waterFalling.delete(key);
      }
    }
    // Remesh the chunks the flow changed (a few per step at most).
    let rebuilt = 0;
    for (const ck of [...this.waterDirtyChunks]) {
      this.waterDirtyChunks.delete(ck);
      if (rebuilt++ >= 8) { this.waterDirtyChunks.add(ck); continue; }
      const [cx, cz] = ck.split(",").map(Number);
      if (cx === undefined || cz === undefined) continue;
      if (this.streaming && !this.chunkMeshes.has(ck)) continue;
      this.buildChunk(cx, cz);
    }
  }

  /** Gentle current at a point: water pushes toward thinner (higher
   * level) neighbours and downward inside a waterfall. */
  private waterCurrent(x: number, y: number, z: number): THREE.Vector3 {
    const push = new THREE.Vector3();
    const cx = Math.floor(x), cy = Math.floor(y), cz = Math.floor(z);
    if (this.world.get(cx, cy, cz) !== "water") return push;
    const lvl = this.waterLevel.get(Engine.WKEY(cx, cy, cz)) ?? 0;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const n = this.world.get(cx + dx, cy, cz + dz);
      if (n === "water") {
        const nl = this.waterLevel.get(Engine.WKEY(cx + dx, cy, cz + dz)) ?? 0;
        if (nl > lvl) { push.x += dx * (nl - lvl); push.z += dz * (nl - lvl); }
      } else if (n === "" && this.world.get(cx + dx, cy - 1, cz + dz) === "") {
        push.x += dx * 1.5; push.z += dz * 1.5; // spilling over an edge
      }
    }
    if (this.waterFalling.has(Engine.WKEY(cx, cy, cz))) push.y -= 1.2;
    if (push.lengthSq() > 0) push.normalize().multiplyScalar(0.85);
    return push;
  }

  // ---------- collision / physics ----------
  private moveBody(p: THREE.Vector3, v: THREE.Vector3, dt: number, height = 1.8, wasGrounded = false): { grounded: boolean } {
    let grounded = false;
    // Step assist (climbing slabs / stair steps) may ONLY lift a body that
    // is standing on the ground. The moment a body leaves an edge it is
    // airborne, support clears, and no later substep or frame can lift it
    // back — walking off a ledge always means falling, crouched or not.
    // (An ungated assist could catch a falling body that grazes a block
    // side and pop it back onto the ledge, which read in-game as crouching
    // refusing to fall off edges.)
    let support = wasGrounded;
    const steps = Math.max(1, Math.ceil((Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)) * dt) / 0.08));
    const sdt = dt / steps;
    for (let s = 0; s < steps; s++) {
      // X (with step assist: walk up slabs and stair steps, ≤0.55 high,
      // when there is headroom — full walls still block)
      p.x += v.x * sdt;
      if (this.collidesH(p, height)) {
        if (support) {
          p.y += 0.55;
          if (this.collidesH(p, height)) { p.y -= 0.55; p.x -= v.x * sdt; v.x = 0; }
        } else { p.x -= v.x * sdt; v.x = 0; }
      }
      // Z
      p.z += v.z * sdt;
      if (this.collidesH(p, height)) {
        if (support) {
          p.y += 0.55;
          if (this.collidesH(p, height)) { p.y -= 0.55; p.z -= v.z * sdt; v.z = 0; }
        } else { p.z -= v.z * sdt; v.z = 0; }
      }
      // Y
      p.y += v.y * sdt;
      let subGround = false;
      if (this.collidesH(p, height)) {
        if (v.y < 0) { grounded = true; subGround = true; }
        p.y -= v.y * sdt; v.y = 0;
      }
      support = subGround;
    }
    return { grounded };
  }
  private collidesH(p: THREE.Vector3, height: number): boolean {
    // AABB against each block's real shape: you stand ON a slab's half
    // height, climb stairs step by step, and walk straight through
    // torches and flowers.
    const r = 0.3;
    const minX = p.x - r, maxX = p.x + r;
    const minY = p.y, maxY = p.y + height;
    const minZ = p.z - r, maxZ = p.z + r;
    const x0 = Math.floor(minX), x1 = Math.floor(maxX);
    const y0 = Math.floor(minY), y1 = Math.floor(maxY);
    const z0 = Math.floor(minZ), z1 = Math.floor(maxZ);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
      const id = this.world.get(x, y, z);
      if (!id || id === "water") continue;
      const boxes = collisionBoxes(id, this.orient.get(`${x},${y},${z}`) ?? 0);
      for (const b of boxes) {
        if (x + b.max[0] <= minX || x + b.min[0] >= maxX) continue;
        if (y + b.max[1] <= minY || y + b.min[1] >= maxY) continue;
        if (z + b.max[2] <= minZ || z + b.min[2] >= maxZ) continue;
        return true;
      }
    }
    return false;
  }
  private blockAtFeet(dx = 0, dy = 0, dz = 0): string {
    return this.world.get(Math.floor(this.pos.x + dx), Math.floor(this.pos.y + dy), Math.floor(this.pos.z + dz));
  }

  // ---------- raycast ----------
  private raycast(maxDist = 7): { x: number; y: number; z: number; nx: number; ny: number; nz: number; id: string } | null {
    const dir = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(this.pitch, this.yaw, 0, "YXZ"));
    const origin = this.pos.clone(); origin.y += this.eyeHeight();
    let x = Math.floor(origin.x), y = Math.floor(origin.y), z = Math.floor(origin.z);
    const stepX = dir.x > 0 ? 1 : -1, stepY = dir.y > 0 ? 1 : -1, stepZ = dir.z > 0 ? 1 : -1;
    const tdX = dir.x !== 0 ? Math.abs(1 / dir.x) : Infinity;
    const tdY = dir.y !== 0 ? Math.abs(1 / dir.y) : Infinity;
    const tdZ = dir.z !== 0 ? Math.abs(1 / dir.z) : Infinity;
    let tmX = tdX === Infinity ? Infinity : (dir.x > 0 ? (x + 1 - origin.x) : (origin.x - x)) * tdX;
    let tmY = tdY === Infinity ? Infinity : (dir.y > 0 ? (y + 1 - origin.y) : (origin.y - y)) * tdY;
    let tmZ = tdZ === Infinity ? Infinity : (dir.z > 0 ? (z + 1 - origin.z) : (origin.z - z)) * tdZ;
    let nx = 0, ny = 0, nz = 0, t = 0;
    for (let i = 0; i < 128; i++) {
      const id = this.world.get(x, y, z);
      if (id && id !== "water" && (i > 0 || true)) {
        if (t > 0) return { x, y, z, nx, ny, nz, id };
      }
      if (tmX < tmY && tmX < tmZ) { x += stepX; t = tmX; tmX += tdX; nx = -stepX; ny = 0; nz = 0; }
      else if (tmY < tmZ) { y += stepY; t = tmY; tmY += tdY; nx = 0; ny = -stepY; nz = 0; }
      else { z += stepZ; t = tmZ; tmZ += tdZ; nx = 0; ny = 0; nz = -stepZ; }
      if (t > maxDist) return null;
    }
    return null;
  }

  /** First water cell along the view ray (for the empty bucket). A solid
   * block in the way means the water behind it can't be reached. */
  private raycastFluid(maxDist = 6): { x: number; y: number; z: number } | null {
    const dir = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(this.pitch, this.yaw, 0, "YXZ"));
    const origin = this.pos.clone(); origin.y += this.eyeHeight();
    let x = Math.floor(origin.x), y = Math.floor(origin.y), z = Math.floor(origin.z);
    const stepX = dir.x > 0 ? 1 : -1, stepY = dir.y > 0 ? 1 : -1, stepZ = dir.z > 0 ? 1 : -1;
    const tdX = dir.x !== 0 ? Math.abs(1 / dir.x) : Infinity;
    const tdY = dir.y !== 0 ? Math.abs(1 / dir.y) : Infinity;
    const tdZ = dir.z !== 0 ? Math.abs(1 / dir.z) : Infinity;
    let tmX = tdX === Infinity ? Infinity : (dir.x > 0 ? (x + 1 - origin.x) : (origin.x - x)) * tdX;
    let tmY = tdY === Infinity ? Infinity : (dir.y > 0 ? (y + 1 - origin.y) : (origin.y - y)) * tdY;
    let tmZ = tdZ === Infinity ? Infinity : (dir.z > 0 ? (z + 1 - origin.z) : (origin.z - z)) * tdZ;
    let t = 0;
    for (let i = 0; i < 128; i++) {
      const id = this.world.get(x, y, z);
      if (id === "water" && t > 0) return { x, y, z };
      if (id && id !== "water" && t > 0) return null;
      if (tmX < tmY && tmX < tmZ) { x += stepX; t = tmX; tmX += tdX; }
      else if (tmY < tmZ) { y += stepY; t = tmY; tmY += tdY; }
      else { z += stepZ; t = tmZ; tmZ += tdZ; }
      if (t > maxDist) return null;
    }
    return null;
  }

  // ---------- input ----------
  private onKeyDown = (e: KeyboardEvent) => {
    if (this.uiOpen) return;
    if (e.code === "Enter") { e.preventDefault(); return; } // there is deliberately no chat to open
    this.sfx.ensure();
    this.started = true;
    // Sprint is a double-tap of W (Shift is crouch now): latch sprint on
    // the second tap and keep it while W stays held.
    if (e.code === "KeyW" && !e.repeat) {
      if (this.elapsed - this.lastWTapAt < 0.28) this.sprintLatch = true;
      this.lastWTapAt = this.elapsed;
    }
    this.keys.add(e.code);
    this.noteParkourStart();
    if (e.code.startsWith("Digit")) {
      const n = Number(e.code.slice(5));
      if (n >= 1 && n <= 9) this.select(n - 1);
    }
    if (e.code === "KeyE") {
      e.preventDefault();
      if (!this.crouching) this.events.onInventoryRequest();
    }
    if (e.code === "KeyR") this.reloadGun();
    if (e.code === "KeyM") this.events.onMapRequest();
    if (e.code === "KeyT") this.toggleThirdPerson();
    if (e.code === "KeyZ") this.playEmote("wave");
    if (e.code === "KeyX") this.playEmote("dance");
    if (e.code === "KeyG") this.playEmote("spin");
    if (e.code === "KeyV") this.playEmote("sit");
    if (e.code === "KeyB") this.playEmote("bow");
    if (e.code === "KeyB" && this.teamBattle) {
      e.preventDefault();
      window.dispatchEvent(new CustomEvent("voxelcraft-open-shop"));
    }
    if (e.code === "KeyN") this.playEmote("cheer");
    if (e.code === "KeyF" && this.creative) this.flying = !this.flying;
    if (e.code === "Space") e.preventDefault();
  };
  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
    if (e.code === "KeyW") this.sprintLatch = false;
  };
  private onMouseMove = (e: MouseEvent) => {
    if (this.locked) {
      const s = 0.0022 * this.settings.sensitivity;
      this.yaw -= e.movementX * s;
      this.pitch -= e.movementY * s;
      this.pitch = Math.max(-1.55, Math.min(1.55, this.pitch));
      return;
    }
    // Drag-look fallback: holding the left button and moving the mouse turns
    // the view. A press that barely moves still mines / attacks.
    if (this.dragLook && this.dragging) {
      const dx = e.clientX - this.lastDrag.x;
      const dy = e.clientY - this.lastDrag.y;
      this.lastDrag = { x: e.clientX, y: e.clientY };
      if (!this.dragMoved && Math.hypot(e.clientX - this.dragStart.x, e.clientY - this.dragStart.y) > 6) {
        this.dragMoved = true;
        this.mineHeld = false;
        this.resetMine();
      }
      if (this.dragMoved) {
        const s = 0.0042 * this.settings.sensitivity;
        this.yaw -= dx * s;
        this.pitch -= dy * s;
        this.pitch = Math.max(-1.55, Math.min(1.55, this.pitch));
      }
    }
  };
  private onMouseDown = (e: MouseEvent) => {
    this.sfx.ensure();
    if (this.isTouch()) return;
    if (!this.locked && !this.dragLook) {
      if (!this.uiOpen && !this.finishedFlag && !this.deadFlag) { this.started = true; this.lockPointer(); }
      return;
    }
    if (this.uiOpen || this.finishedFlag || this.deadFlag) return;
    this.started = true;
    if (this.dragLook && !this.locked) {
      // A fresh click is a fresh chance at a real mouse lock — an earlier
      // refusal may only have been Chrome's post-Esc cooldown.
      this.lockPointer();
      if (e.button === 0) {
        this.dragging = true;
        this.dragMoved = false;
        this.dragStart = { x: e.clientX, y: e.clientY };
        this.lastDrag = { x: e.clientX, y: e.clientY };
        this.pressAttack();
      }
      if (e.button === 2) this.doUse();
      return;
    }
    if (e.button === 0) this.pressAttack();
    if (e.button === 2) this.doUse();
  };
  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) { this.dragging = false; this.mineHeld = false; this.resetMine(); }
  };
  private onLockChange = () => {
    this.locked = document.pointerLockElement === this.canvas;
    if (this.locked) {
      if (this.lockTimer) { clearTimeout(this.lockTimer); this.lockTimer = null; }
      this.dragLook = false;
      this.dragging = false;
    } else if (this.started && !this.dragLook && !this.uiOpen && !this.finishedFlag && !this.deadFlag) {
      this.events.onPauseChange(true);
    }
    this.pushHud();
  };
  private onLockError = () => this.enterDragFallback();
  private onWheel = (e: WheelEvent) => {
    if (!this.locked && !this.dragLook) return;
    const d = e.deltaY > 0 ? 1 : -1;
    this.select((this.selected + d + 9) % 9);
  };
  private touchLookId: number | null = null;
  private touchLast = { x: 0, y: 0 };
  private onTouchStart = (e: TouchEvent) => {
    this.sfx.ensure();
    this.started = true;
    for (const t of Array.from(e.changedTouches)) {
      if (t.clientX > window.innerWidth * 0.4 && this.touchLookId === null) {
        this.touchLookId = t.identifier;
        this.touchLast = { x: t.clientX, y: t.clientY };
      }
    }
  };
  private onTouchMove = (e: TouchEvent) => {
    e.preventDefault();
    for (const t of Array.from(e.changedTouches)) {
      if (t.identifier === this.touchLookId) {
        const s = 0.0042 * this.settings.sensitivity;
        this.yaw -= (t.clientX - this.touchLast.x) * s;
        this.pitch -= (t.clientY - this.touchLast.y) * s;
        this.pitch = Math.max(-1.55, Math.min(1.55, this.pitch));
        this.touchLast = { x: t.clientX, y: t.clientY };
      }
    }
  };
  private onTouchEnd = (e: TouchEvent) => {
    for (const t of Array.from(e.changedTouches)) {
      if (t.identifier === this.touchLookId) this.touchLookId = null;
    }
  };
  private onCtxMenu = (e: Event) => e.preventDefault();
  private resize = () => {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  };
  private bindInput() {
    if (this.preview) return;
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("mousemove", this.onMouseMove);
    window.addEventListener("mouseup", this.onMouseUp);
    window.addEventListener("wheel", this.onWheel);
    document.addEventListener("pointerlockchange", this.onLockChange);
    document.addEventListener("pointerlockerror", this.onLockError);
    this.canvas.addEventListener("mousedown", this.onMouseDown);
    this.canvas.addEventListener("contextmenu", this.onCtxMenu);
    this.canvas.addEventListener("touchstart", this.onTouchStart, { passive: true });
    this.canvas.addEventListener("touchmove", this.onTouchMove, { passive: false });
    this.canvas.addEventListener("touchend", this.onTouchEnd);
    this.canvas.addEventListener("touchcancel", this.onTouchEnd);
  }
  private unbindInput() {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("mousemove", this.onMouseMove);
    window.removeEventListener("mouseup", this.onMouseUp);
    window.removeEventListener("wheel", this.onWheel);
    document.removeEventListener("pointerlockchange", this.onLockChange);
    document.removeEventListener("pointerlockerror", this.onLockError);
    this.canvas.removeEventListener("mousedown", this.onMouseDown);
    this.canvas.removeEventListener("contextmenu", this.onCtxMenu);
    this.canvas.removeEventListener("touchstart", this.onTouchStart);
    this.canvas.removeEventListener("touchmove", this.onTouchMove);
    this.canvas.removeEventListener("touchend", this.onTouchEnd);
    this.canvas.removeEventListener("touchcancel", this.onTouchEnd);
  }

  // ---------- actions ----------
  private heldItem() {
    const id = this.hotbar[this.selected] ?? "";
    return id ? ITEM_MAP.get(id) : undefined;
  }
  private heldId(): string { return this.hotbar[this.selected] ?? ""; }
  private noteParkourStart() {
    if (this.mode === "parkour" && this.parkourStart < 0 && !this.finishedFlag) {
      this.parkourStart = this.elapsed;
    }
  }
  private pressAttack() {
    this.noteParkourStart();
    // Melee / bow handled through mining button: first check bots in reach.
    if (this.mode === "arena" || this.mode === "survival" || this.mode === "sky" || this.mode === "bridgeduels" || (this.teamBattle && this.bwPhase === "playing")) {
      if (this.tryHitBot()) { this.armSwing = 1; return; }
    }
    this.mineHeld = true;
  }
  private tryHitBot(): boolean {
    const eye = this.pos.clone(); eye.y += this.eyeHeight();
    const dir = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(this.pitch, this.yaw, 0, "YXZ"));
    let best: Bot | null = null; let bestD = 3.0;
    for (const b of this.bots) {
      if (!b.alive) continue;
      const c = b.pos.clone(); c.y += 0.9;
      const to = c.sub(eye);
      const d = to.length();
      if (d < bestD && to.normalize().dot(dir) > 0.55) { best = b; bestD = d; }
    }
    if (!best) return false;
    const item = this.heldItem();
    // Sharpness adds damage per level; swinging a weapon wears it.
    let dmg = (item?.damage ?? 1) + this.enchantOf(this.heldId(), "sharpness");
    // Critical hits (mod): a chance to hit much harder, with a spark burst.
    if (this.effects.critChance && Math.random() < this.effects.critChance) {
      dmg = Math.round(dmg * 1.8);
      this.burst(best.pos.clone().setY(best.pos.y + 1.2), 0xf2e14e, 10);
      this.setMessage("Critical hit!");
    }
    // Shield bash (mod): swinging with a shield shoves the target hard.
    if (this.effects.shieldBash && this.heldId() === "shield") dmg = 2;
    if (item && toolDurability(item) > 0) this.useTool(this.heldId());
    this.damageBot(best, dmg, dir);
    // Lifesteal (mod): big hits feed you a little health back.
    if (this.effects.lifesteal && !this.creative) {
      this.health = Math.min(20, this.health + Math.max(1, Math.round(dmg * this.effects.lifesteal)));
    }
    return true;
  }
  private damageBot(b: Bot, dmg: number, dir?: THREE.Vector3) {
    if (b.armoured) dmg = Math.max(1, Math.round(dmg * 0.6));
    b.hp -= dmg;
    b.hitFlash = 1;
    if (b.mob === "enderman") b.provoked = true;
    this.sfx.hit();
    if (dir) {
      const kb = this.effects.knockbackPlus ? 7 : 4;
      b.vel.x += dir.x * kb; b.vel.z += dir.z * kb; b.vel.y = Math.max(b.vel.y, 2.5);
    }
    if (b.hp <= 0) {
      if (this.teamBattle) this.bwBotDeath(b);
      else if (this.mode === "bridgeduels") {
        // Duel knock-out: the rival reappears at their base, full health.
        const es = this.meta.enemySpawn as [number, number, number];
        b.pos.set(es[0], es[1], es[2]);
        b.vel.set(0, 0, 0);
        b.hp = b.maxHp;
        this.setMessage("You knocked the rival out! Push for their goal!");
        this.sfx.checkpoint();
      }
      else this.killBot(b);
    }
    this.pushHud();
  }
  private killBot(b: Bot) {
    b.alive = false;
    this.scene.remove(b.group);
    this.burst(b.pos.clone().setY(b.pos.y + 0.9), 0xd84a4a, 14);
    // Drops land in the world as pickups (walk over them to collect).
    const at = b.pos.clone().setY(b.pos.y + 0.5);
    const drop = (id: string, n: number) => { if (n > 0) this.spawnDrop(id, n, at); };
    const xp = (n: number) => this.gainXp(n);
    if (this.riding?.type === "horse" && this.riding.bot === b) this.riding = null;
    if (b.kind === "pig") { drop("pork", 1 + Math.floor(Math.random() * 2)); xp(1 + Math.floor(Math.random() * 3)); }
    else if (b.kind === "cow") { drop("beef", 1 + Math.floor(Math.random() * 2)); drop("leather", 1); xp(1 + Math.floor(Math.random() * 3)); }
    else if (b.kind === "sheep") { drop("mutton", 1 + Math.floor(Math.random() * 2)); drop("wool_white", 1); xp(1 + Math.floor(Math.random() * 3)); }
    else if (b.kind === "chicken") { drop("chicken", 1); if (Math.random() < 0.5) drop("feather", 1); xp(1); }
    else if (b.kind === "horse") { drop("leather", 1 + Math.floor(Math.random() * 2)); xp(1 + Math.floor(Math.random() * 3)); }
    else if (b.kind === "wolf") { xp(1 + Math.floor(Math.random() * 3)); }
    else if (b.kind === "cat") { if (Math.random() < 0.4) drop("string", 1); xp(1); }
    else if (b.kind === "rabbit") { drop("rabbit", 1); if (Math.random() < 0.3) drop("leather", 1); xp(1); }
    else if (b.kind === "fox") { xp(1 + Math.floor(Math.random() * 3)); }
    else if (b.kind === "bee") { xp(1); }
    else if (b.kind === "fish") { drop("fish", 1); xp(1); }
    else if (b.kind === "squid") { drop("string", 1); xp(1); }
    else if (b.kind === "villager") { xp(0); this.setMessage("The villager is gone… the village mourns."); }
    else if (b.mob === "zombie" || b.mob === "husk") { drop("rotten_flesh", 1 + Math.floor(Math.random() * 2)); if (Math.random() < 0.1) drop("carrot", 1); xp(5); }
    else if (b.mob === "skeleton" || b.mob === "stray") { drop("bone", 1 + Math.floor(Math.random() * 2)); drop("arrow", Math.floor(Math.random() * 3)); xp(5); }
    else if (b.mob === "spider") { drop("string", 1 + Math.floor(Math.random() * 2)); xp(3); }
    else if (b.mob === "creeper") { drop("gunpowder", 1); xp(5); }
    else if (b.mob === "enderman") { drop("ender_pearl", 1); xp(5); }
    else if (b.mob === "slime") {
      drop("slimeball", 1 + Math.floor(Math.random() * 2)); xp(3);
      // Big slimes split into two smaller ones.
      if (b.group.scale.x > 0.8) {
        for (let i = 0; i < 2; i++) {
          const s = this.spawnNightMobAt("slime", b.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.6, 0.3, (Math.random() - 0.5) * 1.6)));
          if (s) { s.group.scale.setScalar(0.5); s.hp = 4; s.maxHp = 4; s.damage = 1; }
        }
      }
    }
    else if (b.mob === "witch") { if (Math.random() < 0.5) drop("sugar", 1); if (Math.random() < 0.3) drop("stick", 1); xp(5); }
    else if (b.mob === "pillager") { drop("arrow", 2 + Math.floor(Math.random() * 3)); if (Math.random() < 0.25) drop("emerald", 1); xp(5); }
    else if (b.mob === "drowned") { drop("rotten_flesh", 1); if (Math.random() < 0.06) drop("trident", 1); xp(5); }
    else if (this.mode === "arena") { this.setMessage("Bot down!"); xp(3); }
    if (b.hostile || b.mob) this.activity("fight", b.mob ?? b.kind, 1);
    this.pushHud();
  }
  /** Report gameplay activity to the shell (quests + achievements). */
  private activity(kind: string, id: string, n: number) {
    this.events.onActivity(kind, id, n);
  }
  /** Spawn a world item drop: a small spinning cube the player collects by
   * walking into it (the item-magnet mod pulls drops in from farther off). */
  spawnDrop(id: string, count: number, at: THREE.Vector3) {
    if (count <= 0 || this.mode === "spleef") return;
    const def = ITEM_MAP.get(id);
    const tileName = def && isBlock(id) ? (BLOCK_MAP.get(id)?.tiles[0] ?? def.tile) : def?.tile;
    if (!tileName) { this.addItem(id, count); return; }
    const uv = tileUV(tileName);
    const mats: THREE.Material[] = [];
    for (let i = 0; i < 6; i++) {
      const t = this.atlasTex.clone();
      t.repeat.set(uv.u1 - uv.u0, uv.v1 - uv.v0);
      t.offset.set(uv.u0, uv.v0);
      t.needsUpdate = true;
      mats.push(new THREE.MeshLambertMaterial({ map: t }));
    }
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), mats);
    const pos = at.clone();
    pos.x += (Math.random() - 0.5) * 0.3;
    pos.z += (Math.random() - 0.5) * 0.3;
    mesh.position.copy(pos);
    this.scene.add(mesh);
    this.drops.push({
      mesh, id, count, pos,
      vel: new THREE.Vector3((Math.random() - 0.5) * 1.6, 3.2, (Math.random() - 0.5) * 1.6),
      bornAt: this.elapsed,
    });
  }
  private updateDrops(dt: number) {
    const magnet = !!this.effects.magnet;
    const radius = magnet ? 5 : 1.15;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i]!;
      const age = this.elapsed - d.bornAt;
      if (age > 300) { this.scene.remove(d.mesh); this.drops.splice(i, 1); continue; }
      // Gravity + ground rest.
      d.vel.y -= 18 * dt;
      d.pos.addScaledVector(d.vel, dt);
      const bx = Math.floor(d.pos.x), bz = Math.floor(d.pos.z);
      let gy = Math.floor(d.pos.y);
      while (gy > 0 && !this.world.isSolid(bx, gy, bz)) gy--;
      const floorY = gy + 1 + 0.18;
      if (d.pos.y < floorY) { d.pos.y = floorY; d.vel.set(0, 0, 0); }
      // Magnet attraction.
      const toPlayer = this.pos.clone().sub(d.pos);
      const dist = toPlayer.length();
      if (magnet && age > 0.4 && dist < radius && dist > 0.9) {
        d.pos.addScaledVector(toPlayer.normalize(), dt * 7);
      }
      d.mesh.position.copy(d.pos);
      d.mesh.position.y += Math.sin(this.elapsed * 3.2 + d.bornAt * 7) * 0.05 + 0.02;
      d.mesh.rotation.y += dt * 1.8;
      // Pickup on walk-over (after a short spawn delay).
      if (age > 0.45 && !this.deadFlag && dist < 1.15 && Math.abs(this.pos.y - d.pos.y) < 1.6) {
        this.addItem(d.id, d.count);
        this.sfx.pop();
        this.burst(d.pos.clone(), parseInt(itemColor(d.id).slice(1), 16), 4);
        this.scene.remove(d.mesh);
        this.drops.splice(i, 1);
        this.pushHud();
      }
    }
  }
  private updateProjectiles(dt: number) {
    // Ender pearls: ballistic; teleport the player where they land.
    for (let i = this.pearls.length - 1; i >= 0; i--) {
      const p = this.pearls[i]!;
      p.vel.y -= 14 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      const mp = p.mesh.position;
      let hit = this.world.isSolid(Math.floor(mp.x), Math.floor(mp.y), Math.floor(mp.z)) || mp.y < 0.5;
      if (!hit) {
        for (const b of this.bots) {
          if (b.alive && Math.abs(b.pos.x - mp.x) < 0.7 && Math.abs(b.pos.z - mp.z) < 0.7 && Math.abs(b.pos.y + 0.9 - mp.y) < 1.2) { hit = true; break; }
        }
      }
      if (hit) {
        this.burst(mp.clone(), 0x1f8a80, 12);
        this.pos.set(mp.x, Math.floor(mp.y) + 1.02, mp.z);
        this.vel.set(0, 0, 0);
        this.sfx.pop();
        this.setMessage("The ender pearl blinks you across!");
        this.scene.remove(p.mesh);
        this.pearls.splice(i, 1);
        this.pushHud();
      }
    }
    // Thrown tridents: hit for heavy damage, stick, then drop (or fly back
    // for the Loyalty variant).
    for (let i = this.tridents.length - 1; i >= 0; i--) {
      const t = this.tridents[i]!;
      t.age += dt;
      if (t.returning && t.age > 0.55) {
        const target = this.pos.clone(); target.y += 1.2;
        const to = target.sub(t.mesh.position);
        if (to.length() < 0.9) {
          this.addItem(t.itemId, 1);
          this.scene.remove(t.mesh);
          this.tridents.splice(i, 1);
          this.sfx.pop();
          continue;
        }
        t.vel.copy(to.normalize().multiplyScalar(26));
      } else {
        t.vel.y -= 7 * dt;
      }
      t.mesh.position.addScaledVector(t.vel, dt);
      t.mesh.lookAt(t.mesh.position.clone().add(t.vel));
      const mp = t.mesh.position;
      let done = false;
      for (const b of this.bots) {
        if (!b.alive) continue;
        const dx = mp.x - b.pos.x, dz = mp.z - b.pos.z, dy = mp.y - (b.pos.y + 0.9);
        if (dx * dx + dz * dz < 0.55 && dy > -1 && dy < 1.1) {
          const dir = t.vel.clone(); dir.y = 0; dir.normalize();
          this.damageBot(b, 8, dir);
          done = true;
          break;
        }
      }
      if (!done && this.world.isSolid(Math.floor(mp.x), Math.floor(mp.y), Math.floor(mp.z))) done = true;
      if (done && !t.returning) {
        this.spawnDrop(t.itemId, 1, mp.clone());
        this.scene.remove(t.mesh);
        this.tridents.splice(i, 1);
      } else if (done && t.returning) {
        t.age = 0.56; // bounce straight back
        t.vel.multiplyScalar(-0.4);
      }
    }
  }
  /** Buttons, observers, pending explosions, hoppers, poison, combo decay,
   * random fun events and other slow timers. */
  private updateTimers(dt: number) {
    for (const [key, at] of this.buttonTimers) {
      if (this.elapsed >= at) {
        this.buttonTimers.delete(key);
        const [x, y, z] = key.split(",").map(Number) as [number, number, number];
        if (this.world.get(x, y, z) === "stone_button_on") this.setBlock(x, y, z, "stone_button");
      }
    }
    for (const [key, at] of this.observerUntil) {
      if (this.elapsed >= at) {
        this.observerUntil.delete(key);
        const [x, y, z] = key.split(",").map(Number) as [number, number, number];
        if (this.world.get(x, y, z) === "observer_on") this.setBlock(x, y, z, "observer");
      }
    }
    for (let i = this.pendingBooms.length - 1; i >= 0; i--) {
      const b = this.pendingBooms[i]!;
      if (this.elapsed >= b.at) {
        this.pendingBooms.splice(i, 1);
        this.explodeTnt(b.x, b.y, b.z, b.kind);
      }
    }
    // Hoppers move items down into the container below.
    this.hopperT -= dt;
    if (this.hopperT <= 0) {
      this.hopperT = 0.4;
      this.tickHoppers();
    }
    // Poison ticks (never lethal, like Minecraft).
    if (this.poisonT > 0 && !this.deadFlag) {
      this.poisonT -= dt;
      this.poisonTickT -= dt;
      if (this.poisonTickT <= 0) {
        this.poisonTickT = 0.9;
        if (this.health > 1) { this.health -= 1; this.sfx.hurt(); this.pushHud(); }
      }
    }
    // Mining combo decays.
    if (this.comboT > 0) {
      this.comboT -= dt;
      if (this.comboT <= 0) this.comboCount = 0;
    }
    // Random fun events in the open world: coin rain and lucky drops.
    if ((this.mode === "survival" || this.mode === "creative") && !this.islandsWorld && !this.finishedFlag) {
      this.eventT -= dt;
      if (this.eventT <= 0) {
        this.eventT = 200 + Math.random() * 160;
        if (Math.random() < 0.5) {
          this.awardCoins(10);
          this.setMessage("Coin rain! +10 coins fell from the sky!");
          this.burst(this.pos.clone().setY(this.pos.y + 3), 0xf2c14e, 22);
        } else {
          const gifts = ["golden_apple", "diamond", "emerald", "cooked_beef", "arrow", "torch"];
          const gift = gifts[Math.floor(Math.random() * gifts.length)]!;
          this.spawnDrop(gift, 1, this.pos.clone().add(new THREE.Vector3(1.5, 1, 0)));
          this.setMessage("A lucky drop appeared beside you!");
        }
        this.sfx.checkpoint();
      }
    }
    // Torch buddy (mod): spends your torches to keep dark spots lit.
    if (this.effects.torchBuddy && this.dayCycleActive()) {
      this.torchBuddyT -= dt;
      if (this.torchBuddyT <= 0) {
        this.torchBuddyT = 12;
        if (this.daylight() < 0.4 && (this.counts["torch"] ?? 0) > 0 && !this.creative) {
          const bx = Math.floor(this.pos.x), by = Math.floor(this.pos.y), bz = Math.floor(this.pos.z);
          if (!this.world.get(bx, by, bz) && this.world.isSolid(bx, by - 1, bz)) {
            this.setBlock(bx, by, bz, "torch");
            this.counts["torch"] = (this.counts["torch"] ?? 0) - 1;
            this.setMessage("Torch buddy placed a torch for you.");
            this.pushHud();
          }
        }
      }
    }
    // Tamed cats bring gifts now and then (pet pack mod).
    if (this.effects.petPack) {
      this.catGiftT -= dt;
      if (this.catGiftT <= 0) {
        this.catGiftT = 150 + Math.random() * 90;
        const cat = this.bots.find((b) => b.alive && b.kind === "cat" && b.tamed);
        if (cat) {
          const gift = Math.random() < 0.5 ? "fish" : "string";
          this.spawnDrop(gift, 1, cat.pos.clone().setY(cat.pos.y + 0.5));
          this.setMessage("Your cat brought you a gift!");
        }
      }
    }
    // TNT rain (mod): trouble falls in the arena and sky worlds.
    if (this.effects.tntRain && (this.mode === "arena" || this.mode === "sky")) {
      this.tntRainT -= dt;
      if (this.tntRainT <= 0) {
        this.tntRainT = 16 + Math.random() * 10;
        const x = Math.floor(this.pos.x + (Math.random() - 0.5) * 10);
        const z = Math.floor(this.pos.z + (Math.random() - 0.5) * 10);
        let y = this.world.sy - 1;
        while (y > 1 && !this.world.isSolid(x, y, z)) y--;
        this.pendingBooms.push({ x, y: y + 1, z, at: this.elapsed + 1.4, kind: "tnt" });
        this.setMessage("TNT rain — move!");
        this.sfx.hurt();
      }
    }
    // Pressure plates: pressed while the player or a creature stands on them.
    {
      const px = Math.floor(this.pos.x), py = Math.floor(this.pos.y), pz = Math.floor(this.pos.z);
      for (let x = px - 5; x <= px + 5; x++) for (let y = py - 2; y <= py + 1; y++) for (let z = pz - 5; z <= pz + 5; z++) {
        const id = this.world.get(x, y, z);
        if (id !== "pressure_plate" && id !== "pressure_plate_on") continue;
        let stood = Math.floor(this.pos.x) === x && Math.floor(this.pos.z) === z && Math.abs(this.pos.y - (y + 1)) < 0.6;
        if (!stood) {
          for (const b of this.bots) {
            if (b.alive && Math.floor(b.pos.x) === x && Math.floor(b.pos.z) === z && Math.abs(b.pos.y - (y + 1)) < 0.8) { stood = true; break; }
          }
        }
        const want = stood ? "pressure_plate_on" : "pressure_plate";
        if (want !== id) this.setBlock(x, y, z, want, false);
      }
    }
    // Sheep regrow their wool over time.
    for (const b of this.bots) {
      if (b.alive && b.kind === "sheep" && b.shorn && Math.random() < dt * 0.01) b.shorn = false;
    }
    // Spyglass zoom easing.
    const targetFov = this.zoomOn ? 20 : this.settings.fov;
    if (Math.abs(this.camera.fov - targetFov) > 0.5) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 10);
      this.camera.updateProjectionMatrix();
    }
  }
  private tickHoppers() {
    const containers = ["chest", "barrel", "furnace", "blast_furnace", "smoker", "dispenser", "dropper", "linked_chest"];
    const maxMove = this.effects.hopperTurbo ? 16 : 1;
    for (const [key, contents] of this.chests) {
      const [x, y, z] = key.split(",").map(Number) as [number, number, number];
      if (this.world.get(x, y + 1, z) !== "hopper") continue;
      const firstId = Object.keys(contents).find((k) => (contents[k] ?? 0) > 0);
      if (!firstId) continue;
      const belowId = this.world.get(x, y - 1, z);
      if (containers.includes(belowId)) {
        const belowKey = belowId === "linked_chest" ? "linked" : `${x},${y - 1},${z}`;
        const target = { ...(this.chests.get(belowKey) ?? {}) };
        const move = Math.min(maxMove, contents[firstId] ?? 0);
        contents[firstId] = (contents[firstId] ?? 0) - move;
        target[firstId] = (target[firstId] ?? 0) + move;
        this.chests.set(belowKey, target);
        this.events.onChestChange(belowKey, { ...target });
      } else if (!belowId || belowId === "hopper") {
        // No container below: the hopper spills the item into the world.
        const move = Math.min(maxMove, contents[firstId] ?? 0);
        contents[firstId] = (contents[firstId] ?? 0) - move;
        this.spawnDrop(firstId, move, new THREE.Vector3(x + 0.5, y - 0.4, z + 0.5));
      }
      this.events.onChestChange(key, { ...contents });
    }
  }
  /** Fire the held gun (mod): hitscan with magazine, reload and recoil. */
  private fireGun(id: string) {
    const gun = GUNS[id];
    if (!gun) return;
    if (this.elapsed < this.gunReloadUntil) return;
    if (this.elapsed < this.gunCdUntil) return;
    let mag = this.gunMag.get(id);
    if (mag === undefined) { mag = gun.mag; this.gunMag.set(id, mag); }
    if (mag <= 0) { this.reloadGun(); return; }
    if (!this.creative) {
      this.gunMag.set(id, mag - 1);
    }
    this.gunCdUntil = this.elapsed + gun.fireCd;
    this.sfx.gunshot(id === "sniper");
    this.armSwing = 1;
    // Recoil: the view kicks up a little with every shot.
    this.pitch = Math.min(1.45, this.pitch + gun.recoil);
    const eye = this.pos.clone(); eye.y += 1.55;
    for (let p = 0; p < gun.pellets; p++) {
      const dir = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(this.pitch, this.yaw, 0, "YXZ"));
      if (gun.spread > 0) {
        dir.x += (Math.random() - 0.5) * gun.spread;
        dir.y += (Math.random() - 0.5) * gun.spread;
        dir.z += (Math.random() - 0.5) * gun.spread;
        dir.normalize();
      }
      // Hitscan: step the ray until a block or a creature stops it.
      const step = dir.clone().multiplyScalar(0.4);
      const pos = eye.clone();
      let hitSomething = false;
      for (let s = 0; s < gun.range / 0.4; s++) {
        pos.add(step);
        if (this.world.isSolid(Math.floor(pos.x), Math.floor(pos.y), Math.floor(pos.z))) { hitSomething = true; break; }
        for (const b of this.bots) {
          if (!b.alive) continue;
          const dx = pos.x - b.pos.x, dz = pos.z - b.pos.z, dy = pos.y - (b.pos.y + 0.9);
          if (dx * dx + dz * dz < 0.5 && dy > -1.1 && dy < 1.2) {
            const kb = pos.clone().sub(eye); kb.y = 0; kb.normalize();
            this.damageBot(b, gun.damage, kb);
            hitSomething = true;
            break;
          }
        }
        if (hitSomething) break;
      }
      if (hitSomething) this.burst(pos.clone(), 0xf2c14e, 3);
    }
    this.pushHud();
  }
  /** Reload the held gun from its ammo pool (R key or auto on empty). */
  reloadGun() {
    const id = this.heldId();
    const gun = GUNS[id];
    if (!gun || this.elapsed < this.gunReloadUntil) return;
    const mag = this.gunMag.get(id) ?? gun.mag;
    if (mag >= gun.mag) return;
    if (!this.creative && (this.counts[gun.ammoId] ?? 0) <= 0) { this.setMessage(`No ${itemName(gun.ammoId)} left! Craft more.`); this.pushHud(); return; }
    this.gunReloadUntil = this.elapsed + gun.reloadSec;
    this.sfx.reload();
    this.pushHud();
    setTimeout(() => {
      if (this.disposed) return;
      const need = gun.mag - (this.gunMag.get(id) ?? 0);
      const take = this.creative ? need : Math.min(need, this.counts[gun.ammoId] ?? 0);
      if (!this.creative) this.counts[gun.ammoId] = (this.counts[gun.ammoId] ?? 0) - take;
      this.gunMag.set(id, (this.gunMag.get(id) ?? 0) + take);
      this.pushHud();
    }, gun.reloadSec * 1000);
  }
  private makeVehicleMesh(kind: "boat" | "motorboat" | "car" | "minecart"): THREE.Group {
    const g = new THREE.Group();
    const M = (c: number) => new THREE.MeshLambertMaterial({ color: c });
    const bx = (w: number, h: number, d: number, c: number, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(c));
      m.position.set(x, y, z); g.add(m); return m;
    };
    if (kind === "boat" || kind === "motorboat") {
      const hull = kind === "boat" ? 0x8a5a33 : 0xd84a4a;
      bx(1.3, 0.3, 0.5, hull, 0, 0.25, -0.55);
      bx(1.3, 0.3, 0.5, hull, 0, 0.25, 0.55);
      bx(0.5, 0.3, 1.6, hull, -0.55, 0.25, 0);
      bx(0.5, 0.3, 1.6, hull, 0.55, 0.25, 0);
      bx(1.3, 0.16, 1.6, 0x6e4525, 0, 0.08, 0);
      if (kind === "motorboat") bx(0.4, 0.5, 0.3, 0x2b2b2b, 0, 0.5, -0.85); // outboard motor
    } else if (kind === "car") {
      bx(1.5, 0.5, 2.4, 0x3d8fe8, 0, 0.55, 0);
      bx(1.3, 0.5, 1.2, 0x9fd4f2, 0, 1.05, -0.1);
      for (const [wx, wz] of [[-0.8, 0.85], [0.8, 0.85], [-0.8, -0.85], [0.8, -0.85]] as const) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.18, 10), M(0x22262b));
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, 0.3, wz);
        g.add(wheel);
      }
    } else {
      bx(1.0, 0.5, 1.1, 0x8a8f96, 0, 0.35, 0);
      bx(1.06, 0.12, 1.16, 0x6e7278, 0, 0.62, 0);
      for (const [wx, wz] of [[-0.45, 0.4], [0.45, 0.4], [-0.45, -0.4], [0.45, -0.4]] as const) {
        bx(0.14, 0.14, 0.14, 0x3a3f45, wx, 0.07, wz);
      }
    }
    return g;
  }
  private placeVehicle(kind: "boat" | "motorboat" | "car" | "minecart", at: THREE.Vector3) {
    const mesh = this.makeVehicleMesh(kind);
    mesh.position.copy(at);
    this.scene.add(mesh);
    this.vehicles.push({ mesh, kind, pos: at.clone(), yaw: this.yaw, speed: 0 });
  }
  /** TNT family: plain, big, fire, water, cluster and arrow variants. */
  explodeTnt(x: number, y: number, z: number, kind: string) {
    if (kind === "tnt_water") {
      // Water TNT floods instead of blasting.
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        if (!this.world.get(x + dx, y, z + dz)) this.setBlock(x + dx, y, z + dz, "water");
        if (!this.world.get(x + dx, y + 1, z + dz)) this.setBlock(x + dx, y + 1, z + dz, "water");
      }
      this.sfx.splash();
      this.setMessage("Water TNT floods the area!");
      return;
    }
    if (kind === "tnt_fire") {
      this.explode(x, y, z, 2.6, 9);
      // Fire TNT leaves the flammables around it burning away.
      for (let dx = -2; dx <= 2; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -2; dz <= 2; dz++) {
        const id = this.world.get(x + dx, y + dy, z + dz);
        if (id && (id.endsWith("_log") || id.endsWith("_leaves") || id.endsWith("_planks") || id === "grass" || id.startsWith("wool_"))) {
          this.pendingBooms.push({ x: x + dx, y: y + dy, z: z + dz, at: this.elapsed + 0.3 + Math.random() * 0.8, kind: "burn" });
        }
      }
      return;
    }
    if (kind === "burn") { this.setBlock(x, y, z, ""); this.burst(new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5), 0xf2762e, 8); return; }
    if (kind === "tnt_cluster") {
      this.explode(x, y, z, 2.2, 8);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.random() * 0.5;
        this.pendingBooms.push({ x: x + Math.round(Math.cos(a) * 3), y, z: z + Math.round(Math.sin(a) * 3), at: this.elapsed + 0.45 + i * 0.18, kind: "tnt" });
      }
      return;
    }
    if (kind === "tnt_arrow") {
      this.explode(x, y, z, 1.6, 5);
      // A ring of arrows flies outward.
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const start = new THREE.Vector3(x + 0.5, y + 1, z + 0.5);
        const vel = new THREE.Vector3(Math.cos(a) * 13, 5.5, Math.sin(a) * 13);
        this.spawnArrow(start, vel);
      }
      return;
    }
    if (kind === "tnt_big") { this.explode(x, y, z, 5.2, 16); return; }
    this.explode(x, y, z, 3, 10);
  }
  // ---------- stations, trading, maps (used by the React panels) ----------
  private botByUid(uid: number): Bot | null {
    return this.bots.find((b) => b.alive && b.uid === uid) ?? null;
  }
  villagerProfession(uid: number): string {
    return this.botByUid(uid)?.profession ?? "farmer";
  }
  tradeList(uid: number): { give: string; giveCount: number; get: string; getCount: number; can: boolean }[] {
    const prof = this.villagerProfession(uid);
    const t = VILLAGER_TRADES[prof] ?? VILLAGER_TRADES.farmer!;
    return t.trades.map((tr) => ({
      give: tr.giveId, giveCount: tr.giveCount, get: tr.getId, getCount: tr.getCount,
      can: (this.counts[tr.giveId] ?? 0) >= tr.giveCount,
    }));
  }
  executeTrade(uid: number, idx: number): boolean {
    const prof = this.villagerProfession(uid);
    const t = VILLAGER_TRADES[prof] ?? VILLAGER_TRADES.farmer!;
    const tr = t.trades[idx];
    if (!tr) return false;
    if ((this.counts[tr.giveId] ?? 0) < tr.giveCount) { this.setMessage("You don't have enough to trade."); this.pushHud(); return false; }
    this.counts[tr.giveId] = (this.counts[tr.giveId] ?? 0) - tr.giveCount;
    this.addItem(tr.getId, tr.getCount);
    this.gainXp(2);
    this.activity("trade", prof, 1);
    this.setMessage(`Traded! +${tr.getCount} ${itemName(tr.getId)}`);
    this.sfx.checkpoint();
    this.pushHud();
    return true;
  }
  setBotName(uid: number, name: string) {
    const b = this.botByUid(uid);
    if (!b) return;
    if ((this.counts["name_tag"] ?? 0) > 0 && !this.creative) this.counts["name_tag"] = (this.counts["name_tag"] ?? 0) - 1;
    b.nameText = name;
    if (b.nameSprite) { b.group.remove(b.nameSprite); b.nameSprite = undefined; }
    if (name) {
      const c = document.createElement("canvas");
      c.width = 256; c.height = 48;
      const g = c.getContext("2d")!;
      g.fillStyle = "rgba(20,26,34,0.72)";
      g.fillRect(0, 6, 256, 36);
      g.font = "bold 26px Nunito, sans-serif";
      g.textAlign = "center";
      g.fillStyle = "#ffffff";
      g.fillText(name.slice(0, 18), 128, 33);
      const tex = new THREE.CanvasTexture(c);
      const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
      spr.scale.set(1.7, 0.32, 1);
      spr.position.y = 2.45;
      b.group.add(spr);
      b.nameSprite = spr;
    }
    this.setMessage(name ? `Named ${name}!` : "Name removed.");
    this.pushHud();
  }
  /** A top-down colour grid around the player for the map / minimap. */
  mapGrid(size: number): { color: string; water: boolean }[][] {
    const out: { color: string; water: boolean }[][] = [];
    const half = Math.floor(size / 2);
    const px = Math.floor(this.pos.x), pz = Math.floor(this.pos.z);
    for (let dz = -half; dz < half; dz++) {
      const row: { color: string; water: boolean }[] = [];
      for (let dx = -half; dx < half; dx++) {
        const x = px + dx, z = pz + dz;
        let y = this.world.sy - 1;
        let id = "";
        while (y > 0) { id = this.world.get(x, y, z); if (id) break; y--; }
        const def = BLOCK_MAP.get(id);
        row.push({ color: def ? def.iconColor : "#87c5eb", water: id === "water" });
      }
      out.push(row);
    }
    return out;
  }
  /** Grant quest reward items / XP (called by the shell on game start). */
  grantBonus(items: Record<string, number>, xp: number) {
    for (const [id, n] of Object.entries(items)) this.addItem(id, n);
    if (xp > 0) this.gainXp(xp);
    if (Object.keys(items).length || xp > 0) {
      this.setMessage("Quest rewards delivered — check your backpack!");
      this.pushHud();
    }
  }
  /** Anvil: repair the held tool with iron + XP levels. */
  anvilInfo(): { name: string; missing: number; max: number; ironCost: number; xpCost: number; can: boolean } | null {
    const id = this.heldId();
    const item = this.heldItem();
    if (!item || toolDurability(item) <= 0) return null;
    const max = toolDurability(item);
    const left = this.durability.get(id) ?? max;
    const missing = max - left;
    if (missing <= 0) return { name: item.name, missing: 0, max, ironCost: 0, xpCost: 0, can: false };
    const ironCost = this.effects.fullRepair ? 1 : Math.max(1, Math.ceil(missing / (max / 3)));
    const xpCost = this.effects.fullRepair ? 1 : Math.max(1, Math.ceil(missing / 60));
    const can = (this.counts["iron_ingot"] ?? 0) >= ironCost && this.xpLevel() >= xpCost;
    return { name: item.name, missing, max, ironCost, xpCost, can };
  }
  anvilRepair(): boolean {
    const info = this.anvilInfo();
    if (!info || !info.can) return false;
    const id = this.heldId();
    this.counts["iron_ingot"] = (this.counts["iron_ingot"] ?? 0) - info.ironCost;
    this.spendXpLevels(info.xpCost);
    this.durability.set(id, info.max);
    this.setMessage(`${info.name} repaired to full!`);
    this.sfx.checkpoint();
    this.pushHud();
    return true;
  }
  /** Grindstone: strip a held item's enchantments for some XP back. */
  grindstoneUse(): boolean {
    const id = this.heldId();
    const ench = this.enchants.get(id);
    if (!ench || Object.keys(ench).length === 0) { this.setMessage("The held item has no enchantments to strip."); this.pushHud(); return false; }
    const refund = Object.values(ench).reduce((a, b) => a + b, 0) * 2;
    this.enchants.delete(id);
    this.gainXp(refund + 2);
    this.setMessage(`Enchantments stripped! +${refund + 2} XP`);
    this.sfx.pop();
    this.pushHud();
    return true;
  }
  /** Sort a storage container's contents by name (sorter mod). */
  sortChest(key: string) {
    const contents = this.chests.get(key);
    if (!contents) return;
    const sorted = Object.fromEntries(Object.entries(contents).filter(([, n]) => n > 0).sort(([a], [b]) => itemName(a).localeCompare(itemName(b))));
    this.chests.set(key, sorted);
    this.events.onChestChange(key, { ...sorted });
  }
  /** Spawn one night monster of a given type at a position (survival). */
  private spawnNightMobAt(type: NonNullable<Bot["mob"]>, at: THREE.Vector3): Bot | null {
    const table: Record<string, { color: number; hp: number; speed: number; damage: number; scale: number }> = {
      zombie: { color: 0x4a7a3a, hp: 20, speed: 2.2, damage: 3, scale: 1 },
      skeleton: { color: 0xd8d8d8, hp: 20, speed: 2.4, damage: 2, scale: 1 },
      spider: { color: 0x3a3230, hp: 16, speed: 3.1, damage: 2, scale: 0.8 },
      creeper: { color: 0x58b02c, hp: 20, speed: 2.4, damage: 0, scale: 1 },
      enderman: { color: 0x241f2e, hp: 40, speed: 3.0, damage: 7, scale: 1.35 },
      slime: { color: 0x7ac74f, hp: 16, speed: 2.0, damage: 2, scale: 0.85 },
      witch: { color: 0x5b3a6e, hp: 26, speed: 2.0, damage: 0, scale: 1 },
      pillager: { color: 0x6e625a, hp: 24, speed: 2.6, damage: 3, scale: 1 },
      drowned: { color: 0x3a7a8a, hp: 20, speed: 2.2, damage: 3, scale: 1 },
      husk: { color: 0xb09a6a, hp: 20, speed: 2.1, damage: 3, scale: 1 },
      stray: { color: 0xbfe3f2, hp: 20, speed: 2.4, damage: 2, scale: 1 },
    };
    const st = table[type];
    if (!st) return null;
    const bot = this.spawnBot(at, 0, true, st.hp, st.speed, st.damage, st.color, type);
    bot.mob = type;
    if (type === "zombie" || type === "husk" || type === "drowned") bot.armsForward = true;
    let scale = st.scale;
    if (this.effects.giantMobs) scale *= 1.8;
    if (this.effects.babyMobs) scale *= 0.55;
    bot.group.scale.setScalar(scale);
    if (this.effects.mobArmour && Math.random() < 0.3) { bot.armoured = true; bot.hp = Math.round(bot.hp * 1.5); bot.maxHp = bot.hp; }
    return bot;
  }
  /** Right-clicking a bed at night: sleep to morning, set the spawn point. */
  private trySleep(x: number, y: number, z: number) {
    if (!this.dayCycleActive() || this.teamBattle) { this.setMessage("You can only sleep in the open world."); this.pushHud(); return; }
    // Minecraft lets you sleep from dusk (sun low) through the night.
    if (this.sunEl() > 0.22) {
      this.setMessage("You can only sleep at night.");
      this.pushHud();
      return;
    }
    this.dayT = 0.01;
    this.bedSpawn = [x + 0.5, y + 1.05, z + 0.5];
    this.spawn = this.bedSpawn;
    this.setMessage("You slept through the night. Spawn point set!");
    this.sfx.checkpoint();
    this.pushHud();
  }

  /** Nearest passive creature / villager / vehicle in front of the player. */
  private targetEntity(): { bot?: Bot; vehicle?: Vehicle } | null {
    const eye = this.pos.clone(); eye.y += 1.55;
    const dir = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(this.pitch, this.yaw, 0, "YXZ"));
    let best: { bot?: Bot; vehicle?: Vehicle } | null = null;
    let bestDist = 3.4;
    for (const b of this.bots) {
      if (!b.alive || b.kind === "bot" || b.hostile) continue;
      const c = b.pos.clone(); c.y += 0.7;
      const to = c.sub(eye);
      const d = to.length();
      if (d < bestDist && to.normalize().dot(dir) > 0.72) { best = { bot: b }; bestDist = d; }
    }
    for (const v of this.vehicles) {
      const c = v.pos.clone(); c.y += 0.5;
      const to = c.sub(eye);
      const d = to.length();
      if (d < bestDist && to.normalize().dot(dir) > 0.6) { best = { vehicle: v }; bestDist = d; }
    }
    return best;
  }
  private hearts(at: THREE.Vector3) {
    this.burst(at.clone().setY(at.y + 1), 0xf27ba7, 8, { rise: true });
    this.sfx.pop();
  }
  /** Right-click interactions with creatures: trade, tame, feed, breed,
   * shear, milk, leash, name, saddle and mount. */
  private interactWithBot(b: Bot) {
    const id = this.heldId();
    const at = b.pos.clone();
    const consume = (itemId: string) => { if (!this.creative) this.counts[itemId] = Math.max(0, (this.counts[itemId] ?? 0) - 1); };
    if (id === "name_tag" && (this.counts["name_tag"] ?? 0) > 0) { this.events.onNameRequest(b.uid ?? 0); return; }
    if (id === "lead") {
      if (b.leashed) { b.leashed = false; this.addItem("lead", 1); this.setMessage("Lead removed."); }
      else if ((this.counts["lead"] ?? 0) > 0) { b.leashed = true; consume("lead"); this.setMessage("Leashed! It will follow you."); }
      this.pushHud();
      return;
    }
    if (b.kind === "villager") { this.events.onTradeRequest(b.uid ?? 0); return; }
    if (b.kind === "horse") {
      if (id === "saddle" && !b.saddled && (this.counts["saddle"] ?? 0) > 0) {
        b.saddled = true; consume("saddle");
        if (b.saddleMesh) b.saddleMesh.visible = true;
        this.setMessage("Saddled! Right-click the horse to ride.");
      } else if (b.saddled && !id) {
        this.riding = { type: "horse", bot: b };
        this.setMessage("Riding! Crouch (Shift) to get off.");
      } else if (["carrot", "apple", "wheat", "golden_carrot"].includes(id) && (this.counts[id] ?? 0) > 0) {
        consume(id);
        if (!b.tamed) { b.tamed = true; this.setMessage("The horse trusts you now."); }
        else if (!b.baby && this.elapsed > (b.breedReadyAt ?? 0)) { b.loveUntil = this.elapsed + 30; }
        this.hearts(at);
      } else if (!b.saddled) this.setMessage("This horse needs a saddle before you can ride it.");
      this.pushHud();
      return;
    }
    if (b.kind === "wolf") {
      if (id === "bone" && !b.tamed && (this.counts["bone"] ?? 0) > 0) {
        consume("bone");
        if (Math.random() < 0.4) {
          b.tamed = true; b.hp = 20; b.maxHp = 20;
          if (b.collarMesh) b.collarMesh.visible = true;
          this.setMessage("Tamed! Your wolf follows you and fights for you.");
        } else this.setMessage("The wolf isn't convinced yet…");
        this.hearts(at);
      } else if (["pork", "beef", "chicken", "mutton", "rabbit"].includes(id) && (this.counts[id] ?? 0) > 0) {
        consume(id);
        b.hp = Math.min(b.maxHp, b.hp + 4);
        if (b.tamed && !b.baby && this.elapsed > (b.breedReadyAt ?? 0)) b.loveUntil = this.elapsed + 30;
        this.hearts(at);
      }
      this.pushHud();
      return;
    }
    if (b.kind === "cat") {
      if (id === "fish" && (this.counts["fish"] ?? 0) > 0) {
        consume("fish");
        if (!b.tamed && Math.random() < 0.4) {
          b.tamed = true;
          this.setMessage("Tamed! Your cat follows you (and may bring gifts).");
        } else if (b.tamed && !b.baby && this.elapsed > (b.breedReadyAt ?? 0)) b.loveUntil = this.elapsed + 30;
        this.hearts(at);
      }
      this.pushHud();
      return;
    }
    if (b.kind === "sheep" && this.heldItem()?.kind === "shears") {
      if (!b.shorn) {
        b.shorn = true;
        this.spawnDrop("wool_white", 1 + Math.floor(Math.random() * 2), at.clone().setY(at.y + 0.5));
        this.setMessage("Sheared! The wool will grow back.");
        this.sfx.pop();
      } else this.setMessage("Already sheared — the wool is still growing.");
      this.pushHud();
      return;
    }
    if (b.kind === "cow" && id === "bucket") {
      consume("bucket");
      this.addItem("milk_bucket", 1);
      this.setMessage("Fresh milk! Drink it to clear poison.");
      this.pushHud();
      return;
    }
    if (b.kind === "bee" && id.startsWith("flower_")) {
      if (this.elapsed > (b.breedReadyAt ?? 0)) {
        b.breedReadyAt = this.elapsed + 20;
        this.gainXp(2);
        this.hearts(at);
        this.setMessage("The bee hums happily. +2 XP");
      }
      this.pushHud();
      return;
    }
    // Breeding foods for the farm animals.
    const breedFoods: Partial<Record<Bot["kind"], string[]>> = {
      cow: ["wheat"], sheep: ["wheat"], pig: ["carrot", "potato", "beetroot"],
      chicken: ["wheat_seeds", "beetroot_seeds", "melon_seeds", "pumpkin_seeds", "corn_seeds"],
      rabbit: ["carrot"], fox: ["apple"], horse: ["carrot", "apple"],
    };
    const foods = breedFoods[b.kind];
    if (foods && foods.includes(id) && (this.counts[id] ?? 0) > 0) {
      consume(id);
      b.hp = Math.min(b.maxHp, b.hp + 2);
      if (!b.baby && this.elapsed > (b.breedReadyAt ?? 0)) b.loveUntil = this.elapsed + 30;
      this.hearts(at);
      this.pushHud();
      return;
    }
  }
  private doUse() {
    if (this.finishedFlag || this.deadFlag || this.uiOpen) return;
    if (this.crouching) {
      this.setMessage("Stand up to open or use things.");
      this.pushHud();
      return;
    }
    this.sfx.ensure();
    const id = this.heldId();
    const item = this.heldItem();
    // Creature / vehicle interaction comes before block use (Minecraft rules).
    const ent = this.targetEntity();
    if (ent?.vehicle) {
      const v = ent.vehicle;
      this.riding = { type: "vehicle", v };
      this.setMessage(`Riding the ${v.kind}! Crouch (Shift) to get off.`);
      this.pushHud();
      return;
    }
    if (ent?.bot) { this.interactWithBot(ent.bot); return; }
    // Block interactions come first (Minecraft rules): doors and gates
    // swing, levers flip, chests/furnaces/tables open, beds sleep, hoes
    // till, seeds plant, rods fish.
    const hit0 = this.raycast(6);
    if (hit0) {
      const t = hit0.id;
      const key0 = `${hit0.x},${hit0.y},${hit0.z}`;
      if (t === "door" || t === "fence_gate" || t === "trapdoor") {
        const cur = this.orient.get(key0) ?? 0;
        this.orient.set(key0, (cur & 3) + (cur >= 4 ? 0 : 4));
        this.rebuildAt(hit0.x, hit0.z);
        this.sfx.place();
        this.armSwing = 1;
        return;
      }
      if (t === "lever" || t === "lever_on") {
        this.setBlock(hit0.x, hit0.y, hit0.z, t === "lever" ? "lever_on" : "lever");
        this.sfx.pop();
        return;
      }
      if (t === "chest" && !this.teamBattle) { this.events.onChestRequest(key0); return; }
      if (t === "barrel" && !this.teamBattle) { this.events.onChestRequest(key0); return; }
      if (t === "linked_chest" && !this.teamBattle) { this.events.onChestRequest("linked"); return; }
      if (t === "ender_chest" && !this.teamBattle) { this.events.onChestRequest("ender"); return; }
      if (t === "hopper") { this.events.onChestRequest(key0); return; }
      if (t === "dispenser" || t === "dropper") { this.events.onChestRequest(key0); return; }
      if (t === "cake_block" || t.startsWith("cake_block_")) {
        // Eat the placed cake one slice at a time; each slice is +2 hunger
        // and the cake visibly shrinks until the last slice is gone.
        if (!this.creative && this.hunger >= 20) { this.setMessage("You're full — no room for cake!"); this.pushHud(); return; }
        const slices = t === "cake_block" ? 6 : parseInt(t.slice(-1), 10);
        const left = (Number.isFinite(slices) ? slices : 6) - 1;
        this.hunger = Math.min(20, this.hunger + 2);
        this.saturation = Math.min(this.hunger, this.saturation + 1.2);
        this.sfx.eat();
        this.armSwing = 1;
        this.setBlock(hit0.x, hit0.y, hit0.z, left <= 0 ? "" : `cake_block_${left}`);
        this.setMessage(left <= 0 ? "You ate the last slice of cake!" : `Mmm, cake! ${left} slice${left === 1 ? "" : "s"} left.`);
        this.pushHud();
        return;
      }
      if (t === "furnace" || t === "blast_furnace" || t === "smoker") { this.events.onFurnaceRequest(key0); return; }
      if (t === "enchanting_table") { this.events.onEnchantRequest(); return; }
      if (t === "crafting_table") { this.events.onStationRequest("craft", key0); return; }
      if (t === "stonecutter") { this.events.onStationRequest("cutter", key0); return; }
      if (t === "anvil") { this.events.onStationRequest("anvil", key0); return; }
      if (t === "grindstone") { this.events.onStationRequest("grindstone", key0); return; }
      if (t === "stone_button") {
        this.setBlock(hit0.x, hit0.y, hit0.z, "stone_button_on");
        this.buttonTimers.set(key0, this.elapsed + 1);
        this.sfx.pop();
        return;
      }
      if (t === "note_block") {
        const step = Math.abs(hit0.x * 3 + hit0.z * 5) % 15;
        this.sfx.noteBlock(step);
        this.burst(new THREE.Vector3(hit0.x + 0.5, hit0.y + 1.2, hit0.z + 0.5), 0xa55eea, 5, { rise: true });
        return;
      }
      if (t === "composter") {
        const compostables = ["wheat_seeds", "beetroot_seeds", "melon_seeds", "pumpkin_seeds", "corn_seeds", "wheat", "carrot", "potato", "beetroot", "melon_slice", "pumpkin", "oak_sapling", "oak_leaves", "apple", "corn"];
        if (compostables.includes(id) && (this.counts[id] ?? 0) > 0) {
          if (!this.creative) this.counts[id] = (this.counts[id] ?? 0) - 1;
          const lvl = (this.compostLevels.get(key0) ?? 0) + 1;
          if (lvl >= 4) {
            this.compostLevels.set(key0, 0);
            this.spawnDrop("bone_meal", 1, new THREE.Vector3(hit0.x + 0.5, hit0.y + 1.1, hit0.z + 0.5));
            this.setMessage("Compost ready: bone meal!");
          } else {
            this.compostLevels.set(key0, lvl);
            this.setMessage(`Composter filling… (${lvl}/4)`);
          }
          this.sfx.place();
        } else this.setMessage("Feed the composter seeds, crops or leaves.");
        this.pushHud();
        return;
      }
      if (id === "flint_and_steel" && (t === "tnt" || t.startsWith("tnt_"))) {
        this.setBlock(hit0.x, hit0.y, hit0.z, "");
        this.explodeTnt(hit0.x, hit0.y, hit0.z, t);
        this.useTool(id);
        return;
      }
      if (id === "bone_meal" && (this.counts["bone_meal"] ?? 0) > 0) {
        const cropBase = t.replace(/_[0-3]$/, "");
        const cropStages: Record<string, number> = { crop: 3, carrot: 3, potato: 3, beet: 3, corn: 3, melon_stem: 2, pumpkin_stem: 2 };
        if (cropStages[cropBase] !== undefined && !t.endsWith(`_${cropStages[cropBase]}`)) {
          const stage = parseInt(t.slice(-1), 10);
          const next = Math.min(cropStages[cropBase]!, (isNaN(stage) ? 0 : stage) + 2);
          this.setBlock(hit0.x, hit0.y, hit0.z, `${cropBase}_${next}`);
          if (!this.creative) this.counts["bone_meal"] = (this.counts["bone_meal"] ?? 0) - 1;
          this.burst(new THREE.Vector3(hit0.x + 0.5, hit0.y + 0.8, hit0.z + 0.5), 0x9be15d, 8, { rise: true });
          this.sfx.pop();
          this.pushHud();
        }
        return;
      }
      if (t.startsWith("bed_") && !this.teamBattle) { this.trySleep(hit0.x, hit0.y, hit0.z); return; }
      if (item?.kind === "hoe" && (t === "grass" || t === "dirt")) {
        this.setBlock(hit0.x, hit0.y, hit0.z, "farmland");
        this.useTool(id);
        this.sfx.place();
        this.pushHud();
        return;
      }
      const plantTable: Record<string, string> = {
        wheat_seeds: "crop_0", carrot: "carrot_0", potato: "potato_0",
        beetroot_seeds: "beet_0", melon_seeds: "melon_stem_0", pumpkin_seeds: "pumpkin_stem_0",
        corn_seeds: "corn_0",
      };
      if (plantTable[id] && t === "farmland") {
        if (!this.world.get(hit0.x, hit0.y + 1, hit0.z)) {
          this.setBlock(hit0.x, hit0.y + 1, hit0.z, plantTable[id]!);
          if (!this.creative) this.counts[id] = Math.max(0, (this.counts[id] ?? 0) - 1);
          this.sfx.place();
          this.pushHud();
        }
        return;
      }
      if (id === "sugar_cane" && (t === "grass" || t === "dirt" || t === "sand")) {
        // Sugar cane needs water right beside its soil.
        const nearWater = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => this.world.get(hit0.x + dx!, hit0.y, hit0.z + dz!) === "water");
        if (nearWater && !this.world.get(hit0.x, hit0.y + 1, hit0.z)) {
          this.setBlock(hit0.x, hit0.y + 1, hit0.z, "sugar_cane");
          if (!this.creative) this.counts["sugar_cane"] = Math.max(0, (this.counts["sugar_cane"] ?? 0) - 1);
          this.sfx.place();
          this.pushHud();
        } else if (!nearWater) this.setMessage("Sugar cane needs water beside its soil.");
        return;
      }
      if (id === "cactus" && t === "sand") {
        if (!this.world.get(hit0.x, hit0.y + 1, hit0.z)) {
          this.setBlock(hit0.x, hit0.y + 1, hit0.z, "cactus");
          if (!this.creative) this.counts["cactus"] = Math.max(0, (this.counts["cactus"] ?? 0) - 1);
          this.sfx.place();
          this.pushHud();
        }
        return;
      }
      if (id === "oak_sapling" && (t === "grass" || t === "dirt" || t === "farmland")) {
        if (!this.world.get(hit0.x, hit0.y + 1, hit0.z)) {
          this.setBlock(hit0.x, hit0.y + 1, hit0.z, "oak_sapling");
          if (!this.creative) this.counts["oak_sapling"] = Math.max(0, (this.counts["oak_sapling"] ?? 0) - 1);
          this.sfx.place();
          this.pushHud();
        }
        return;
      }
    }
    // Fishing rod: cast, then reel when the bite window is open.
    if (id === "fishing_rod") {
      if (this.fishWindowUntil > 0 && this.elapsed <= this.fishWindowUntil) {
        this.fishBiteAt = -1; this.fishWindowUntil = -1;
        this.useTool(id);
        const roll = Math.random();
        if (this.effects.fishingPlus && roll < 0.05) { this.addItem("diamond", 1); this.setMessage("You fished up a DIAMOND!"); }
        else if (this.effects.fishingPlus && roll < 0.1) { this.addItem("name_tag", 1); this.setMessage("You fished up a name tag!"); }
        else if (roll < (this.effects.fishingPlus ? 0.3 : 0.12)) { this.addItem("gold_ingot", 1); this.setMessage("You fished up a gold ingot!"); }
        else { this.addItem("fish", 1); this.setMessage("You caught a fish!"); }
        this.gainXp(1);
        this.activity("fish", "fish", 1);
        this.sfx.pop();
      } else if (this.fishBiteAt > 0) {
        this.fishBiteAt = -1; this.fishWindowUntil = -1;
        this.setMessage("Reeled in — nothing yet.");
      } else {
        const nearWater = this.blockAtFeet(0, 0.4, 0) === "water" || hit0?.id === "water"
          || ["water"].includes(this.world.get(Math.floor(this.pos.x - Math.sin(this.yaw) * 3), Math.floor(this.pos.y), Math.floor(this.pos.z - Math.cos(this.yaw) * 3)));
        if (!nearWater) { this.setMessage("Cast toward water to fish."); this.pushHud(); return; }
        this.fishBiteAt = this.elapsed + (this.effects.fishingPlus ? 1.5 + Math.random() * 2 : 3 + Math.random() * 5);
        this.fishWindowUntil = -1;
        this.setMessage("Cast! Wait for a bite…");
        this.sfx.splash();
      }
      this.pushHud();
      return;
    }
    // Set a cake down: using a cake on a surface places it as a cake block
    // (eat it later, a slice at a time). With no surface in reach, fall
    // through and eat it from the pack like any other food.
    if (id === "cake" && (this.creative || this.getCount("cake") > 0)) {
      const hit = this.raycast(6);
      if (hit) {
        const tx = hit.x + hit.nx, ty = hit.y + hit.ny, tz = hit.z + hit.nz;
        const existing = this.world.get(tx, ty, tz);
        const px0 = Math.floor(this.pos.x - 0.3), px1 = Math.floor(this.pos.x + 0.3);
        const py0 = Math.floor(this.pos.y), py1 = Math.floor(this.pos.y + 1.79);
        const pz0 = Math.floor(this.pos.z - 0.3), pz1 = Math.floor(this.pos.z + 0.3);
        const inPlayer = tx >= px0 && tx <= px1 && ty >= py0 && ty <= py1 && tz >= pz0 && tz <= pz1;
        if ((!existing || existing === "water") && !inPlayer) {
          this.setBlock(tx, ty, tz, "cake_block");
          if (!this.creative) this.counts["cake"] = (this.counts["cake"] ?? 0) - 1;
          this.activity("build", "cake_block", 1);
          this.sfx.place();
          this.armSwing = 1;
          this.pushHud();
          return;
        }
      }
    }
    // Eat
    if (item?.kind === "food") {
      if (this.creative) return;
      if (this.getCount(id) <= 0) return;
      if (this.hunger >= 20 && this.health >= 20) { this.setMessage("You're full!"); return; }
      this.counts[id] = (this.counts[id] ?? 0) - 1;
      this.hunger = Math.min(20, this.hunger + Math.round((item.food ?? 0) * (this.effects.foodMul ?? 1)));
      // Saturation: a hidden buffer that drains before hunger does.
      this.saturation = Math.min(this.hunger, this.saturation + (item.food ?? 0) * 0.6);
      this.health = Math.min(20, this.health + (item.heal ?? 0));
      this.sfx.eat();
      this.pushHud();
      return;
    }
    // Bow
    if (item?.kind === "bow") {
      if (!this.creative && (this.counts["arrow"] ?? 0) <= 0) { this.setMessage("No arrows!"); return; }
      if (!this.creative) this.counts["arrow"] = (this.counts["arrow"] ?? 0) - 1;
      const dir = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(this.pitch, this.yaw, 0, "YXZ"));
      const start = this.pos.clone(); start.y += 1.55; start.addScaledVector(dir, 0.5);
      this.spawnArrow(start, dir.multiplyScalar(26));
      this.useTool("bow");
      this.sfx.shoot();
      this.pushHud();
      return;
    }
    // Crossbow: slower than a bow, hits much harder.
    if (item?.kind === "crossbow") {
      if (this.elapsed < this.crossbowCdUntil) return;
      if (!this.creative && (this.counts["arrow"] ?? 0) <= 0) { this.setMessage("No arrows!"); return; }
      if (!this.creative) this.counts["arrow"] = (this.counts["arrow"] ?? 0) - 1;
      this.crossbowCdUntil = this.elapsed + (this.effects.crossbowPlus ? 0.4 : 1.1);
      const dir = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(this.pitch, this.yaw, 0, "YXZ"));
      const start = this.pos.clone(); start.y += 1.55; start.addScaledVector(dir, 0.5);
      this.spawnArrow(start, dir.multiplyScalar(34), { dmg: this.effects.crossbowPlus ? 13 : 9 });
      this.useTool(id);
      this.sfx.shoot();
      this.pushHud();
      return;
    }
    // Tridents: thrown spears. Loyalty returns; Riptide launches you in water/rain.
    if (item?.kind === "trident") {
      const dir = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(this.pitch, this.yaw, 0, "YXZ"));
      if (id === "trident_riptide" && (this.blockAtFeet(0, 0.4, 0) === "water" || this.raining)) {
        this.vel.copy(dir.multiplyScalar(19));
        this.vel.y = Math.max(this.vel.y, 5);
        this.useTool(id);
        this.sfx.splash();
        this.pushHud();
        return;
      }
      if (!this.creative) {
        this.counts[id] = Math.max(0, (this.counts[id] ?? 0) - 1);
        if ((this.counts[id] ?? 0) <= 0 && this.hotbar[this.selected] === id) this.setHotbarSlot(this.selected, "");
      }
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 1.1), new THREE.MeshLambertMaterial({ color: 0x3fb6b2 }));
      const start = this.pos.clone(); start.y += 1.55; start.addScaledVector(dir, 0.6);
      mesh.position.copy(start);
      mesh.lookAt(start.clone().add(dir));
      this.scene.add(mesh);
      this.tridents.push({ mesh, vel: dir.multiplyScalar(24), itemId: id, returning: id === "trident_loyalty", age: 0 });
      this.useTool(id);
      this.sfx.shoot();
      this.pushHud();
      return;
    }
    // Ender pearl: throw it, land where it lands.
    if (id === "ender_pearl") {
      if (!this.creative) {
        this.counts[id] = Math.max(0, (this.counts[id] ?? 0) - 1);
        if ((this.counts[id] ?? 0) <= 0 && this.hotbar[this.selected] === id) this.setHotbarSlot(this.selected, "");
      }
      const dir = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(this.pitch, this.yaw, 0, "YXZ"));
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), new THREE.MeshLambertMaterial({ color: 0x1f8a80 }));
      const start = this.pos.clone(); start.y += 1.55; start.addScaledVector(dir, 0.5);
      mesh.position.copy(start);
      this.scene.add(mesh);
      this.pearls.push({ mesh, vel: dir.multiplyScalar(17) });
      this.sfx.pop();
      this.pushHud();
      return;
    }
    // Guns (mod): hitscan with magazines, reloads, recoil and spread.
    if (item?.kind === "gun") { this.fireGun(id); return; }
    // Grappling hook (mod): zip to the block you point at.
    if (id === "grappling_hook") {
      const hit = this.raycast(26);
      if (hit) {
        const target = new THREE.Vector3(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
        const dir = target.sub(this.pos.clone().setY(this.pos.y + 1.2));
        const len = dir.length();
        this.vel.copy(dir.normalize().multiplyScalar(Math.min(24, 8 + len)));
        this.vel.y = Math.max(this.vel.y, 5);
        this.useTool(id);
        this.sfx.shoot();
      } else this.setMessage("Aim at a block within reach to grapple.");
      this.pushHud();
      return;
    }
    // Spyglass: zoom the view while toggled on.
    if (id === "spyglass") {
      this.zoomOn = !this.zoomOn;
      this.setMessage(this.zoomOn ? "Spyglass up — right-click again to lower it." : "Spyglass down.");
      this.pushHud();
      return;
    }
    // Backpacks (mod): portable storage that opens like a chest.
    if (id === "backpack") { this.events.onChestRequest("backpack"); return; }
    if (id === "big_backpack") { this.events.onChestRequest("backpack-big"); return; }
    // Weather & time wands (mods).
    if (id === "weather_wand") {
      this.raining = !this.raining;
      this.weatherT = 240;
      this.setMessage(this.raining ? "The wand calls the rain!" : "The wand clears the sky!");
      this.sfx.checkpoint();
      this.pushHud();
      return;
    }
    if (id === "time_wand") {
      const isDay = this.dayT < 0.48;
      this.dayT = isDay ? 0.52 : 0.01;
      this.setMessage(isDay ? "The wand spins the world to night!" : "The wand spins the world to morning!");
      this.sfx.checkpoint();
      this.pushHud();
      return;
    }
    // Milk clears poison (and the bucket comes back).
    if (id === "milk_bucket") {
      if (!this.creative) { this.counts[id] = Math.max(0, (this.counts[id] ?? 0) - 1); this.addItem("bucket", 1); }
      if (this.poisonT > 0) { this.poisonT = 0; this.setMessage("The milk washes the poison away."); }
      else this.setMessage("Fresh and creamy!");
      this.sfx.eat();
      this.pushHud();
      return;
    }
    // Vehicles: place a boat on water, a minecart on rails, a car on land.
    if (id === "boat" || id === "motorboat" || id === "car" || id === "minecart") {
      const hit = this.raycast(6);
      if (!hit) return;
      const tx = hit.x + hit.nx, ty = hit.y + hit.ny, tz = hit.z + hit.nz;
      const cell = this.world.get(tx, ty, tz);
      const kind = id as "boat" | "motorboat" | "car" | "minecart";
      if (kind === "boat" || kind === "motorboat") {
        if (cell !== "water") { this.setMessage("Boats go on water."); this.pushHud(); return; }
      } else if (kind === "minecart") {
        const under = this.world.get(hit.x, hit.y, hit.z);
        if (under !== "rail" && under !== "powered_rail" && cell !== "rail" && cell !== "powered_rail") { this.setMessage("Minecarts go on rails."); this.pushHud(); return; }
      } else if (cell) { this.setMessage("No room for a car there."); this.pushHud(); return; }
      this.placeVehicle(kind, new THREE.Vector3(tx + 0.5, ty + 0.15, tz + 0.5));
      if (!this.creative) {
        this.counts[id] = Math.max(0, (this.counts[id] ?? 0) - 1);
        if ((this.counts[id] ?? 0) <= 0 && this.hotbar[this.selected] === id) this.setHotbarSlot(this.selected, "");
      }
      this.sfx.place();
      this.pushHud();
      return;
    }
    // Water bucket: pouring places a new source that flows from there;
    // an empty bucket scoops up a source (flowing water is too thin).
    if (id === "water_bucket" || id === "bucket") {
      if (id === "water_bucket") {
        const hit = this.raycast(6);
        if (!hit) return;
        const tx = hit.x + hit.nx, ty = hit.y + hit.ny, tz = hit.z + hit.nz;
        const existing = this.world.get(tx, ty, tz);
        if (existing && existing !== "water") return;
        this.setBlock(tx, ty, tz, "water");
        if (!this.creative) { this.counts["water_bucket"] = (this.counts["water_bucket"] ?? 0) - 1; this.addItem("bucket", 1); this.setHotbarSlot(this.selected, "bucket"); }
        this.sfx.splash();
      } else {
        const cell = this.raycastFluid(6);
        if (!cell) return;
        const key = `${cell.x},${cell.y},${cell.z}`;
        if (!this.waterSource.has(key)) {
          this.setMessage("That's flowing water — scoop from a still source instead.");
          this.pushHud();
          return;
        }
        this.setBlock(cell.x, cell.y, cell.z, "");
        if (!this.creative) { this.counts["bucket"] = (this.counts["bucket"] ?? 0) - 1; this.addItem("water_bucket", 1); this.setHotbarSlot(this.selected, "water_bucket"); }
        this.sfx.splash();
      }
      this.pushHud();
      return;
    }
    // Place block
    if (id && isBlock(id)) {
      if (!this.creative && this.getCount(id) <= 0) return;
      const hit = this.raycast(6);
      if (!hit) return;
      const tx = hit.x + hit.nx, ty = hit.y + hit.ny, tz = hit.z + hit.nz;
      const existing = this.world.get(tx, ty, tz);
      if (existing && existing !== "water") return;
      // Don't place inside the player.
      const px0 = Math.floor(this.pos.x - 0.3), px1 = Math.floor(this.pos.x + 0.3);
      const py0 = Math.floor(this.pos.y), py1 = Math.floor(this.pos.y + 1.79);
      const pz0 = Math.floor(this.pos.z - 0.3), pz1 = Math.floor(this.pos.z + 0.3);
      if (tx >= px0 && tx <= px1 && ty >= py0 && ty <= py1 && tz >= pz0 && tz <= pz1) return;
      // Stairs, doors, pistons and ladders remember which way you were
      // facing: stairs climb away from you, doors hang across your line
      // of sight, pistons push away from you.
      if (STAIR_IDS.has(id) || id === "door" || id === "piston" || id === "sticky_piston" || id === "ladder" || id === "fence_gate"
        || id === "dispenser" || id === "dropper" || id === "observer" || id === "repeater" || id === "comparator") {
        const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
        const orient = Math.abs(fx) > Math.abs(fz) ? (fx > 0 ? 1 : 3) : (fz > 0 ? 2 : 0);
        this.orient.set(`${tx},${ty},${tz}`, orient);
      }
      this.setBlock(tx, ty, tz, id);
      if (!this.creative) this.counts[id] = (this.counts[id] ?? 0) - 1;
      this.activity("build", id, 1);
      this.sfx.place();
      this.armSwing = 1;
      this.pushHud();
    }
  }
  private resetMine() { this.mineTarget = ""; this.mineTime = 0; this.mineProgress = 0; }
  /** Minecraft pickaxe tiers: a block that needs a pickaxe only drops when
   * the held pickaxe meets its tier — stone/cobblestone/coal: Wooden+;
   * iron/copper/lapis: Stone+; gold/diamond/redstone/emerald: Iron+;
   * obsidian: Diamond only. Creative ignores the gate. */
  private pickaxeGate(def: BlockDef): { required: number; ok: boolean; hint: string } {
    const required = requiredPickaxeTier(def);
    if (required < 0 || this.creative) return { required, ok: true, hint: "" };
    const item = this.heldItem();
    const ok = !!item && item.kind === "pickaxe" && (item.tier ?? 0) >= required;
    if (ok) return { required, ok, hint: "" };
    const need = pickaxeNameForTier(required);
    const held = item?.kind === "pickaxe" ? `your ${item.name} is too weak` : item ? "you're not holding a pickaxe" : "your hand is too weak";
    return { required, ok, hint: `⛏ ${def.name} needs a ${need} or better — ${held}. Wrong pickaxe: slow mining and NO drop!` };
  }
  private mineTick(dt: number) {
    const active = this.mineHeld || this.touchButtons.mine;
    if (!active || this.finishedFlag || this.deadFlag || this.uiOpen) { this.resetMine(); return; }
    const hit = this.raycast(6);
    if (!hit) { this.resetMine(); this.highlight.visible = false; return; }
    const key = `${hit.x},${hit.y},${hit.z}`;
    const def = BLOCK_MAP.get(hit.id);
    if (!def || def.hardness === Infinity) { this.resetMine(); return; }
    // Team battles: you can never mine your own team's bed / egg.
    if (this.teamBattle && this.bwPhase === "playing") {
      const teams = this.meta.teams as BedwarsTeam[];
      const own = teams[0]!;
      if (hit.x === own.bedPos[0] && hit.y === own.bedPos[1] && hit.z === own.bedPos[2]) { this.resetMine(); return; }
    }
    if (key !== this.mineTarget) { this.mineTarget = key; this.mineTime = 0; }
    // Spleef: snow always crumbles instantly.
    let speed = 1;
    const item = this.heldItem();
    const gate = this.pickaxeGate(def);
    this.mineHint = gate.hint;
    if (gate.hint && this.elapsed - this.mineHintMsgAt > 4) {
      this.mineHintMsgAt = this.elapsed;
      this.setMessage(gate.hint);
    }
    if (this.mode === "spleef" && hit.id === "snow") speed = 100;
    else if (this.creative) speed = 100;
    else if (!gate.ok) speed = 0.22; // wrong / no pickaxe: painfully slow, and no drop when it breaks
    else if (item && def.tool && item.kind === def.tool) speed = 1 + (item.tier ?? 0) * 0.9;
    else if (item && def.tool && item.kind === "shears" && def.tool === "shears") speed = 3;
    // Efficiency enchantment speeds up any tool.
    if (item && !this.creative) {
      const eff = this.enchantOf(this.heldId(), "efficiency");
      if (eff > 0 && toolDurability(item) > 0) speed *= 1 + eff * 0.35;
    }
    this.mineTime += dt * speed;
    this.mineProgress = Math.min(1, this.mineTime / def.hardness);
    if (this.mineTime >= def.hardness) {
      this.breakBlockAt(hit.x, hit.y, hit.z, hit.id);
      this.resetMine();
    }
  }
  private breakBlockAt(x: number, y: number, z: number, id: string, chained = false) {
    const def = BLOCK_MAP.get(id);
    if (!def) return;
    this.setBlock(x, y, z, "");
    this.sfx.breakBlock();
    this.armSwing = 1;
    const colorHex = parseInt(def.iconColor.slice(1), 16);
    this.burst(new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5), colorHex, 10);
    const at = new THREE.Vector3(x + 0.5, y + 0.55, z + 0.5);
    // Lucky blocks roll their table instead of dropping themselves.
    if (id === "lucky_block" && !this.creative) { this.rollLucky(at); this.pushHud(); return; }
    if (!this.creative && this.mode !== "spleef") {
      const item = this.heldItem();
      // Tool wear: using any durability item on a block costs one use.
      if (item && toolDurability(item) > 0 && (!def.tool || item.kind === def.tool || item.kind === "sword")) {
        this.useTool(this.heldId());
      }
      // Mining combo: quick consecutive breaks build a streak that pays
      // bonus XP and, at milestones, coins.
      this.comboCount += 1; this.comboT = 3;
      if (this.comboCount > this.comboBest) this.comboBest = this.comboCount;
      if (this.comboCount > 0 && this.comboCount % 25 === 0) {
        this.awardCoins(5);
        this.setMessage(`Mining combo ×${this.comboCount}! +5 coins`);
        this.sfx.checkpoint();
      }
      this.activity("mine", id, 1);
      // Crop harvests: ripe crops pay out produce, young ones refund seed.
      const cropHarvest: Record<string, { ripe: [string, number][]; seed: string }> = {
        crop_3: { ripe: [["wheat", 2], ["wheat_seeds", 1]], seed: "wheat_seeds" },
        carrot_3: { ripe: [["carrot", 3]], seed: "carrot" },
        potato_3: { ripe: [["potato", 3]], seed: "potato" },
        beet_3: { ripe: [["beetroot", 2], ["beetroot_seeds", 1]], seed: "beetroot_seeds" },
        corn_3: { ripe: [["corn", 2], ["corn_seeds", 1]], seed: "corn_seeds" },
      };
      const youngCropSeed: Record<string, string> = {
        crop_0: "wheat_seeds", crop_1: "wheat_seeds", crop_2: "wheat_seeds",
        carrot_0: "carrot", carrot_1: "carrot", carrot_2: "carrot",
        potato_0: "potato", potato_1: "potato", potato_2: "potato",
        beet_0: "beetroot_seeds", beet_1: "beetroot_seeds", beet_2: "beetroot_seeds",
        corn_0: "corn_seeds", corn_1: "corn_seeds", corn_2: "corn_seeds",
      };
      if (cropHarvest[id] || youngCropSeed[id]) {
        const ch = cropHarvest[id];
        if (ch) {
          for (const [dId, dn] of ch.ripe) this.spawnDrop(dId, dn + Math.floor(Math.random() * 2), at);
          this.gainXp(1);
        } else {
          this.spawnDrop(youngCropSeed[id]!, 1, at);
        }
        this.activity("farm", id, 1);
        if (this.effects.autoReplant && ch) {
          const below = this.world.get(x, y - 1, z);
          if (below === "farmland") {
            const seedItem = ch.seed;
            if ((this.counts[seedItem] ?? 0) > 0) {
              this.counts[seedItem] = (this.counts[seedItem] ?? 0) - 1;
              const crop0 = id.replace(/_3$/, "_0");
              this.setBlock(x, y, z, crop0);
            }
          }
        }
        this.pushHud();
        return;
      }
      // Grass sometimes drops seeds (how farming starts).
      if (id === "grass" && Math.random() < 0.12) this.spawnDrop("wheat_seeds", 1, at);
      if (id === "grass" && this.effects.mods?.includes("corn") && Math.random() < 0.06) this.spawnDrop("corn_seeds", 1, at);
      let drop = def.drop === undefined ? id : def.drop;
      if (drop === "" && def.tool === "shears" && item?.kind === "shears") drop = id;
      // Pickaxe gate: any pickaxe block mined without the right tier of
      // pickaxe breaks but drops NOTHING, and the player is told which
      // pickaxe they need.
      const gate = this.pickaxeGate(def);
      if (!gate.ok) {
        drop = "";
        this.setMessage(gate.hint || `⛏ ${def.name} needs a ${pickaxeNameForTier(Math.max(0, gate.required))} or better — no drop!`);
      }
      if (drop && !(this.mode === "oneblock" && id === "chest")) {
        // Ore yields: redstone and lapis drop several pieces; Fortune
        // enchantment can add more. Ores also grant XP, like Minecraft.
        let n = 1;
        if (id === "redstone_ore") n = 4;
        else if (id === "lapis_ore") n = 4 + Math.floor(Math.random() * 2);
        const fortune = this.enchantOf(this.heldId(), "fortune");
        if (fortune > 0 && id.endsWith("_ore") && Math.random() < 0.3 * fortune) n += 1;
        if (this.effects.dropMul) n = Math.max(1, Math.round(n * this.effects.dropMul));
        // Auto-smelt mod: raw ores come out already smelted.
        let dropId = drop;
        if (this.effects.autoSmelt) {
          const smelted: Record<string, string> = { raw_iron: "iron_ingot", raw_gold: "gold_ingot", raw_copper: "copper_ingot", raw_tin: "tin_ingot", raw_silver: "silver_ingot", raw_titanium: "titanium_ingot" };
          if (smelted[drop]) dropId = smelted[drop]!;
        }
        this.spawnDrop(dropId, n, at);
        const xpByOre: Record<string, number> = { coal_ore: 1, lapis_ore: 2, redstone_ore: 2, gold_ore: 2, diamond_ore: 4, emerald_ore: 5, rainbow_ore: 6, tin_ore: 1, silver_ore: 2, ruby_ore: 4, sapphire_ore: 4, amethyst_ore: 3, titanium_ore: 5 };
        if (xpByOre[id]) this.gainXp(xpByOre[id]!);
      }
      // Vein miner / tree capitator mods chain-break connected blocks.
      if (!chained && this.effects.veinMiner && id.endsWith("_ore")) this.chainBreak(x, y, z, id, 12);
      if (!chained && this.effects.treeCap && id.endsWith("_log")) this.chainBreak(x, y, z, id, 24);
    }
    if (this.mode === "sky" && id === "diamond_block") {
      this.skyDiamonds += 1;
      this.events.onRecord("sky_diamonds", this.skyDiamonds);
      this.finish("Vault claimed!", `You broke the diamond vault block and finished Sky Islands with ${this.skyDiamonds} diamond block${this.skyDiamonds > 1 ? "s" : ""}.`);
    }
    // Spleef-plus (mod): your snow breaks crumble the neighbours too.
    if (this.mode === "spleef" && id === "snow" && this.effects.spleefPlus && !chained) {
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        if (this.world.get(x + dx, y, z + dz) === "snow") this.breakBlockAt(x + dx, y, z + dz, "snow", true);
      }
    }
    if (this.teamBattle && this.bwPhase === "playing" && (id.startsWith("bed_") || id === "dragon_egg")) {
      const teams = this.meta.teams as BedwarsTeam[];
      const ti = teams.findIndex((t) => t.bedPos[0] === x && t.bedPos[1] === y && t.bedPos[2] === z);
      if (ti > 0) this.bwBedBroken(ti, "You");
    }
    if (this.mode === "oneblock") this.obAfterBreak(x, y, z, id);
    if (this.custom?.config.winCondition === "vault" && id === "diamond_block") {
      const goal = (this.meta.goal as [number, number, number] | undefined) ?? (this.meta.vault as [number, number, number] | undefined);
      if (goal && goal[0] === x && goal[1] === y && goal[2] === z) {
        this.finish("Vault claimed!", `You found and broke the diamond goal block in ${this.custom.name}. You win!`);
      }
    }
    this.pushHud();
  }
  /** Chain-break connected blocks of the same id (vein miner / tree capitator). */
  private chainBreak(x: number, y: number, z: number, id: string, budget: number) {
    const queue: [number, number, number][] = [[x, y, z]];
    const seen = new Set<string>([`${x},${y},${z}`]);
    let used = 0;
    while (queue.length && used < budget) {
      const [cx, cy, cz] = queue.shift()!;
      for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const) {
        const nx = cx + dx, ny = cy + dy, nz = cz + dz;
        const key = `${nx},${ny},${nz}`;
        if (seen.has(key)) continue;
        seen.add(key);
        if (this.world.get(nx, ny, nz) === id) {
          queue.push([nx, ny, nz]);
          if (used < budget) { this.breakBlockAt(nx, ny, nz, id, true); used++; }
        }
      }
    }
  }
  /** Lucky block table: loot, coins, critters, or a nasty surprise. */
  private rollLucky(at: THREE.Vector3) {
    const roll = Math.random();
    this.burst(at, 0xf2c14e, 18);
    if (roll < 0.3) {
      const loot = ["diamond", "gold_ingot", "iron_ingot", "emerald", "golden_apple", "arrow", "cooked_beef", "tnt"];
      const id = loot[Math.floor(Math.random() * loot.length)]!;
      this.spawnDrop(id, id === "arrow" ? 8 : 1 + Math.floor(Math.random() * 3), at);
      this.setMessage("Lucky block: treasure!");
    } else if (roll < 0.5) {
      this.awardCoins(15);
      this.setMessage("Lucky block: +15 coins!");
    } else if (roll < 0.65) {
      this.spawnCreature(Math.random() < 0.5 ? "pig" : "chicken", at.clone().setY(at.y + 0.4));
      this.setMessage("Lucky block: a surprise guest!");
    } else if (roll < 0.8) {
      this.gainXp(10);
      this.setMessage("Lucky block: a rush of XP!");
    } else if (roll < 0.92) {
      this.spawnNightMobAt(Math.random() < 0.5 ? "zombie" : "slime", at.clone().setY(at.y + 0.4));
      this.setMessage("Lucky block: uh oh — a monster!");
    } else {
      this.explode(Math.floor(at.x), Math.floor(at.y), Math.floor(at.z), 2, 6);
      this.setMessage("Lucky block: BOOM!");
    }
    this.sfx.checkpoint();
    this.activity("mine", "lucky_block", 1);
  }
  /** One Block: the mined block always comes back as a new random block. */
  private obNextId(): string {
    if (this.obCount >= this.obNextChestAt) return "chest";
    const tier = Math.floor(this.obCount / 25);
    const pool = ["grass", "dirt", "stone", "oak_log", "sand", "cobblestone", "oak_log", "stone"];
    if (tier >= 1) pool.push("coal_ore", "birch_log", "spruce_log", "gravel", "jungle_log");
    if (tier >= 2) pool.push("iron_ore", "gold_ore", "glass", "dark_oak_log", "hay_bale");
    if (tier >= 3) pool.push("diamond_ore", "emerald_ore", "rainbow_ore", "diamond_ore");
    return pool[Math.floor(Math.random() * pool.length)]!;
  }
  private obAfterBreak(x: number, y: number, z: number, id: string) {
    const ob = this.meta.oneBlock as [number, number, number];
    if (x !== ob[0] || y !== ob[1] || z !== ob[2]) return;
    this.obCount += 1;
    if (id === "chest") {
      const loot = ["iron_ingot", "gold_ingot", "diamond", "bread", "arrow", "oak_log", "cobblestone", "cooked_beef"];
      for (let i = 0; i < 2; i++) {
        const item = loot[Math.floor(Math.random() * loot.length)]!;
        const n = item === "arrow" || item === "cobblestone" ? 4 : 1;
        this.addItem(item, n);
      }
      this.setMessage("Chest loot! The block returns…");
      this.sfx.checkpoint();
      this.obNextChestAt = this.obCount + (this.effects.obLuck ? 12 : 20);
    } else {
      if (this.obCount % 10 === 0) this.awardCoins(2);
      if (this.obCount % 25 === 0) {
        this.setMessage(`Phase ${Math.floor(this.obCount / 25) + 1} — richer blocks are appearing!`);
        this.sfx.checkpoint();
      }
    }
    this.setBlock(x, y, z, this.obNextId());
  }

  private burst(at: THREE.Vector3, color: number, n: number, opts: { rise?: boolean; life?: number } = {}) {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(n * 3);
    const vel = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      positions[i * 3] = at.x; positions[i * 3 + 1] = at.y; positions[i * 3 + 2] = at.z;
      vel[i * 3] = (Math.random() - 0.5) * 3.4;
      vel[i * 3 + 1] = Math.random() * 3.4;
      vel[i * 3 + 2] = (Math.random() - 0.5) * 3.4;
    }
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({ color, size: 0.14 });
    const points = new THREE.Points(geo, mat);
    this.scene.add(points);
    this.particles.push({ points, vel, life: opts.life ?? 0.55, rise: opts.rise });
  }
  private setMessage(m: string) { this.message = m; this.messageT = 2.6; }
  private finish(title: string, detail: string) {
    if (this.finishedFlag) return;
    this.finishedFlag = true;
    this.finishTitle = title; this.finishDetail = detail;
    this.mineHeld = false;
    if (document.pointerLockElement) document.exitPointerLock();
    const won = title !== "You fell in Spleef" && !title.includes("defeated") && !title.includes("rival wins") && title !== "Defeated" && title !== "Eliminated!" && title !== "Arena run over" && title !== "Time's up!";
    if (won) {
      this.sfx.win();
      this.activity("win", this.mode, 1);
      // Coins for winning a round (team battles and duels award their own).
      const coinsByMode: Partial<Record<ModeId, number>> = { parkour: 20, spleef: 25, sky: 30, survival: 10 };
      this.awardCoins(this.custom ? 15 : (coinsByMode[this.mode] ?? 0));
    } else this.sfx.lose();
    this.pushHud();
  }

  // ---------- bots & animals ----------
  private makeBotGroup(bodyColor: number, kind: Bot["kind"]): { group: THREE.Group; legL: THREE.Group; legR: THREE.Group; armL: THREE.Group; armR: THREE.Group; bar: THREE.Mesh; barBg: THREE.Mesh } {
    const g = new THREE.Group();
    const skin = new THREE.MeshLambertMaterial({ color: 0xe8b88a });
    const bodyMat = new THREE.MeshLambertMaterial({ color: bodyColor });
    const dark = new THREE.MeshLambertMaterial({ color: 0x2e4a7a });
    const mkLeg = (mat: THREE.Material) => {
      const pivot = new THREE.Group(); pivot.position.y = 0.78;
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.78, 0.24), mat);
      m.position.y = -0.39; pivot.add(m); return pivot;
    };
    const legL = mkLeg(dark); legL.position.x = -0.16;
    const legR = mkLeg(dark); legR.position.x = 0.16;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.72, 0.32), bodyMat);
    body.position.y = 1.14;
    const mkArm = () => {
      const pivot = new THREE.Group(); pivot.position.y = 1.44;
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.68, 0.2), bodyMat);
      m.position.y = -0.3; pivot.add(m); return pivot;
    };
    const armL = mkArm(); armL.position.x = -0.42;
    const armR = mkArm(); armR.position.x = 0.42;
    let head: THREE.Mesh;
    if (kind === "bot") {
      const faceMat = new THREE.MeshLambertMaterial({ map: this.faceTex });
      head = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.52, 0.52), [skin, skin, skin, skin, faceMat, skin]);
    } else {
      head = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.52, 0.52), bodyMat);
    }
    head.position.y = 1.78;
    const barBg = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.11), new THREE.MeshBasicMaterial({ color: 0x1d2733, side: THREE.DoubleSide }));
    barBg.position.y = 2.2;
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.07), new THREE.MeshBasicMaterial({ color: 0x58b02c, side: THREE.DoubleSide }));
    bar.position.y = 2.2; bar.position.z = 0.002;
    g.add(legL, legR, body, armL, armR, head, barBg, bar);
    return { group: g, legL, legR, armL, armR, bar, barBg };
  }
  private spawnBot(at: THREE.Vector3, colorIdx: number, hostile: boolean, hp = 14, speed = 2.6, damage = 2, colorHex?: number, mobType?: Bot["mob"]): Bot {
    // Custom-game difficulty and mod tweaks scale every bot's stats.
    const diff = this.custom?.config.botDifficulty ?? "normal";
    const hpMul = diff === "easy" ? 0.7 : diff === "hard" ? 1.5 : 1;
    const spdMul = (diff === "easy" ? 0.85 : diff === "hard" ? 1.15 : 1) * this.effects.botSpeed;
    const dmgMul = (diff === "easy" ? 0.6 : diff === "hard" ? 1.5 : 1) * this.effects.botDamage;
    hp = Math.max(1, Math.round(hp * hpMul));
    speed = speed * spdMul;
    damage = Math.max(1, Math.round(damage * dmgMul));
    const parts = mobType ? this.makeMobGroup(mobType) : this.makeBotGroup(colorHex ?? BOT_COLORS[colorIdx % BOT_COLORS.length]!, "bot");
    parts.group.position.copy(at);
    this.scene.add(parts.group);
    const bot: Bot = {
      ...parts, pos: at.clone(), vel: new THREE.Vector3(), hp, maxHp: hp,
      speed, damage, kind: "bot", hostile, alive: true,
      wanderT: 0, target: null, attackCd: 0, breakCd: 0.5 + Math.random() * 0.6, hitFlash: 0, onGround: false,
    };
    this.bots.push(bot);
    return bot;
  }
  /** Build a recognizable voxel monster: every mob type gets its own
   * body plan with 20+ distinct visual details (face, markings, gear,
   * limbs and species features), never a recoloured humanoid. */
  private makeMobGroup(type: NonNullable<Bot["mob"]>): { group: THREE.Group; legL: THREE.Group; legR: THREE.Group; armL: THREE.Group; armR: THREE.Group; bar: THREE.Mesh; barBg: THREE.Mesh; tail?: THREE.Group; headG?: THREE.Group } {
    const g = new THREE.Group();
    const M = (c: number, e = 0) => new THREE.MeshLambertMaterial({ color: c, emissive: e });
    const bx = (parent: THREE.Object3D, w: number, h: number, d: number, c: number, x: number, y: number, z: number, e = 0) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(c, e));
      m.position.set(x, y, z); parent.add(m); return m;
    };
    const limb = (parent: THREE.Object3D, w: number, h: number, d: number, c: number, x: number, yTop: number, z: number) => {
      const pivot = new THREE.Group(); pivot.position.set(x, yTop, z);
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(c));
      m.position.y = -h / 2; pivot.add(m); parent.add(pivot); return pivot;
    };
    let legL!: THREE.Group, legR!: THREE.Group, armL!: THREE.Group, armR!: THREE.Group;
    let tail: THREE.Group | undefined;
    let barY = 2.25;
    // Humanoid scaffold at makeBotGroup proportions; returns nothing —
    // face/gear details are added per type below.
    const humanoid = (skinC: number, shirtC: number, pantsC: number, armSkin = false) => {
      legL = limb(g, 0.24, 0.78, 0.24, pantsC, -0.16, 0.78, 0);
      legR = limb(g, 0.24, 0.78, 0.24, pantsC, 0.16, 0.78, 0);
      bx(g, 0.62, 0.72, 0.32, shirtC, 0, 1.14, 0); // torso
      armL = limb(g, 0.2, 0.68, 0.2, armSkin ? skinC : shirtC, -0.42, 1.44, 0);
      armR = limb(g, 0.2, 0.68, 0.2, armSkin ? skinC : shirtC, 0.42, 1.44, 0);
      bx(g, 0.52, 0.52, 0.52, skinC, 0, 1.78, 0); // head
      bx(g, 0.3, 0.16, 0.3, skinC, 0, 1.44, 0); // neck stub (behind torso top)
    };
    const face = (eyeC: number, opts: { mouth?: number; brow?: number; glow?: boolean } = {}) => {
      const e = opts.glow ? 0x333333 : 0;
      bx(g, 0.08, 0.1, 0.03, eyeC, -0.11, 1.85, 0.27, e);
      bx(g, 0.08, 0.1, 0.03, eyeC, 0.11, 1.85, 0.27, e);
      if (opts.mouth !== undefined) bx(g, 0.18, 0.045, 0.03, opts.mouth, 0, 1.62, 0.27);
      if (opts.brow !== undefined) bx(g, 0.42, 0.07, 0.03, opts.brow, 0, 1.97, 0.27);
    };
    const shoes = (c: number) => { bx(g, 0.26, 0.1, 0.3, c, -0.16, 0.05, 0.02); bx(g, 0.26, 0.1, 0.3, c, 0.16, 0.05, 0.02); };

    if (type === "zombie" || type === "husk" || type === "drowned") {
      const skinC = type === "zombie" ? 0x4a7a3a : type === "husk" ? 0xb09a6a : 0x3a7a8a;
      const shirtC = type === "zombie" ? 0x2a7a7d : type === "husk" ? 0x5d4a32 : 0x2a5d5a;
      const pantsC = type === "zombie" ? 0x3b3b8f : type === "husk" ? 0x6e625a : 0x274b63;
      humanoid(skinC, shirtC, pantsC, true);
      face(type === "drowned" ? 0x7ae8f2 : 0x14260f, { mouth: 0x20301a, glow: type === "drowned" });
      bx(g, 0.54, 0.14, 0.54, type === "husk" ? 0x8a7648 : 0x2e5226, 0, 2.06, 0); // hair / dry scalp
      bx(g, 0.1, 0.16, 0.06, skinC, -0.29, 1.8, 0); bx(g, 0.1, 0.16, 0.06, skinC, 0.29, 1.8, 0); // ears
      bx(g, 0.34, 0.3, 0.03, skinC, 0.08, 1.2, 0.17); // torn shirt shows skin
      bx(g, 0.64, 0.09, 0.34, 0x2b2b2b, 0, 0.82, 0); // belt
      bx(g, 0.2, 0.2, 0.03, type === "husk" ? 0xcbb27f : 0x6e2f26, type === "zombie" ? 0.2 : -0.18, 1.92, 0.24); // head wound / bleach patch
      bx(armL, 0.22, 0.2, 0.22, shirtC, 0, -0.1, 0); bx(armR, 0.22, 0.2, 0.22, shirtC, 0, -0.1, 0); // sleeves
      shoes(0x2b2b2b);
      if (type === "husk") {
        bx(g, 0.44, 0.08, 0.03, 0x6e5a38, 0, 1.99, 0.27); // heavy brow shadow
        bx(armL, 0.23, 0.16, 0.23, 0xd8cba8, 0, -0.42, 0); // rag wrap
        bx(g, 0.2, 0.26, 0.03, 0xcbb27f, -0.14, 1.16, 0.17); // bleached chest patch
      }
      if (type === "drowned") {
        const weed = 0x3f9e4d;
        bx(g, 0.07, 0.3, 0.07, weed, -0.18, 2.2, 0.05); bx(g, 0.07, 0.36, 0.07, weed, 0.05, 2.22, -0.08); bx(g, 0.07, 0.26, 0.07, weed, 0.2, 2.18, 0.1); // seaweed on head
        bx(g, 0.07, 0.4, 0.07, weed, -0.36, 1.3, 0.1); // seaweed on shoulder
        bx(g, 0.22, 0.18, 0.03, 0x59b368, 0.12, 1.05, 0.17); bx(g, 0.16, 0.14, 0.03, 0x59b368, -0.16, 1.3, 0.17); // algae patches
        bx(g, 0.2, 0.16, 0.1, 0xf2e3c2, 0.34, 1.52, 0.12); bx(g, 0.14, 0.1, 0.08, 0xe0cfa4, 0.34, 1.64, 0.12); // shell on shoulder
      }
    } else if (type === "skeleton" || type === "stray") {
      const bone = type === "stray" ? 0xcfe0e8 : 0xdcdcdc;
      const dark = type === "stray" ? 0x8fa8b5 : 0xb0b0b0;
      legL = limb(g, 0.13, 0.78, 0.13, bone, -0.16, 0.78, 0);
      legR = limb(g, 0.13, 0.78, 0.13, bone, 0.16, 0.78, 0);
      bx(g, 0.14, 0.72, 0.14, bone, 0, 1.14, 0); // spine
      bx(g, 0.56, 0.06, 0.36, bone, 0, 1.34, 0); bx(g, 0.56, 0.06, 0.36, bone, 0, 1.2, 0); bx(g, 0.56, 0.06, 0.36, bone, 0, 1.06, 0); // ribs ×3
      bx(g, 0.44, 0.14, 0.3, bone, 0, 0.84, 0); // pelvis
      armL = limb(g, 0.11, 0.68, 0.11, bone, -0.4, 1.44, 0);
      armR = limb(g, 0.11, 0.68, 0.11, bone, 0.4, 1.44, 0);
      bx(armL, 0.14, 0.14, 0.14, bone, 0, -0.72, 0); bx(armR, 0.14, 0.14, 0.14, bone, 0, -0.72, 0); // hands
      bx(g, 0.54, 0.5, 0.52, bone, 0, 1.8, 0); // skull
      bx(g, 0.13, 0.15, 0.03, 0x10151c, -0.12, 1.86, 0.27); bx(g, 0.13, 0.15, 0.03, 0x10151c, 0.12, 1.86, 0.27); // eye sockets
      if (type === "stray") { bx(g, 0.05, 0.05, 0.035, 0x7ae8f2, -0.12, 1.86, 0.27, 0x226677); bx(g, 0.05, 0.05, 0.035, 0x7ae8f2, 0.12, 1.86, 0.27, 0x226677); } // icy glow in sockets
      bx(g, 0.07, 0.1, 0.03, 0x10151c, 0, 1.74, 0.27); // nose hole
      bx(g, 0.36, 0.12, 0.4, bone, 0, 1.56, 0.02); // jaw
      bx(g, 0.03, 0.1, 0.02, dark, -0.09, 1.56, 0.23); bx(g, 0.03, 0.1, 0.02, dark, 0, 1.56, 0.23); bx(g, 0.03, 0.1, 0.02, dark, 0.09, 1.56, 0.23); // teeth grooves ×3
      bx(g, 0.2, 0.16, 0.2, dark, -0.4, 1.5, 0); bx(g, 0.2, 0.16, 0.2, dark, 0.4, 1.5, 0); // shoulder joints
      shoes(0x9aa0a4);
      // Bow in the right hand: curved limb + string.
      bx(armR, 0.06, 0.8, 0.06, 0x7a5230, 0.1, -0.75, 0.15);
      bx(armR, 0.02, 0.72, 0.02, 0xf5f5f5, 0.1, -0.75, 0.1);
      if (type === "stray") {
        const rag = 0x6a7076;
        bx(g, 0.64, 0.4, 0.36, rag, 0, 1.32, -0.02); // tattered cloak
        bx(g, 0.3, 0.34, 0.06, rag, -0.2, 1.05, 0.16); bx(g, 0.24, 0.26, 0.06, rag, 0.18, 1.12, 0.16); // hanging rags
        bx(g, 0.16, 0.12, 0.03, 0xffffff, 0.14, 2.0, 0.2); bx(g, 0.13, 0.1, 0.03, 0xffffff, -0.3, 1.42, 0.1); // frost patches
      }
    } else if (type === "spider") {
      const body = 0x3a3230, mark = 0x6e2f26;
      bx(g, 0.66, 0.52, 0.78, body, 0, 0.58, -0.3); // abdomen
      bx(g, 0.4, 0.2, 0.3, mark, 0, 0.78, -0.42); // back marking
      bx(g, 0.14, 0.1, 0.2, 0x8a4a3a, 0, 0.62, -0.62); // marking stripe
      bx(g, 0.48, 0.42, 0.46, body, 0, 0.52, 0.28); // thorax/head
      bx(g, 0.11, 0.11, 0.03, 0xe8382e, -0.09, 0.56, 0.52, 0x551108); bx(g, 0.11, 0.11, 0.03, 0xe8382e, 0.09, 0.56, 0.52, 0x551108); // main eyes
      bx(g, 0.05, 0.05, 0.03, 0xe8382e, -0.17, 0.64, 0.5); bx(g, 0.05, 0.05, 0.03, 0xe8382e, 0.17, 0.64, 0.5);
      bx(g, 0.05, 0.05, 0.03, 0xe8382e, -0.05, 0.68, 0.51); bx(g, 0.05, 0.05, 0.03, 0xe8382e, 0.05, 0.68, 0.51); // small eyes ×4
      bx(g, 0.06, 0.14, 0.06, 0xf5f0e6, -0.1, 0.36, 0.5); bx(g, 0.06, 0.14, 0.06, 0xf5f0e6, 0.1, 0.36, 0.5); // fangs
      bx(g, 0.12, 0.12, 0.16, body, 0, 0.5, -0.78); // spinneret
      // Eight jointed legs: upper segment angled out, lower reaching down.
      const mkLeg = (sx: number, z: number, front: boolean) => {
        const pivot = new THREE.Group(); pivot.position.set(sx * 0.26, 0.62, z); g.add(pivot);
        const up = bx(pivot, 0.09, 0.09, 0.55, body, sx * 0.24, 0.12, 0); up.rotation.y = sx * 0.5;
        const low = bx(pivot, 0.07, 0.55, 0.07, body, sx * 0.48, -0.18, 0.05);
        low.rotation.z = sx * 0.25;
        return front ? pivot : pivot;
      };
      legL = mkLeg(-1, 0.38, true); legR = mkLeg(1, 0.38, true);
      armL = mkLeg(-1, 0.05, false); armR = mkLeg(1, 0.05, false);
      mkLeg(-1, -0.28, false); mkLeg(1, -0.28, false);
      mkLeg(-1, -0.55, false); mkLeg(1, -0.55, false);
      barY = 1.15;
    } else if (type === "creeper") {
      const green = 0x58b02c, darkG = 0x3e7d24, lightG = 0x7ed957;
      bx(g, 0.5, 0.82, 0.34, green, 0, 0.98, 0); // body column
      bx(g, 0.52, 0.1, 0.36, darkG, 0, 1.42, 0); // neck ring
      bx(g, 0.56, 0.56, 0.56, green, 0, 1.86, 0); // head
      bx(g, 0.12, 0.14, 0.03, 0x101510, -0.13, 1.94, 0.29); bx(g, 0.12, 0.14, 0.03, 0x101510, 0.13, 1.94, 0.29); // eyes
      bx(g, 0.1, 0.16, 0.03, 0x101510, 0, 1.78, 0.29); // nose bridge
      bx(g, 0.1, 0.2, 0.03, 0x101510, 0, 1.6, 0.29); bx(g, 0.12, 0.1, 0.03, 0x101510, -0.11, 1.66, 0.29); bx(g, 0.12, 0.1, 0.03, 0x101510, 0.11, 1.66, 0.29); // mouth
      bx(g, 0.2, 0.24, 0.03, darkG, -0.1, 1.1, 0.18); bx(g, 0.16, 0.18, 0.03, darkG, 0.14, 0.78, 0.18); bx(g, 0.18, 0.2, 0.03, darkG, 0.05, 2.0, 0.29); // dark mottling
      bx(g, 0.14, 0.16, 0.03, lightG, 0.12, 1.24, 0.18); bx(g, 0.12, 0.14, 0.03, lightG, -0.15, 0.9, 0.18); // light mottling
      legL = limb(g, 0.18, 0.4, 0.18, green, -0.14, 0.4, 0.12);
      legR = limb(g, 0.18, 0.4, 0.18, green, 0.14, 0.4, 0.12);
      armL = limb(g, 0.18, 0.4, 0.18, green, -0.14, 0.4, -0.14);
      armR = limb(g, 0.18, 0.4, 0.18, green, 0.14, 0.4, -0.14);
      bx(legL, 0.2, 0.1, 0.2, darkG, 0, -0.36, 0); bx(legR, 0.2, 0.1, 0.2, darkG, 0, -0.36, 0);
      bx(armL, 0.2, 0.1, 0.2, darkG, 0, -0.36, 0); bx(armR, 0.2, 0.1, 0.2, darkG, 0, -0.36, 0); // feet
      barY = 2.3;
    } else if (type === "enderman") {
      const black = 0x241f2e, dark = 0x17131f;
      legL = limb(g, 0.16, 1.1, 0.16, black, -0.14, 1.1, 0);
      legR = limb(g, 0.16, 1.1, 0.16, black, 0.14, 1.1, 0);
      bx(g, 0.44, 0.14, 0.26, dark, 0, 1.14, 0); // hips
      bx(g, 0.5, 0.78, 0.28, black, 0, 1.56, 0); // torso
      armL = limb(g, 0.13, 1.05, 0.13, black, -0.34, 1.9, 0);
      armR = limb(g, 0.13, 1.05, 0.13, black, 0.34, 1.9, 0);
      bx(armL, 0.15, 0.18, 0.15, dark, 0, -1.06, 0); bx(armR, 0.15, 0.18, 0.15, dark, 0, -1.06, 0); // hands
      bx(g, 0.2, 0.22, 0.2, black, 0, 2.02, 0); // neck
      bx(g, 0.46, 0.46, 0.46, black, 0, 2.32, 0); // head
      bx(g, 0.14, 0.05, 0.03, 0xc86bff, -0.11, 2.36, 0.24, 0x552277); bx(g, 0.14, 0.05, 0.03, 0xc86bff, 0.11, 2.36, 0.24, 0x552277); // glowing purple eyes
      bx(g, 0.4, 0.1, 0.4, dark, 0, 2.06, 0.03); // jaw
      const speck = 0x8a5fd0;
      bx(g, 0.06, 0.06, 0.03, speck, -0.14, 1.7, 0.15); bx(g, 0.05, 0.05, 0.03, speck, 0.18, 1.44, 0.15);
      bx(armL, 0.05, 0.05, 0.14, speck, 0, -0.5, 0); bx(armR, 0.05, 0.05, 0.14, speck, 0, -0.3, 0);
      bx(legL, 0.05, 0.05, 0.17, speck, 0, -0.7, 0); // purple speckles
      barY = 2.75;
    } else if (type === "slime") {
      const outer = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.82, 0.82),
        new THREE.MeshLambertMaterial({ color: 0x7ac74f, transparent: true, opacity: 0.72 }));
      outer.position.y = 0.46; g.add(outer);
      bx(g, 0.5, 0.5, 0.5, 0x5da83c, 0, 0.44, 0); // inner core
      bx(g, 0.92, 0.16, 0.92, 0x8fd45e, 0, 0.08, 0); // squishy base skirt
      bx(g, 0.6, 0.6, 0.03, 0x9fe873, 0, 0.5, 0.4); // glossy front highlight
      bx(g, 0.09, 0.15, 0.03, 0x1e4620, -0.14, 0.55, 0.42); bx(g, 0.09, 0.15, 0.03, 0x1e4620, 0.14, 0.55, 0.42); // eyes
      bx(g, 0.03, 0.04, 0.032, 0xeaffea, -0.11, 0.6, 0.42); bx(g, 0.03, 0.04, 0.032, 0xeaffea, 0.17, 0.6, 0.42); // glints
      bx(g, 0.16, 0.05, 0.03, 0x1e4620, 0, 0.32, 0.42); // mouth
      bx(g, 0.12, 0.1, 0.03, 0x9fe873, -0.26, 0.3, 0.42); bx(g, 0.12, 0.1, 0.03, 0x9fe873, 0.26, 0.3, 0.42); // cheeks
      bx(g, 0.14, 0.14, 0.14, 0xa8ec82, -0.18, 0.62, 0.1); bx(g, 0.1, 0.1, 0.1, 0xa8ec82, 0.2, 0.3, -0.12); bx(g, 0.08, 0.08, 0.08, 0xa8ec82, 0.05, 0.72, -0.15); // inner bubbles
      bx(g, 0.07, 0.07, 0.03, 0x5da83c, -0.3, 0.78, 0.2); bx(g, 0.06, 0.06, 0.03, 0x5da83c, 0.28, 0.2, 0.41); bx(g, 0.06, 0.06, 0.03, 0x5da83c, 0.1, 0.86, 0.1); // speckles
      bx(g, 0.2, 0.12, 0.2, 0x8fd45e, 0, 0.92, 0); // top knob
      legL = new THREE.Group(); legR = new THREE.Group(); armL = legL; armR = legR; g.add(legL, legR);
      barY = 1.1;
    } else if (type === "witch") {
      const robe = 0x5b3a6e, skinC = 0xa8b08a;
      legL = limb(g, 0.2, 0.5, 0.2, 0x2e2438, -0.15, 0.5, 0);
      legR = limb(g, 0.2, 0.5, 0.2, 0x2e2438, 0.15, 0.5, 0);
      bx(g, 0.68, 0.85, 0.42, robe, 0, 0.72, 0); // robe skirt
      bx(g, 0.6, 0.62, 0.34, robe, 0, 1.36, 0); // robe torso
      bx(g, 0.7, 0.1, 0.44, 0x4a2d59, 0, 0.34, 0); // hem trim
      bx(g, 0.62, 0.09, 0.36, 0x2e2438, 0, 1.08, 0); bx(g, 0.12, 0.12, 0.03, 0xf2c14e, 0, 1.08, 0.19); // belt + buckle
      armL = limb(g, 0.2, 0.66, 0.2, robe, -0.41, 1.6, 0);
      armR = limb(g, 0.2, 0.66, 0.2, robe, 0.41, 1.6, 0);
      bx(armL, 0.17, 0.16, 0.17, skinC, 0, -0.68, 0); bx(armR, 0.17, 0.16, 0.17, skinC, 0, -0.68, 0); // hands
      bx(g, 0.5, 0.5, 0.5, skinC, 0, 1.94, 0); // head
      face(0x243020, { mouth: 0x3a4430, brow: 0x4a5540 });
      bx(g, 0.13, 0.36, 0.14, skinC, 0, 1.86, 0.32); // long nose
      bx(g, 0.06, 0.06, 0.04, 0x5d7a3a, 0.05, 1.8, 0.4); // wart
      bx(g, 0.64, 0.06, 0.64, 0x2e4038, 0, 2.22, 0); // hat brim
      bx(g, 0.4, 0.34, 0.4, 0x2e4038, 0, 2.4, 0); bx(g, 0.2, 0.3, 0.2, 0x2e4038, 0.04, 2.68, 0); // hat cone + tip
      bx(g, 0.42, 0.08, 0.42, 0xf2c14e, 0, 2.26, 0); // hat band
      bx(armR, 0.13, 0.2, 0.13, 0xd84a8a, 0, -0.85, 0.08); bx(armR, 0.07, 0.1, 0.07, 0x8a5a2b, 0, -0.68, 0.08); // potion bottle in hand
      barY = 2.95;
    } else {
      // Pillager: grey skin, dark raider outfit, crossbow.
      const skinC = 0x8a8d90, outfit = 0x4a423c;
      humanoid(skinC, outfit, 0x3a332e);
      face(0x1d2733, { mouth: 0x2b2b2b, brow: 0x3a3a3a });
      bx(g, 0.13, 0.32, 0.13, skinC, 0, 1.72, 0.3); // long nose
      bx(g, 0.64, 0.4, 0.03, 0x6e625a, 0, 1.22, 0.17); // vest panel
      bx(g, 0.64, 0.09, 0.34, 0x2b2b2b, 0, 0.84, 0); bx(g, 0.12, 0.12, 0.03, 0xf2c14e, 0, 0.84, 0.18); // belt + buckle
      bx(armL, 0.24, 0.18, 0.24, 0x5d5348, 0, -0.08, 0); bx(armR, 0.24, 0.18, 0.24, 0x5d5348, 0, -0.08, 0); // shoulder pads
      bx(armL, 0.17, 0.16, 0.17, skinC, 0, -0.68, 0); bx(armR, 0.17, 0.16, 0.17, skinC, 0, -0.68, 0); // hands
      shoes(0x241f1c);
      bx(g, 0.09, 0.09, 0.52, 0x6e4a26, 0, 1.18, 0.42); // crossbow stock
      bx(g, 0.46, 0.06, 0.08, 0x54381e, 0, 1.22, 0.62); // crossbow limbs
      bx(g, 0.02, 0.02, 0.4, 0xf5f5f5, 0, 1.26, 0.45); // string
    }
    const barBg = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.11), new THREE.MeshBasicMaterial({ color: 0x1d2733, side: THREE.DoubleSide }));
    barBg.position.y = barY;
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.07), new THREE.MeshBasicMaterial({ color: 0x58b02c, side: THREE.DoubleSide }));
    bar.position.y = barY; bar.position.z = 0.002;
    g.add(barBg, bar);
    return { group: g, legL, legR, armL, armR, bar, barBg, tail };
  }

  /** Build a recognizable voxel animal: species body plan, features and
   * animation pivots (tail / wings / head / saddle / collar). */
  private makeAnimalGroup(kind: Bot["kind"]): { group: THREE.Group; legL: THREE.Group; legR: THREE.Group; armL: THREE.Group; armR: THREE.Group; bar: THREE.Mesh; barBg: THREE.Mesh; tail?: THREE.Group; wingL?: THREE.Group; wingR?: THREE.Group; headG?: THREE.Group; saddleMesh?: THREE.Object3D; collarMesh?: THREE.Object3D } {
    const g = new THREE.Group();
    const M = (c: number) => new THREE.MeshLambertMaterial({ color: c });
    const bx = (parent: THREE.Object3D, w: number, h: number, d: number, c: number, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(c));
      m.position.set(x, y, z); parent.add(m); return m;
    };
    const leg = (parent: THREE.Object3D, w: number, h: number, d: number, c: number, x: number, z: number) => {
      const pivot = new THREE.Group(); pivot.position.set(x, h, z);
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(c));
      m.position.y = -h / 2; pivot.add(m); parent.add(pivot); return pivot;
    };
    // Shared detail helpers: eyes with glints, and hooves at leg bottoms.
    const eyes = (parent: THREE.Object3D, dx: number, y: number, z: number, c = 0x1d2733) => {
      bx(parent, 0.055, 0.07, 0.03, c, -dx, y, z);
      bx(parent, 0.055, 0.07, 0.03, c, dx, y, z);
      bx(parent, 0.02, 0.025, 0.032, 0xffffff, -dx + 0.014, y + 0.02, z);
      bx(parent, 0.02, 0.025, 0.032, 0xffffff, dx + 0.014, y + 0.02, z);
    };
    const hooves = (c: number, lx: number, lz: number, w = 0.17) => {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(g, w, 0.09, w, c, sx * lx, 0.045, sz * lz);
    };
    let legL!: THREE.Group, legR!: THREE.Group, armL!: THREE.Group, armR!: THREE.Group;
    let tail: THREE.Group | undefined, wingL: THREE.Group | undefined, wingR: THREE.Group | undefined, headG: THREE.Group | undefined;
    let saddleMesh: THREE.Object3D | undefined, collarMesh: THREE.Object3D | undefined;
    let barY = 1.4;
    if (kind === "pig") {
      const pink = 0xf2a0b5, dark = 0xd97b95;
      bx(g, 0.62, 0.55, 0.95, pink, 0, 0.62, 0);
      legL = leg(g, 0.16, 0.34, 0.16, dark, -0.2, -0.32); legR = leg(g, 0.16, 0.34, 0.16, dark, 0.2, -0.32);
      armL = leg(g, 0.16, 0.34, 0.16, dark, -0.2, 0.32); armR = leg(g, 0.16, 0.34, 0.16, dark, 0.2, 0.32);
      headG = new THREE.Group(); headG.position.set(0, 0.72, 0.5); g.add(headG);
      bx(headG, 0.46, 0.42, 0.4, pink, 0, 0, 0.12);
      bx(headG, 0.24, 0.16, 0.1, 0xe77f9d, 0, -0.04, 0.36); // snout
      bx(headG, 0.12, 0.14, 0.05, pink, -0.16, 0.27, 0.05); bx(headG, 0.12, 0.14, 0.05, pink, 0.16, 0.27, 0.05); // ears
      eyes(headG, 0.12, 0.06, 0.33);
      bx(headG, 0.045, 0.05, 0.02, 0xb85a76, -0.055, -0.04, 0.415); bx(headG, 0.045, 0.05, 0.02, 0xb85a76, 0.055, -0.04, 0.415); // nostrils
      bx(headG, 0.07, 0.08, 0.02, 0xf7c3d0, -0.16, 0.27, 0.09); bx(headG, 0.07, 0.08, 0.02, 0xf7c3d0, 0.16, 0.27, 0.09); // inner ears
      bx(g, 0.5, 0.22, 0.7, 0xf7c3d0, 0, 0.4, 0); // pale belly
      hooves(0xc97f96, 0.2, 0.32);
      tail = new THREE.Group(); tail.position.set(0, 0.78, -0.5); g.add(tail);
      const t = bx(tail, 0.07, 0.3, 0.07, dark, 0, 0.08, -0.06); t.rotation.x = 0.7; // curly tail stub
      barY = 1.25;
    } else if (kind === "cow") {
      const brown = 0x7a5230, white = 0xf5f0e6;
      bx(g, 0.7, 0.62, 1.05, brown, 0, 0.78, 0);
      bx(g, 0.72, 0.4, 0.4, white, 0, 0.86, -0.18); // patch
      bx(g, 0.4, 0.64, 0.5, white, -0.16, 0.78, 0.2); // patch
      legL = leg(g, 0.18, 0.48, 0.18, 0x5d3d22, -0.24, -0.38); legR = leg(g, 0.18, 0.48, 0.18, 0x5d3d22, 0.24, -0.38);
      armL = leg(g, 0.18, 0.48, 0.18, 0x5d3d22, -0.24, 0.38); armR = leg(g, 0.18, 0.48, 0.18, 0x5d3d22, 0.24, 0.38);
      bx(g, 0.34, 0.24, 0.3, 0xf2a0b5, 0, 0.34, -0.3); // udder
      headG = new THREE.Group(); headG.position.set(0, 0.98, 0.55); g.add(headG);
      bx(headG, 0.5, 0.46, 0.42, brown, 0, 0, 0.1);
      bx(headG, 0.4, 0.22, 0.12, 0xd9b48f, 0, -0.14, 0.34); // muzzle
      bx(headG, 0.2, 0.07, 0.07, 0xe8e0cc, -0.34, 0.16, 0.05); bx(headG, 0.2, 0.07, 0.07, 0xe8e0cc, 0.34, 0.16, 0.05); // horns
      eyes(headG, 0.14, 0.07, 0.32);
      bx(headG, 0.05, 0.04, 0.02, 0x8a6a4a, -0.09, -0.14, 0.41); bx(headG, 0.05, 0.04, 0.02, 0x8a6a4a, 0.09, -0.14, 0.41); // nostrils
      bx(headG, 0.08, 0.16, 0.2, brown, -0.3, 0.02, 0.02); bx(headG, 0.08, 0.16, 0.2, brown, 0.3, 0.02, 0.02); // ears
      bx(g, 0.1, 0.12, 0.1, 0xf2c14e, 0, 0.52, 0.42); // neck bell
      hooves(0x3d2a18, 0.24, 0.38);
      tail = new THREE.Group(); tail.position.set(0, 0.95, -0.55); g.add(tail);
      bx(tail, 0.08, 0.55, 0.08, 0x5d3d22, 0, -0.2, -0.04);
      bx(tail, 0.13, 0.16, 0.13, 0x2e2015, 0, -0.5, -0.04); // tail tuft
      barY = 1.5;
    } else if (kind === "sheep") {
      const wool = 0xf2f2ee, face = 0x4a4038;
      bx(g, 0.68, 0.62, 0.95, wool, 0, 0.72, 0);
      bx(g, 0.74, 0.3, 0.7, wool, 0, 1.05, 0); // fluffy top
      legL = leg(g, 0.15, 0.42, 0.15, face, -0.22, -0.32); legR = leg(g, 0.15, 0.42, 0.15, face, 0.22, -0.32);
      armL = leg(g, 0.15, 0.42, 0.15, face, -0.22, 0.32); armR = leg(g, 0.15, 0.42, 0.15, face, 0.22, 0.32);
      headG = new THREE.Group(); headG.position.set(0, 0.82, 0.5); g.add(headG);
      bx(headG, 0.4, 0.4, 0.42, face, 0, 0, 0.12);
      bx(headG, 0.44, 0.18, 0.3, wool, 0, 0.26, 0.02); // woolly cap
      eyes(headG, 0.11, 0.04, 0.34);
      bx(headG, 0.16, 0.07, 0.05, face, -0.26, 0.05, 0.05); bx(headG, 0.16, 0.07, 0.05, face, 0.26, 0.05, 0.05); // ears
      bx(headG, 0.07, 0.05, 0.02, 0x2b241e, 0, -0.1, 0.34); // nose
      bx(g, 0.2, 0.3, 0.5, wool, -0.4, 0.66, 0); bx(g, 0.2, 0.3, 0.5, wool, 0.4, 0.66, 0); // woolly side puffs
      hooves(0x35302a, 0.22, 0.32, 0.15);
      tail = new THREE.Group(); tail.position.set(0, 0.8, -0.5); g.add(tail);
      bx(tail, 0.16, 0.16, 0.16, wool, 0, 0, -0.05);
      barY = 1.45;
    } else if (kind === "chicken") {
      const white = 0xf7f5ef;
      const body = bx(g, 0.44, 0.42, 0.55, white, 0, 0.48, 0); body.rotation.x = -0.15;
      legL = leg(g, 0.07, 0.28, 0.07, 0xe8930c, -0.12, -0.1); legR = leg(g, 0.07, 0.28, 0.07, 0xe8930c, 0.12, -0.1);
      armL = legL; armR = legR;
      wingL = new THREE.Group(); wingL.position.set(-0.24, 0.6, 0); g.add(wingL);
      bx(wingL, 0.06, 0.3, 0.4, 0xeae6da, -0.03, -0.12, 0);
      wingR = new THREE.Group(); wingR.position.set(0.24, 0.6, 0); g.add(wingR);
      bx(wingR, 0.06, 0.3, 0.4, 0xeae6da, 0.03, -0.12, 0);
      headG = new THREE.Group(); headG.position.set(0, 0.78, 0.26); g.add(headG);
      bx(headG, 0.3, 0.3, 0.3, white, 0, 0.08, 0.05);
      bx(headG, 0.12, 0.08, 0.16, 0xf2a41c, 0, 0.02, 0.26); // beak
      bx(headG, 0.1, 0.14, 0.16, 0xd8384a, 0, 0.3, 0.02); // comb
      bx(headG, 0.07, 0.1, 0.1, 0xd8384a, -0.09, 0.26, 0.02); bx(headG, 0.07, 0.1, 0.1, 0xd8384a, 0.09, 0.26, 0.02); // comb side lobes
      bx(headG, 0.08, 0.12, 0.06, 0xd8384a, 0, -0.12, 0.2); // wattle
      eyes(headG, 0.1, 0.12, 0.21);
      bx(g, 0.16, 0.05, 0.1, 0xe8930c, -0.12, 0.03, 0.02); bx(g, 0.16, 0.05, 0.1, 0xe8930c, 0.12, 0.03, 0.02); // feet
      tail = new THREE.Group(); tail.position.set(0, 0.62, -0.3); g.add(tail);
      const tf = bx(tail, 0.3, 0.34, 0.08, 0xeae6da, 0, 0.14, -0.05); tf.rotation.x = -0.6; // tail feathers
      const tf2 = bx(tail, 0.12, 0.3, 0.07, 0xded8c8, -0.14, 0.12, -0.05); tf2.rotation.x = -0.6; tf2.rotation.z = 0.3;
      const tf3 = bx(tail, 0.12, 0.3, 0.07, 0xded8c8, 0.14, 0.12, -0.05); tf3.rotation.x = -0.6; tf3.rotation.z = -0.3;
      barY = 1.15;
    } else if (kind === "horse") {
      const coat = 0x8a5a33, mane = 0x4a2f1a;
      bx(g, 0.62, 0.68, 1.25, coat, 0, 1.02, 0);
      legL = leg(g, 0.16, 0.72, 0.16, 0x6e4525, -0.2, -0.45); legR = leg(g, 0.16, 0.72, 0.16, 0x6e4525, 0.2, -0.45);
      armL = leg(g, 0.16, 0.72, 0.16, 0x6e4525, -0.2, 0.45); armR = leg(g, 0.16, 0.72, 0.16, 0x6e4525, 0.2, 0.45);
      const neck = bx(g, 0.3, 0.62, 0.34, coat, 0, 1.42, 0.62); neck.rotation.x = 0.5;
      bx(g, 0.16, 0.6, 0.12, mane, 0, 1.52, 0.48).rotation.x = 0.5; // mane
      headG = new THREE.Group(); headG.position.set(0, 1.68, 0.82); g.add(headG);
      bx(headG, 0.34, 0.36, 0.55, coat, 0, 0, 0.14);
      bx(headG, 0.26, 0.24, 0.22, 0xa8794d, 0, -0.08, 0.48); // muzzle
      bx(headG, 0.09, 0.2, 0.09, coat, -0.12, 0.28, 0); bx(headG, 0.09, 0.2, 0.09, coat, 0.12, 0.28, 0); // ears
      eyes(headG, 0.175, 0.08, 0.3);
      bx(headG, 0.05, 0.04, 0.02, 0x5d3d22, -0.07, -0.12, 0.6); bx(headG, 0.05, 0.04, 0.02, 0x5d3d22, 0.07, -0.12, 0.6); // nostrils
      bx(headG, 0.09, 0.34, 0.03, 0xf5f0e6, 0, 0.02, 0.42); // face blaze
      bx(headG, 0.2, 0.12, 0.2, mane, 0, 0.3, 0.1); // forelock
      hooves(0x3a3a3a, 0.2, 0.45, 0.18);
      saddleMesh = bx(g, 0.66, 0.14, 0.55, 0x9c3d2e, 0, 1.42, 0.05);
      saddleMesh.visible = false;
      tail = new THREE.Group(); tail.position.set(0, 1.2, -0.65); g.add(tail);
      bx(tail, 0.14, 0.7, 0.14, mane, 0, -0.3, -0.05);
      barY = 2.1;
    } else if (kind === "wolf") {
      const grey = 0x9aa0a6, light = 0xd8dade;
      bx(g, 0.5, 0.5, 0.85, grey, 0, 0.62, 0);
      bx(g, 0.4, 0.3, 0.4, light, 0, 0.5, 0.3); // chest
      legL = leg(g, 0.14, 0.4, 0.14, 0x84898f, -0.17, -0.3); legR = leg(g, 0.14, 0.4, 0.14, 0x84898f, 0.17, -0.3);
      armL = leg(g, 0.14, 0.4, 0.14, 0x84898f, -0.17, 0.3); armR = leg(g, 0.14, 0.4, 0.14, 0x84898f, 0.17, 0.3);
      headG = new THREE.Group(); headG.position.set(0, 0.82, 0.45); g.add(headG);
      bx(headG, 0.4, 0.36, 0.38, grey, 0, 0, 0.08);
      bx(headG, 0.22, 0.18, 0.26, light, 0, -0.08, 0.32); // snout
      bx(headG, 0.1, 0.18, 0.06, grey, -0.13, 0.26, 0); bx(headG, 0.1, 0.18, 0.06, grey, 0.13, 0.26, 0); // ears
      eyes(headG, 0.12, 0.06, 0.28);
      bx(headG, 0.09, 0.06, 0.03, 0x1d2733, 0, -0.05, 0.46); // nose tip
      bx(headG, 0.06, 0.1, 0.02, 0xd8dade, -0.13, 0.26, 0.04); bx(headG, 0.06, 0.1, 0.02, 0xd8dade, 0.13, 0.26, 0.04); // inner ears
      bx(g, 0.52, 0.16, 0.6, 0x84898f, 0, 0.82, -0.05); // darker back saddle
      hooves(0x6e7378, 0.17, 0.3, 0.15);
      collarMesh = bx(g, 0.46, 0.12, 0.46, 0xd8384a, 0, 0.82, 0.38);
      collarMesh.visible = false;
      tail = new THREE.Group(); tail.position.set(0, 0.78, -0.45); g.add(tail);
      const t = bx(tail, 0.14, 0.14, 0.5, grey, 0, 0.1, -0.22); t.rotation.x = -0.5;
      barY = 1.3;
    } else if (kind === "cat") {
      const coat = 0xe8930c, stripe = 0xb96e08;
      bx(g, 0.36, 0.34, 0.6, coat, 0, 0.42, 0);
      bx(g, 0.38, 0.1, 0.12, stripe, 0, 0.55, -0.05); bx(g, 0.38, 0.1, 0.12, stripe, 0, 0.55, -0.22); // tabby stripes
      legL = leg(g, 0.1, 0.26, 0.1, coat, -0.11, -0.2); legR = leg(g, 0.1, 0.26, 0.1, coat, 0.11, -0.2);
      armL = leg(g, 0.1, 0.26, 0.1, coat, -0.11, 0.2); armR = leg(g, 0.1, 0.26, 0.1, coat, 0.11, 0.2);
      headG = new THREE.Group(); headG.position.set(0, 0.58, 0.32); g.add(headG);
      bx(headG, 0.34, 0.3, 0.3, coat, 0, 0, 0.06);
      bx(headG, 0.09, 0.16, 0.05, coat, -0.11, 0.22, 0.02); bx(headG, 0.09, 0.16, 0.05, coat, 0.11, 0.22, 0.02); // ears
      bx(headG, 0.02, 0.02, 0.3, 0xf5f0e6, -0.14, -0.02, 0.14); bx(headG, 0.02, 0.02, 0.3, 0xf5f0e6, 0.14, -0.02, 0.14); // whiskers
      eyes(headG, 0.09, 0.03, 0.22, 0x2e7d32);
      bx(headG, 0.05, 0.04, 0.02, 0xe77f9d, 0, -0.05, 0.22); // pink nose
      bx(headG, 0.05, 0.09, 0.02, 0xf2b8c6, -0.11, 0.22, 0.05); bx(headG, 0.05, 0.09, 0.02, 0xf2b8c6, 0.11, 0.22, 0.05); // inner ears
      bx(headG, 0.05, 0.06, 0.02, stripe, -0.06, 0.16, 0.2); bx(headG, 0.05, 0.06, 0.02, stripe, 0.06, 0.16, 0.2); // forehead stripes
      bx(g, 0.3, 0.2, 0.2, 0xf7ead8, 0, 0.36, 0.24); // cream chest bib
      tail = new THREE.Group(); tail.position.set(0, 0.5, -0.32); g.add(tail);
      const t = bx(tail, 0.09, 0.5, 0.09, coat, 0, 0.22, -0.06); t.rotation.x = 0.25;
      bx(tail, 0.095, 0.12, 0.095, stripe, 0, 0.44, -0.12); // dark tail tip
      barY = 0.95;
    } else if (kind === "rabbit") {
      const grey = 0xb9bdc2;
      bx(g, 0.36, 0.34, 0.5, grey, 0, 0.32, 0);
      legL = leg(g, 0.12, 0.18, 0.2, 0xa6abb1, -0.12, -0.16); legR = leg(g, 0.12, 0.18, 0.2, 0xa6abb1, 0.12, -0.16);
      armL = leg(g, 0.09, 0.16, 0.09, grey, -0.11, 0.16); armR = leg(g, 0.09, 0.16, 0.09, grey, 0.11, 0.16);
      headG = new THREE.Group(); headG.position.set(0, 0.5, 0.26); g.add(headG);
      bx(headG, 0.3, 0.28, 0.28, grey, 0, 0, 0.05);
      bx(headG, 0.09, 0.42, 0.05, grey, -0.08, 0.34, 0); bx(headG, 0.09, 0.42, 0.05, grey, 0.08, 0.34, 0); // long ears
      bx(headG, 0.07, 0.3, 0.02, 0xf2b8c6, -0.08, 0.34, 0.03); bx(headG, 0.07, 0.3, 0.02, 0xf2b8c6, 0.08, 0.34, 0.03); // inner ears
      eyes(headG, 0.09, 0.04, 0.2);
      bx(headG, 0.06, 0.04, 0.02, 0xe77f9d, 0, -0.03, 0.2); // pink nose
      bx(headG, 0.07, 0.09, 0.02, 0xf5f5f5, 0, -0.1, 0.19); // front teeth
      bx(headG, 0.1, 0.12, 0.1, 0xd4d8dc, -0.17, -0.04, 0.08); bx(headG, 0.1, 0.12, 0.1, 0xd4d8dc, 0.17, -0.04, 0.08); // cheek puffs
      bx(g, 0.3, 0.22, 0.34, 0xf5f5f5, 0, 0.28, 0.08); // white belly
      tail = new THREE.Group(); tail.position.set(0, 0.36, -0.27); g.add(tail);
      bx(tail, 0.16, 0.16, 0.16, 0xf5f5f5, 0, 0, -0.03); // puff tail
      barY = 1.0;
    } else if (kind === "fox") {
      const orange = 0xe8762a, white = 0xf7f2e8;
      bx(g, 0.46, 0.44, 0.8, orange, 0, 0.55, 0);
      bx(g, 0.36, 0.3, 0.24, white, 0, 0.48, 0.36); // white chest
      legL = leg(g, 0.12, 0.34, 0.12, 0x8a4a1c, -0.15, -0.28); legR = leg(g, 0.12, 0.34, 0.12, 0x8a4a1c, 0.15, -0.28);
      armL = leg(g, 0.12, 0.34, 0.12, 0x8a4a1c, -0.15, 0.28); armR = leg(g, 0.12, 0.34, 0.12, 0x8a4a1c, 0.15, 0.28);
      headG = new THREE.Group(); headG.position.set(0, 0.74, 0.42); g.add(headG);
      bx(headG, 0.38, 0.34, 0.36, orange, 0, 0, 0.06);
      bx(headG, 0.2, 0.16, 0.24, white, 0, -0.1, 0.28); // muzzle
      bx(headG, 0.11, 0.22, 0.06, orange, -0.13, 0.26, 0); bx(headG, 0.11, 0.22, 0.06, orange, 0.13, 0.26, 0); // ears
      eyes(headG, 0.11, 0.05, 0.25);
      bx(headG, 0.08, 0.05, 0.03, 0x1d2733, 0, -0.06, 0.41); // black nose tip
      bx(headG, 0.06, 0.12, 0.02, white, -0.13, 0.26, 0.04); bx(headG, 0.06, 0.12, 0.02, white, 0.13, 0.26, 0.04); // inner ears
      bx(headG, 0.08, 0.14, 0.14, white, -0.22, -0.06, 0.1); bx(headG, 0.08, 0.14, 0.14, white, 0.22, -0.06, 0.1); // white cheeks
      hooves(0x5d3416, 0.15, 0.28, 0.13);
      tail = new THREE.Group(); tail.position.set(0, 0.62, -0.42); g.add(tail);
      const t = bx(tail, 0.2, 0.2, 0.55, orange, 0, 0.05, -0.24); t.rotation.x = -0.35;
      bx(tail, 0.21, 0.21, 0.18, white, 0, 0.16, -0.48).rotation.x = -0.35; // white tail tip
      barY = 1.2;
    } else if (kind === "bee") {
      bx(g, 0.4, 0.36, 0.5, 0xf2c230, 0, 0.2, 0);
      bx(g, 0.42, 0.38, 0.1, 0x2b2b2b, 0, 0.2, -0.05); bx(g, 0.42, 0.38, 0.1, 0x2b2b2b, 0, 0.2, 0.14); // stripes
      bx(g, 0.3, 0.26, 0.2, 0xf2c230, 0, 0.2, 0.32); // head
      bx(g, 0.07, 0.09, 0.03, 0x1d2733, -0.07, 0.24, 0.43); bx(g, 0.07, 0.09, 0.03, 0x1d2733, 0.07, 0.24, 0.43); // eyes
      bx(g, 0.02, 0.14, 0.02, 0x2b2b2b, -0.06, 0.42, 0.3); bx(g, 0.02, 0.14, 0.02, 0x2b2b2b, 0.06, 0.42, 0.3); // antennae
      bx(g, 0.05, 0.05, 0.05, 0x2b2b2b, -0.06, 0.5, 0.3); bx(g, 0.05, 0.05, 0.05, 0x2b2b2b, 0.06, 0.5, 0.3); // antenna tips
      bx(g, 0.06, 0.12, 0.06, 0x2b2b2b, 0, 0.14, -0.32); // stinger
      bx(g, 0.05, 0.12, 0.05, 0x8a6a1c, -0.12, 0.02, 0.1); bx(g, 0.05, 0.12, 0.05, 0x8a6a1c, 0.12, 0.02, 0.1);
      bx(g, 0.05, 0.12, 0.05, 0x8a6a1c, -0.12, 0.02, -0.12); bx(g, 0.05, 0.12, 0.05, 0x8a6a1c, 0.12, 0.02, -0.12); // little legs ×4
      legL = new THREE.Group(); legR = new THREE.Group(); armL = legL; armR = legR; g.add(legL, legR);
      wingL = new THREE.Group(); wingL.position.set(-0.1, 0.42, 0); g.add(wingL);
      const wl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.03, 0.18), new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 }));
      wl.position.x = -0.14; wingL.add(wl);
      wingR = new THREE.Group(); wingR.position.set(0.1, 0.42, 0); g.add(wingR);
      const wr = wl.clone(); wr.position.x = 0.14; wingR.add(wr);
      barY = 0.85;
    } else if (kind === "fish") {
      bx(g, 0.2, 0.3, 0.62, 0xe8762a, 0, 0.2, 0);
      bx(g, 0.21, 0.12, 0.14, 0xf7f2e8, 0, 0.14, 0.18); // belly stripe
      bx(g, 0.055, 0.07, 0.03, 0x1d2733, -0.11, 0.26, 0.16); bx(g, 0.055, 0.07, 0.03, 0x1d2733, 0.11, 0.26, 0.16); // eyes on the sides
      bx(g, 0.02, 0.02, 0.032, 0xffffff, -0.11, 0.29, 0.17); bx(g, 0.02, 0.02, 0.032, 0xffffff, 0.11, 0.29, 0.17); // glints
      bx(g, 0.03, 0.2, 0.2, 0xd96a1e, -0.12, 0.18, 0.05); bx(g, 0.03, 0.2, 0.2, 0xd96a1e, 0.12, 0.18, 0.05); // gill covers
      bx(g, 0.02, 0.05, 0.1, 0xb4502a, 0, 0.12, 0.32); // mouth
      bx(g, 0.21, 0.31, 0.06, 0xf7f2e8, 0, 0.2, -0.05); bx(g, 0.21, 0.31, 0.06, 0xf7f2e8, 0, 0.2, -0.2); // body stripes
      legL = new THREE.Group(); legR = new THREE.Group(); armL = legL; armR = legR; g.add(legL, legR);
      const finL = bx(g, 0.16, 0.04, 0.12, 0xd96a1e, -0.16, 0.12, 0.08); finL.rotation.z = 0.6; // side fins
      const finR = bx(g, 0.16, 0.04, 0.12, 0xd96a1e, 0.16, 0.12, 0.08); finR.rotation.z = -0.6;
      tail = new THREE.Group(); tail.position.set(0, 0.2, -0.32); g.add(tail);
      bx(tail, 0.04, 0.3, 0.2, 0xd96a1e, 0, 0, -0.08); // tail fin
      bx(g, 0.04, 0.18, 0.12, 0xd96a1e, 0, 0.42, 0.02); // top fin
      barY = 0.6;
    } else if (kind === "squid") {
      bx(g, 0.36, 0.55, 0.36, 0xd96a8a, 0, 0.55, 0);
      bx(g, 0.38, 0.14, 0.38, 0xc2547a, 0, 0.86, 0); // mantle cap
      bx(g, 0.07, 0.07, 0.05, 0x1d2733, -0.12, 0.55, 0.19); bx(g, 0.07, 0.07, 0.05, 0x1d2733, 0.12, 0.55, 0.19); // eyes
      bx(g, 0.025, 0.025, 0.052, 0xffffff, -0.1, 0.58, 0.19); bx(g, 0.025, 0.025, 0.052, 0xffffff, 0.14, 0.58, 0.19); // glints
      bx(g, 0.08, 0.06, 0.03, 0xf2b8c6, -0.1, 0.72, 0.17); bx(g, 0.06, 0.05, 0.03, 0xf2b8c6, 0.12, 0.66, 0.17); bx(g, 0.05, 0.05, 0.03, 0xc2547a, 0, 0.8, -0.17); // mantle spots
      const finL = bx(g, 0.2, 0.1, 0.04, 0xc2547a, -0.26, 0.62, 0); finL.rotation.z = 0.4; // side fins
      const finR = bx(g, 0.2, 0.1, 0.04, 0xc2547a, 0.26, 0.62, 0); finR.rotation.z = -0.4;
      bx(g, 0.07, 0.06, 0.05, 0x8a3a55, 0, 0.32, 0.1); // little beak
      legL = new THREE.Group(); legR = new THREE.Group(); armL = legL; armR = legR; g.add(legL, legR);
      tail = new THREE.Group(); tail.position.set(0, 0.28, 0); g.add(tail);
      for (let i = 0; i < 8; i++) {
        const tx = -0.15 + i * 0.043;
        bx(tail, 0.045, 0.3, 0.045, 0xe08aa5, tx, -0.14, (i % 2) * 0.08 - 0.04); // tentacles ×8
      }
      barY = 1.1;
    } else {
      // Fallback quadruped (pig-shaped).
      bx(g, 0.6, 0.55, 0.9, 0xcccccc, 0, 0.6, 0);
      legL = leg(g, 0.16, 0.34, 0.16, 0x999999, -0.2, -0.3); legR = leg(g, 0.16, 0.34, 0.16, 0x999999, 0.2, -0.3);
      armL = leg(g, 0.16, 0.34, 0.16, 0x999999, -0.2, 0.3); armR = leg(g, 0.16, 0.34, 0.16, 0x999999, 0.2, 0.3);
    }
    const barBg = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.11), new THREE.MeshBasicMaterial({ color: 0x1d2733, side: THREE.DoubleSide }));
    barBg.position.y = barY;
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.07), new THREE.MeshBasicMaterial({ color: 0x58b02c, side: THREE.DoubleSide }));
    bar.position.y = barY; bar.position.z = 0.002;
    g.add(barBg, bar);
    return { group: g, legL, legR, armL, armR, bar, barBg, tail, wingL, wingR, headG, saddleMesh, collarMesh };
  }
  private makeVillagerGroup(profession: string): { group: THREE.Group; legL: THREE.Group; legR: THREE.Group; armL: THREE.Group; armR: THREE.Group; bar: THREE.Mesh; barBg: THREE.Mesh } {
    const trade = VILLAGER_TRADES[profession] ?? VILLAGER_TRADES.farmer!;
    const parts = this.makeBotGroup(trade.color, "bot");
    const g = parts.group;
    const M = (c: number) => new THREE.MeshLambertMaterial({ color: c });
    const bx = (w: number, h: number, d: number, c: number, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(c));
      m.position.set(x, y, z); g.add(m); return m;
    };
    // Villager features: a long nose, a unibrow, a mouth, robe belt and
    // hem trim, sleeve cuffs, and a profession accessory.
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.3, 0.12), M(0xe8b88a));
    nose.position.set(0, 1.74, 0.3);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.07, 0.03), M(0x4a3620));
    brow.position.set(0, 1.92, 0.27);
    g.add(nose, brow);
    bx(0.16, 0.04, 0.03, 0x8a5a3a, 0, 1.58, 0.27); // mouth
    bx(0.64, 0.09, 0.34, 0x4a3620, 0, 0.98, 0); // belt
    bx(0.64, 0.1, 0.34, trade.color, 0, 0.8, 0); // robe hem (body colour band)
    bx(0.22, 0.1, 0.22, 0xe8b88a, -0.42, 0.82, 0); bx(0.22, 0.1, 0.22, 0xe8b88a, 0.42, 0.82, 0); // hands
    if (profession === "farmer") {
      bx(0.66, 0.07, 0.66, 0xe8c96a, 0, 2.06, 0); bx(0.4, 0.14, 0.4, 0xd8b856, 0, 2.14, 0); // straw hat
    } else if (profession === "librarian") {
      bx(0.13, 0.13, 0.03, 0x1d2733, -0.12, 1.86, 0.28); bx(0.13, 0.13, 0.03, 0x1d2733, 0.12, 1.86, 0.28); bx(0.12, 0.03, 0.03, 0x1d2733, 0, 1.88, 0.28); // glasses
    } else if (profession === "blacksmith") {
      bx(0.5, 0.55, 0.03, 0x3a3f45, 0, 1.12, 0.18); // apron
    } else if (profession === "butcher") {
      bx(0.54, 0.1, 0.54, 0xf5f5f5, 0, 2.02, 0); // white headband
    } else if (profession === "fisherman") {
      bx(0.56, 0.1, 0.56, 0x2470c2, 0, 2.05, 0); bx(0.4, 0.05, 0.24, 0x2470c2, 0, 2.01, 0.36); // cap + brim
    } else if (profession === "fletcher") {
      bx(0.05, 0.22, 0.05, 0xe84a4a, 0.2, 2.12, 0); // feather in the hair
    }
    return parts;
  }
  private spawnCreature(kind: Bot["kind"], at: THREE.Vector3, opts: { baby?: boolean; profession?: string; hostile?: boolean; mob?: Bot["mob"] } = {}): Bot {
    const stats: Record<string, { hp: number; speed: number }> = {
      pig: { hp: 10, speed: 1.1 }, cow: { hp: 10, speed: 1.0 }, sheep: { hp: 8, speed: 1.1 },
      chicken: { hp: 4, speed: 1.3 }, horse: { hp: 20, speed: 2.4 }, wolf: { hp: 8, speed: 1.9 },
      cat: { hp: 10, speed: 1.7 }, rabbit: { hp: 3, speed: 2.0 }, fox: { hp: 5, speed: 2.1 },
      bee: { hp: 5, speed: 1.5 }, fish: { hp: 3, speed: 1.6 }, squid: { hp: 10, speed: 1.2 },
      villager: { hp: 20, speed: 1.0 }, bot: { hp: 14, speed: 2.6 },
    };
    const st = stats[kind] ?? stats.pig!;
    let parts: ReturnType<typeof this.makeAnimalGroup>;
    if (kind === "villager") {
      const v = this.makeVillagerGroup(opts.profession ?? "farmer");
      parts = { ...v, tail: undefined, wingL: undefined, wingR: undefined, headG: undefined, saddleMesh: undefined, collarMesh: undefined };
    } else {
      parts = this.makeAnimalGroup(kind);
    }
    if (opts.baby) parts.group.scale.setScalar(0.55);
    // Mod mob palettes recolour animal bodies (robot greys / rainbow).
    if (this.effects.mobPalette && this.effects.mobPalette.length > 0) {
      const palette = this.effects.mobPalette;
      const tint = palette[Math.floor(Math.random() * palette.length)]!;
      parts.group.traverse((o) => {
        if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshLambertMaterial) o.material.color.lerp(new THREE.Color(tint), 0.55);
      });
    }
    parts.group.position.copy(at);
    this.scene.add(parts.group);
    const bot: Bot = {
      group: parts.group, legL: parts.legL, legR: parts.legR, armL: parts.armL, armR: parts.armR, bar: parts.bar, barBg: parts.barBg,
      tail: parts.tail, wingL: parts.wingL, wingR: parts.wingR, headG: parts.headG, saddleMesh: parts.saddleMesh, collarMesh: parts.collarMesh,
      pos: at.clone(), vel: new THREE.Vector3(), hp: st.hp, maxHp: st.hp,
      speed: st.speed, damage: 0, kind, hostile: !!opts.hostile, alive: true,
      wanderT: Math.random() * 3, target: null, attackCd: 0, breakCd: 0, hitFlash: 0, onGround: true,
      uid: this.nextUid++, profession: opts.profession, baby: !!opts.baby,
      growAt: opts.baby ? this.elapsed + 240 : 0, breedReadyAt: 0, hopT: 0,
    };
    this.bots.push(bot);
    return bot;
  }
  private groundPosNear(cx: number, cz: number, spread: number): THREE.Vector3 {
    const x = cx + (Math.random() - 0.5) * spread;
    const z = cz + (Math.random() - 0.5) * spread;
    let y = this.world.sy - 1;
    while (y > 0 && !this.world.isSolid(Math.floor(x), y, Math.floor(z))) y--;
    return new THREE.Vector3(x, y + 1.01, z);
  }
  private spawnAnimals() {
    const landKinds: Bot["kind"][] = ["pig", "pig", "cow", "cow", "sheep", "sheep", "chicken", "chicken", "horse", "wolf", "cat", "rabbit", "fox"];
    const n = this.effects.moreAnimals ? 5 : 3;
    for (let i = 0; i < n; i++) {
      const kind = landKinds[Math.floor(Math.random() * landKinds.length)]!;
      this.spawnCreature(kind, this.groundPosNear(this.spawn[0], this.spawn[2], 30), { baby: Math.random() < 0.18 });
    }
    // Bees hover near the spawn meadow; fish and squid live in the water.
    for (let i = 0; i < 2; i++) {
      const p = this.groundPosNear(this.spawn[0], this.spawn[2], 24);
      p.y += 1.6;
      this.spawnCreature("bee", p);
    }
    for (let i = 0; i < 6; i++) {
      const x = Math.floor(this.spawn[0] + (Math.random() - 0.5) * 44);
      const z = Math.floor(this.spawn[2] + (Math.random() - 0.5) * 44);
      for (let y = this.world.sy - 1; y > 2; y--) {
        if (this.world.get(x, y, z) === "water") {
          this.spawnCreature(Math.random() < 0.7 ? "fish" : "squid", new THREE.Vector3(x + 0.5, y + 0.3, z + 0.5));
          break;
        }
      }
    }
  }
  private spawnVillagers() {
    const v = this.meta.village as [number, number, number] | undefined;
    if (!v || this.mode !== "survival") return;
    const professions = Object.keys(VILLAGER_TRADES);
    const count = this.effects.villagePlus ? 9 : 6;
    for (let i = 0; i < count; i++) {
      const p = new THREE.Vector3(v[0] + (Math.random() - 0.5) * 16, v[1], v[2] + (Math.random() - 0.5) * 16);
      this.spawnCreature("villager", p, { profession: professions[i % professions.length]! });
    }
  }
  private updateBots(dt: number) {
    for (const b of this.bots) {
      if (!b.alive) continue;
      b.attackCd = Math.max(0, b.attackCd - dt);
      b.hitFlash = Math.max(0, b.hitFlash - dt * 4);
      const toPlayer = this.pos.clone().sub(b.pos); toPlayer.y = 0;
      const distP = toPlayer.length();
      let moveDir: THREE.Vector3 | null = null;

      if (b.kind === "bot" && this.teamBattle) {
        // Team-battle AI (Bed Wars / Egg Wars). Roles still anchor the
        // behaviour — rushers attack beds/eggs, defenders guard and build,
        // collectors work the generators — but every bot now gathers
        // resources from its pads and buys gear with them, answers a bed
        // threat as a team, retreats to base to heal when hurt, spreads
        // its attacks across enemy beds, mines through bed defences
        // instead of smashing beds through walls, and unsticks itself
        // instead of grinding against whatever is in its way.
        const teams = this.meta.teams as BedwarsTeam[];
        const myTeam = teams[b.teamIdx ?? 0]!;
        const phase = this.bwPhase === "playing";
        const bedAlive = !!this.bwBedAlive[b.teamIdx ?? 0];
        const genMul = this.effects.richGens ? 2 : 1;
        const myBed = new THREE.Vector3(myTeam.bedPos[0] + 0.5, b.pos.y, myTeam.bedPos[2] + 0.5);
        const mySpawn = new THREE.Vector3(myTeam.spawn[0], b.pos.y, myTeam.spawn[2]);
        const distBed = Math.hypot(myBed.x - b.pos.x, myBed.z - b.pos.z);
        const distSpawn = Math.hypot(mySpawn.x - b.pos.x, mySpawn.z - b.pos.z);
        const nearGen = (g: [number, number, number]) =>
          Math.hypot(g[0] - b.pos.x, g[2] - b.pos.z) < 2.6 && Math.abs(g[1] - b.pos.y) < 3;
        // Gather: standing near my own pads pays out at the player's rates.
        if (phase) {
          if (nearGen(myTeam.ironGen)) b.bwIron = (b.bwIron ?? 0) + dt * 0.5 * genMul;
          if (nearGen(myTeam.goldGen)) b.bwGold = (b.bwGold ?? 0) + dt * (genMul / 6);
          // Spend: two gear tiers bought with gathered iron/gold.
          const gear = b.bwGear ?? 0;
          if (gear === 0 && (b.bwIron ?? 0) >= 12) {
            b.bwIron = (b.bwIron ?? 0) - 12; b.bwGear = 1;
            b.damage += 1; b.maxHp += 4; b.hp = Math.min(b.maxHp, b.hp + 4);
          } else if (gear === 1 && (b.bwIron ?? 0) >= 20 && (b.bwGold ?? 0) >= 4) {
            b.bwIron = (b.bwIron ?? 0) - 20; b.bwGold = (b.bwGold ?? 0) - 4; b.bwGear = 2;
            b.damage += 1; b.speed += 0.3; b.maxHp += 4; b.hp = Math.min(b.maxHp, b.hp + 4);
          }
        }
        // Target priority: an enemy threatening my bed outranks
        // everything (the whole team answers), then a weak enemy, then
        // the nearest one. The player counts as a foe for rival teams.
        let foe: { pos: THREE.Vector3; hp: number; bot: Bot | null; isPlayer: boolean; dist: number } | null = null;
        let foeScore = Infinity;
        for (const o of this.bots) {
          if (o === b || !o.alive || o.kind !== "bot" || o.teamIdx === b.teamIdx) continue;
          const d = Math.hypot(o.pos.x - b.pos.x, o.pos.z - b.pos.z);
          const threatens = Math.hypot(o.pos.x - myBed.x, o.pos.z - myBed.z) < 7.5;
          const score = d - (threatens ? 14 : 0) - (o.hp <= 8 ? 2.5 : 0);
          if (score < foeScore) { foeScore = score; foe = { pos: o.pos, hp: o.hp, bot: o, isPlayer: false, dist: d }; }
        }
        if (b.teamIdx !== 0 && phase && this.bwRespawnIn <= 0 && !this.bwPlayerOut && !this.finishedFlag) {
          const d = Math.hypot(this.pos.x - b.pos.x, this.pos.z - b.pos.z);
          const threatens = Math.hypot(this.pos.x - myBed.x, this.pos.z - myBed.z) < 7.5;
          const score = d - (threatens ? 14 : 0) - (this.health <= 8 ? 2.5 : 0);
          if (score < foeScore) { foeScore = score; foe = { pos: this.pos, hp: this.health, bot: null, isPlayer: true, dist: d }; }
        }
        const foeThreatens = foe ? Math.hypot(foe.pos.x - myBed.x, foe.pos.z - myBed.z) < 7.5 : false;
        // Melee the priority foe when it is in reach.
        if (foe && foe.dist < 2.1 && Math.abs(foe.pos.y - b.pos.y) < 2.4 && b.attackCd <= 0) {
          b.attackCd = 0.9;
          b.armR.rotation.x = -2.2;
          if (foe.isPlayer) this.damagePlayer(b.damage, b.pos);
          else if (foe.bot) {
            const dir = foe.bot.pos.clone().sub(b.pos); dir.y = 0; dir.normalize();
            this.damageBot(foe.bot, b.damage, dir);
          }
        }
        // Heal up while safe back at base.
        if (phase && bedAlive && distSpawn < 3.2 && !(foe && foe.dist < 5)) {
          b.hp = Math.min(b.maxHp, b.hp + 2.5 * dt);
        }
        // The shell around a bed/egg: the four side cells plus the top.
        const shellCells = (t: BedwarsTeam): [number, number, number][] => {
          const bx = t.bedPos[0], by = t.bedPos[1], bz = t.bedPos[2];
          return [[bx + 1, by, bz], [bx - 1, by, bz], [bx, by, bz + 1], [bx, by, bz - 1], [bx, by + 1, bz]];
        };
        let goal: THREE.Vector3 | null = null;
        let bridge = false;
        // Attack routine: pick a target bed (nearest live one, spread
        // across the team so not everyone piles onto the same bed),
        // mine through its defence shell, then smash the bed itself.
        const attackGoal = (): THREE.Vector3 | null => {
          const valid = (t: number) => t !== b.teamIdx && !this.bwEliminated[t];
          let t = b.bwTargetTeam ?? -1;
          if (t < 0 || !valid(t) || !this.bwBedAlive[t]) {
            const distTo = (x: number) => Math.hypot(teams[x]!.bedPos[0] + 0.5 - b.pos.x, teams[x]!.bedPos[2] + 0.5 - b.pos.z);
            const attackers = (x: number) => this.bots.filter((o) => o !== b && o.alive && o.kind === "bot" && o.teamIdx === b.teamIdx && o.bwTargetTeam === x).length;
            const withBeds = [0, 1, 2, 3].filter((x) => valid(x) && this.bwBedAlive[x]).sort((a, c) => distTo(a) - distTo(c));
            const anyTeam = [0, 1, 2, 3].filter(valid).sort((a, c) => distTo(a) - distTo(c));
            const pool = withBeds.length ? withBeds : anyTeam;
            t = pool.find((x) => attackers(x) < 2) ?? pool[0] ?? -1;
            b.bwTargetTeam = t;
            b.bedTimer = 0;
          }
          if (t < 0) return null;
          const tt = teams[t]!;
          const bedV = new THREE.Vector3(tt.bedPos[0] + 0.5, b.pos.y, tt.bedPos[2] + 0.5);
          const distToBed = Math.hypot(bedV.x - b.pos.x, bedV.z - b.pos.z);
          if (this.bwBedAlive[t]) {
            // Defence shell first: mine the nearest placed block hugging
            // the bed/egg instead of smashing the bed through a wall.
            let shell: [number, number, number] | null = null; let shellD = Infinity;
            for (const c of shellCells(tt)) {
              const id = this.world.get(c[0], c[1], c[2]);
              if (!id || id === tt.bedBlock) continue;
              if (collisionBoxes(id, this.orient.get(`${c[0]},${c[1]},${c[2]}`) ?? 0).length === 0) continue;
              const d = Math.hypot(c[0] + 0.5 - b.pos.x, c[2] + 0.5 - b.pos.z);
              if (d < shellD) { shellD = d; shell = c; }
            }
            if (shell && distToBed < 3.4) {
              if (shellD < 1.9) {
                b.bedTimer = (b.bedTimer ?? 0) + dt;
                if (b.bedTimer > 1.0) { b.bedTimer = 0; this.setBlock(shell[0], shell[1], shell[2], "", false); }
                return null;
              }
              return new THREE.Vector3(shell[0] + 0.5, b.pos.y, shell[2] + 0.5);
            }
            if (distToBed < 2.6) {
              b.bedTimer = (b.bedTimer ?? 0) + dt;
              if (b.bedTimer > 1.6) { b.bedTimer = 0; this.bwBedBroken(t, b.name ?? "A bot"); }
              return null;
            }
          }
          return bedV;
        };
        const hurt = b.hp <= b.maxHp * 0.35;
        const chaseRange = b.bwRole === "defender" ? 6 : 3.5;
        if (!phase) {
          // Lobby/countdown: mill around the home spawn.
          b.wanderT -= dt;
          if (!b.target || b.wanderT <= 0) {
            const a = Math.random() * Math.PI * 2, rr = 1 + Math.random() * 2;
            b.target = new THREE.Vector3(mySpawn.x + Math.cos(a) * rr, b.pos.y, mySpawn.z + Math.sin(a) * rr);
            b.wanderT = 2.5 + Math.random() * 3;
          }
          goal = b.target;
        } else if (hurt && bedAlive && !(foe && foe.dist < 3)) {
          // Retreat: fall back to base and heal up (healing above).
          goal = mySpawn;
          bridge = distSpawn > 9;
        } else if (foe && (foeThreatens || foe.dist < chaseRange)) {
          goal = foe.pos.clone(); goal.y = b.pos.y;
        } else if (b.bwRole === "rusher" || !bedAlive) {
          // Rushers attack; a bot whose own bed is gone joins the push.
          goal = attackGoal();
          bridge = true;
        } else if (b.bwRole === "defender") {
          // Build the bed shell one affordable block at a time; between
          // builds, hold a post near the bed, wandering only close by.
          b.bwBuildT = (b.bwBuildT ?? 0) - dt;
          const empty = bedAlive ? shellCells(myTeam).find((c) => !this.world.get(c[0], c[1], c[2])) : undefined;
          if (empty && b.bwBuildT <= 0 && ((b.bwGold ?? 0) >= 1 || (b.bwIron ?? 0) >= 4)) {
            if (distBed < 4.5) {
              if ((b.bwGold ?? 0) >= 1) b.bwGold = (b.bwGold ?? 0) - 1; else b.bwIron = (b.bwIron ?? 0) - 4;
              this.setBlock(empty[0], empty[1], empty[2], myTeam.wool, false);
              b.bwBuildT = 1.1;
            }
            goal = myBed;
          } else {
            b.wanderT -= dt;
            if (!b.target || b.wanderT <= 0) {
              const a = Math.random() * Math.PI * 2, rr = 1 + Math.random() * 2.2;
              b.target = new THREE.Vector3(myBed.x + Math.cos(a) * rr, b.pos.y, myBed.z + Math.sin(a) * rr);
              b.wanderT = 2.5 + Math.random() * 3;
            }
            goal = b.target;
            if (Math.hypot(goal.x - b.pos.x, goal.z - b.pos.z) < 0.6) goal = null;
          }
        } else {
          // Collector: work the pads, and hand surplus resources to the
          // nearest teammate so the whole team gears up faster.
          const rich = (b.bwIron ?? 0) >= 10 || (b.bwGold ?? 0) >= 5;
          let mate: Bot | null = null; let mateD = Infinity;
          if (rich) {
            for (const o of this.bots) {
              if (o === b || !o.alive || o.kind !== "bot" || o.teamIdx !== b.teamIdx) continue;
              const d = Math.hypot(o.pos.x - b.pos.x, o.pos.z - b.pos.z);
              if (d < mateD) { mateD = d; mate = o; }
            }
          }
          if (mate && mateD >= 2.6) {
            goal = mate.pos.clone(); goal.y = b.pos.y;
          } else {
            if (mate && mateD < 2.6) {
              const gi = Math.floor((b.bwIron ?? 0) / 2), gg = Math.floor((b.bwGold ?? 0) / 2);
              b.bwIron = (b.bwIron ?? 0) - gi; b.bwGold = (b.bwGold ?? 0) - gg;
              mate.bwIron = (mate.bwIron ?? 0) + gi; mate.bwGold = (mate.bwGold ?? 0) + gg;
            }
            const pad = (b.bwIron ?? 0) < (b.bwGold ?? 0) * 3 + 4 ? myTeam.ironGen : myTeam.goldGen;
            goal = new THREE.Vector3(pad[0], b.pos.y, pad[2]);
            if (Math.hypot(goal.x - b.pos.x, goal.z - b.pos.z) < 1.1) goal = null; // stand on the pad and collect
          }
        }
        if (goal) {
          const to = goal.clone().sub(b.pos); to.y = 0;
          if (to.length() > 0.5) moveDir = to.normalize();
        }
        // Stuck detection: trying to move but barely progressing means
        // the bot is wedged on something — sidestep and hop to break free.
        if (phase) {
          if (moveDir) {
            b.bwStuckT = (b.bwStuckT ?? 0) + dt;
            if (b.bwStuckT > 1.4) {
              const moved = Math.hypot(b.pos.x - (b.bwLastX ?? b.pos.x), b.pos.z - (b.bwLastZ ?? b.pos.z));
              b.bwLastX = b.pos.x; b.bwLastZ = b.pos.z; b.bwStuckT = 0;
              if (moved < 0.35 && (b.bwDodgeT ?? 0) <= 0) {
                const side = Math.random() < 0.5 ? 1 : -1;
                b.bwDodge = new THREE.Vector3(-moveDir.z * side, 0, moveDir.x * side);
                b.bwDodgeT = 0.7;
                if (b.onGround) b.vel.y = 7.5;
              }
            }
          } else { b.bwStuckT = 0; b.bwLastX = b.pos.x; b.bwLastZ = b.pos.z; }
          if ((b.bwDodgeT ?? 0) > 0) {
            b.bwDodgeT = (b.bwDodgeT ?? 0) - dt;
            if (b.bwDodge) moveDir = b.bwDodge;
          }
        }
        // Crossing the arena floor: bridge the void only when the goal
        // really is across it (attacking, or heading home from far
        // away); otherwise stop at edges, and never wade into water.
        if (moveDir) {
          const ax = Math.floor(b.pos.x + moveDir.x * 0.95);
          const az = Math.floor(b.pos.z + moveDir.z * 0.95);
          const footY = Math.floor(b.pos.y);
          const floorAhead = this.world.get(ax, footY - 1, az);
          const stepAhead = this.world.get(ax, footY, az);
          if (stepAhead === "water" || floorAhead === "water") {
            moveDir = null;
          } else if (!floorAhead && !stepAhead) {
            if (bridge) this.setBlock(ax, footY - 1, az, myTeam.wool, false);
            else moveDir = null;
          } else if (b.onGround && this.world.isSolid(ax, footY, az) && !this.world.isSolid(ax, footY + 1, az)) {
            b.vel.y = 7.5;
          }
        }
      } else if (b.kind === "bot" && this.mode === "spleef") {
        // Wander the arena, avoid holes, smash snow near the player.
        b.wanderT -= dt;
        if (!b.target || b.wanderT <= 0) {
          const cx = this.meta.cx as number, cz = this.meta.cz as number, R = (this.meta.radius as number) - 2;
          const a = Math.random() * Math.PI * 2, rr = Math.random() * R;
          b.target = new THREE.Vector3(cx + 0.5 + Math.cos(a) * rr, b.pos.y, cz + 0.5 + Math.sin(a) * rr);
          b.wanderT = 2 + Math.random() * 2.5;
        }
        const to = b.target.clone().sub(b.pos); to.y = 0;
        if (to.length() > 0.4) moveDir = to.normalize();
        // Hole avoidance: no floor ahead → stop.
        if (moveDir) {
          const aheadX = Math.floor(b.pos.x + moveDir.x * 0.9);
          const aheadZ = Math.floor(b.pos.z + moveDir.z * 0.9);
          if (!this.world.get(aheadX, this.meta.floorY as number, aheadZ)) moveDir = null;
        }
        b.breakCd -= dt;
        if (b.breakCd <= 0) {
          b.breakCd = 0.45 + Math.random() * 0.6;
          let tx: number, tz: number;
          if (distP < 4.5) { tx = Math.floor(this.pos.x); tz = Math.floor(this.pos.z); }
          else { tx = Math.floor(b.pos.x + (Math.random() - 0.5) * 4); tz = Math.floor(b.pos.z + (Math.random() - 0.5) * 4); }
          const fy = this.meta.floorY as number;
          if (this.world.get(tx, fy, tz) === "snow") this.breakBlockAt(tx, fy, tz, "snow");
          else if (this.world.get(tx, fy - 1, tz) === "snow") this.breakBlockAt(tx, fy - 1, tz, "snow");
        }
      } else if (b.kind === "bot" && this.mode === "bridgeduels") {
        // Bridge Duels rival: run for the player's gold goal pad, fight the
        // player when close, and bridge any gap in the way.
        const yg = this.meta.yourGoal as [number, number, number];
        const goalPos = new THREE.Vector3(yg[0], b.pos.y, yg[2]);
        if (distP < 2.4) {
          if (distP > 1.4) moveDir = toPlayer.normalize();
          else if (b.attackCd <= 0 && Math.abs(this.pos.y - b.pos.y) < 2.2) {
            b.attackCd = 0.9;
            b.armR.rotation.x = -2.2;
            this.damagePlayer(b.damage, b.pos);
          }
        } else {
          const to = goalPos.clone().sub(b.pos); to.y = 0;
          if (to.length() > 0.4) moveDir = to.normalize();
        }
        if (moveDir) {
          const ax = Math.floor(b.pos.x + moveDir.x * 0.95);
          const az = Math.floor(b.pos.z + moveDir.z * 0.95);
          const footY = Math.floor(b.pos.y);
          if (!this.world.get(ax, footY - 1, az) && !this.world.get(ax, footY, az)) {
            this.setBlock(ax, footY - 1, az, "wool_white", false);
          } else if (b.onGround && this.world.isSolid(ax, footY, az) && !this.world.isSolid(ax, footY + 1, az)) {
            b.vel.y = 7.5;
          }
        }
      } else if (b.kind === "bot" && b.hostile) {
        if (b.mob === "creeper") {
          // Creepers run in close and blow up (they drop gunpowder only
          // if you kill them first). Friendly-creeper mod: flowers instead.
          if (this.effects.friendlyCreepers && distP <= 1.8 && !this.deadFlag && !this.finishedFlag) {
            b.alive = false;
            this.scene.remove(b.group);
            this.burst(b.pos.clone().setY(b.pos.y + 1), 0xf27ba7, 14);
            this.spawnDrop(Math.random() < 0.5 ? "flower_red" : "flower_yellow", 1, b.pos.clone().setY(b.pos.y + 0.6));
            this.setMessage("The friendly creeper bursts into flowers!");
            this.sfx.pop();
          }
          else if (distP > 1.6) moveDir = toPlayer.normalize();
          else if (!this.deadFlag && !this.finishedFlag) {
            b.alive = false;
            this.scene.remove(b.group);
            this.explode(Math.floor(b.pos.x), Math.floor(b.pos.y + 0.5), Math.floor(b.pos.z), 2.4, 9);
          }
        } else if (b.mob === "skeleton") {
          // Skeletons keep their distance and shoot arrows.
          if (distP > 15) moveDir = toPlayer.normalize();
          else if (distP < 6) moveDir = toPlayer.normalize().multiplyScalar(-1);
          else if (b.attackCd <= 0 && Math.abs(this.pos.y - b.pos.y) < 3) {
            b.attackCd = 2.1;
            b.armR.rotation.x = -2.2;
            const start = b.pos.clone(); start.y += 1.5;
            const target = this.pos.clone(); target.y += 1.1;
            const dir = target.sub(start).normalize();
            this.spawnArrow(start, dir.multiplyScalar(19), { hostile: true });
            this.sfx.shoot();
          }
        } else if (b.mob === "witch" || b.mob === "pillager" || b.mob === "stray") {
          // Ranged mobs: keep distance and shoot. Witches splash poison.
          if (distP > 14) moveDir = toPlayer.normalize();
          else if (distP < 5) moveDir = toPlayer.normalize().multiplyScalar(-1);
          else if (b.attackCd <= 0 && Math.abs(this.pos.y - b.pos.y) < 4) {
            b.attackCd = b.mob === "pillager" ? 1.6 : 2.4;
            b.armR.rotation.x = -2.2;
            if (b.mob === "witch") {
              this.poisonT = Math.max(this.poisonT, 6);
              this.setMessage("The witch splashes you with poison!");
              this.sfx.splash();
              this.burst(this.pos.clone().setY(this.pos.y + 1), 0x7ac74f, 10);
            } else {
              const start = b.pos.clone(); start.y += 1.5;
              const target = this.pos.clone(); target.y += 1.1;
              const dir = target.sub(start).normalize();
              this.spawnArrow(start, dir.multiplyScalar(b.mob === "pillager" ? 24 : 19), { hostile: true });
              this.sfx.shoot();
            }
          }
        } else if (b.mob === "enderman") {
          // Endermen are neutral until provoked; then they teleport and hit hard.
          if (b.provoked) {
            if (Math.random() < dt * 0.7) {
              const a = Math.random() * Math.PI * 2;
              b.pos.set(this.pos.x + Math.cos(a) * 3, this.pos.y + 0.1, this.pos.z + Math.sin(a) * 3);
              b.vel.set(0, 0, 0);
              this.burst(b.pos.clone().setY(b.pos.y + 1), 0xa55eea, 10);
            }
            if (distP > 1.6) moveDir = toPlayer.normalize();
            else if (b.attackCd <= 0) { b.attackCd = 1; this.damagePlayer(b.damage, b.pos); }
          }
        } else if (b.mob === "slime") {
          // Slimes hop toward the player and bump them.
          if (b.onGround && distP < 14) {
            b.hopT = (b.hopT ?? 0) - dt;
            if (b.hopT <= 0) { b.vel.y = 7; b.hopT = 0.8; }
          }
          if (distP > 1.2) moveDir = toPlayer.normalize();
          else if (b.attackCd <= 0 && Math.abs(this.pos.y - b.pos.y) < 2) { b.attackCd = 1; this.damagePlayer(b.damage, b.pos); }
        } else if (b.mob === "drowned") {
          // Drowned chase on land and swim up through water.
          if (distP > 1.5) moveDir = toPlayer.normalize();
          else if (b.attackCd <= 0 && Math.abs(this.pos.y - b.pos.y) < 2.2) { b.attackCd = 0.9; this.damagePlayer(b.damage, b.pos); }
          const cell = this.world.get(Math.floor(b.pos.x), Math.floor(b.pos.y + 0.3), Math.floor(b.pos.z));
          if (cell === "water") b.vel.y = Math.max(b.vel.y, Math.min(2.5, (this.pos.y - b.pos.y) * 1.5));
        } else {
          // Zombies, husks, spiders and arena bots: chase and hit the player.
          if (distP > 1.5) moveDir = toPlayer.normalize();
          else if (b.attackCd <= 0 && Math.abs(this.pos.y - b.pos.y) < 2.2) {
            b.attackCd = 0.9;
            b.armR.rotation.x = -2.2;
            this.damagePlayer(b.damage, b.pos);
          }
        }
      } else if (b.kind === "bee") {
        // Bees hover and drift between flowers.
        b.wanderT -= dt;
        if (!b.target || b.wanderT <= 0) {
          b.target = new THREE.Vector3(b.pos.x + (Math.random() - 0.5) * 12, b.pos.y, b.pos.z + (Math.random() - 0.5) * 12);
          b.wanderT = 3 + Math.random() * 3;
        }
        const to = b.target.clone().sub(b.pos); to.y = 0;
        if (to.length() > 0.8) moveDir = to.normalize();
        // Hover: hold about 1.6 blocks above the ground below.
        let gy = Math.floor(b.pos.y) - 1;
        while (gy > 0 && !this.world.isSolid(Math.floor(b.pos.x), gy, Math.floor(b.pos.z))) gy--;
        const hoverY = gy + 2.6 + Math.sin(this.elapsed * 2 + (b.uid ?? 0)) * 0.25;
        b.vel.y = Math.max(-3, Math.min(3, (hoverY - b.pos.y) * 3));
      } else if (b.kind === "fish" || b.kind === "squid") {
        // Aquatic: swim lazy loops, never leave the water.
        const inWater = this.world.get(Math.floor(b.pos.x), Math.floor(b.pos.y + 0.2), Math.floor(b.pos.z)) === "water";
        b.wanderT -= dt;
        if (!b.target || b.wanderT <= 0 || !inWater) {
          b.target = new THREE.Vector3(b.pos.x + (Math.random() - 0.5) * 8, b.pos.y, b.pos.z + (Math.random() - 0.5) * 8);
          b.wanderT = 2 + Math.random() * 3;
        }
        const to = b.target.clone().sub(b.pos); to.y = 0;
        if (to.length() > 0.7) moveDir = to.normalize();
        b.vel.y = inWater ? Math.sin(this.elapsed * 2.4 + (b.uid ?? 0) * 1.7) * 0.55 : b.vel.y - 22 * dt;
      } else {
        // Land animals: tamed pets follow, leashed animals trail the player,
        // animals in love seek a mate, babies grow up, the rest wander.
        if (b.baby && b.growAt && this.elapsed > b.growAt) {
          b.baby = false;
          b.group.scale.setScalar(1);
        }
        const inLove = (b.loveUntil ?? 0) > this.elapsed;
        if (this.riding?.type === "horse" && this.riding.bot === b) {
          moveDir = null; // driven by the rider in updatePlayer
        } else if (b.leashed || (b.tamed && (b.kind === "wolf" || b.kind === "cat"))) {
          if (distP > 18 && this.effects.petPack) { b.pos.copy(this.pos); b.vel.set(0, 0, 0); }
          else if (distP > 3.2) moveDir = toPlayer.normalize();
          else if (distP > 12) moveDir = toPlayer.normalize();
          // Tamed wolves also defend their owner.
          if (b.tamed && b.kind === "wolf") {
            for (const o of this.bots) {
              if (o === b || !o.alive || !o.hostile) continue;
              const d = Math.hypot(o.pos.x - this.pos.x, o.pos.z - this.pos.z);
              if (d < 9) {
                const toFoe = o.pos.clone().sub(b.pos); toFoe.y = 0;
                if (toFoe.length() > 1.4) moveDir = toFoe.normalize();
                else if (b.attackCd <= 0) { b.attackCd = 0.8; this.damageBot(o, 4); }
                break;
              }
            }
          }
        } else if (inLove) {
          let mate: Bot | null = null;
          for (const o of this.bots) {
            if (o === b || !o.alive || o.kind !== b.kind || o.baby) continue;
            if ((o.loveUntil ?? 0) > this.elapsed) { mate = o; break; }
          }
          if (mate) {
            const to = mate.pos.clone().sub(b.pos); to.y = 0;
            if (to.length() > 1.5) moveDir = to.normalize();
            else if (this.elapsed > (b.breedReadyAt ?? 0) && this.elapsed > (mate.breedReadyAt ?? 0)) {
              b.breedReadyAt = this.elapsed + 300; mate.breedReadyAt = this.elapsed + 300;
              b.loveUntil = 0; mate.loveUntil = 0;
              const babyPos = b.pos.clone().add(mate.pos).multiplyScalar(0.5); babyPos.y += 0.4;
              this.spawnCreature(b.kind, babyPos, { baby: true });
              this.burst(babyPos, 0xf27ba7, 8);
              this.gainXp(3);
              this.setMessage("A baby " + b.kind + " is born!");
            }
          }
        }
        if (!moveDir && !(this.riding?.type === "horse" && this.riding.bot === b)) {
          b.wanderT -= dt;
          if (b.hitFlash > 0.4 && distP < 6 && !b.tamed) moveDir = toPlayer.normalize().multiplyScalar(-1);
          else {
            if (!b.target || b.wanderT <= 0) {
              b.target = new THREE.Vector3(b.pos.x + (Math.random() - 0.5) * 10, b.pos.y, b.pos.z + (Math.random() - 0.5) * 10);
              b.wanderT = 3 + Math.random() * 4;
            }
            const to = b.target.clone().sub(b.pos); to.y = 0;
            if (to.length() > 0.6) moveDir = to.normalize();
          }
        }
        // Rabbits travel by hopping.
        if (b.kind === "rabbit" && moveDir && b.onGround) {
          b.hopT = (b.hopT ?? 0) - dt;
          if (b.hopT <= 0) { b.vel.y = 6.2; b.hopT = 0.45 + Math.random() * 0.3; }
        }
      }

      const speed = b.speed * (b.hitFlash > 0.3 && !b.hostile ? 2 : 1);
      if (moveDir) {
        b.vel.x = moveDir.x * speed;
        b.vel.z = moveDir.z * speed;
        b.group.rotation.y = Math.atan2(moveDir.x, moveDir.z);
      } else { b.vel.x = 0; b.vel.z = 0; }
      if (b.kind === "bee") { /* hover velocity already set */ }
      else if (b.kind === "fish" || b.kind === "squid") { if (b.vel.y < -6) b.vel.y = -6; }
      else {
        b.vel.y -= 22 * dt;
        if (b.vel.y < -40) b.vel.y = -40;
      }
      const res = this.moveBody(b.pos, b.vel, dt, 1.8, b.onGround);
      b.onGround = res.grounded;
      if (res.grounded && b.kind === "bot" && b.hostile && distP > 3 && Math.random() < 0.01) b.vel.y = 7; // hop toward player over blocks
      b.group.position.copy(b.pos);
      const walking = Math.abs(b.vel.x) + Math.abs(b.vel.z) > 0.2;
      const swing = walking ? Math.sin(this.elapsed * 9) * 0.6 : 0;
      b.legL.rotation.x = swing; b.legR.rotation.x = -swing;
      if (b.armsForward) {
        // Zombie-family: arms stay raised ahead, bobbing slightly.
        const ph = (b.uid ?? 1) * 1.37;
        b.armL.rotation.x = -1.35 + Math.sin(this.elapsed * 2.2 + ph) * 0.06;
        b.armR.rotation.x = -1.35 + Math.cos(this.elapsed * 2.2 + ph) * 0.06;
      } else {
        b.armL.rotation.x = -swing * 0.7;
        if (b.attackCd < 0.6) b.armR.rotation.x = swing * 0.7;
      }
      // Species animation: tails wag/sway, wings flap, heads bob, fins wiggle.
      const uidPhase = (b.uid ?? 1) * 1.37;
      if (b.tail) {
        if (b.kind === "wolf" || b.kind === "cat") b.tail.rotation.y = Math.sin(this.elapsed * (b.tamed ? 9 : 4) + uidPhase) * 0.35;
        else if (b.kind === "fish") b.tail.rotation.y = Math.sin(this.elapsed * 9 + uidPhase) * 0.55;
        else if (b.kind === "squid") b.tail.rotation.x = Math.sin(this.elapsed * 3 + uidPhase) * 0.18;
        else b.tail.rotation.x = Math.sin(this.elapsed * 2.4 + uidPhase) * 0.16;
      }
      if (b.wingL && b.wingR) {
        if (b.kind === "bee") {
          b.wingL.rotation.z = Math.sin(this.elapsed * 42 + uidPhase) * 0.7;
          b.wingR.rotation.z = -Math.sin(this.elapsed * 42 + uidPhase) * 0.7;
        } else {
          const flap = !b.onGround ? Math.sin(this.elapsed * 16) * 0.8 : walking ? Math.sin(this.elapsed * 9) * 0.3 : 0.08;
          b.wingL.rotation.z = flap; b.wingR.rotation.z = -flap;
        }
      }
      if (b.headG && b.kind !== "bot") {
        b.headG.rotation.x = walking ? Math.sin(this.elapsed * 4.5 + uidPhase) * 0.07 : Math.sin(this.elapsed * 1.6 + uidPhase) * 0.05;
      }
      // Health bar faces the camera and scales with hp.
      b.bar.lookAt(this.camera.position); b.barBg.lookAt(this.camera.position);
      const frac = Math.max(0, b.hp / b.maxHp);
      b.bar.scale.x = Math.max(0.001, frac);
      (b.bar.material as THREE.MeshBasicMaterial).color.setHex(frac > 0.5 ? 0x58b02c : frac > 0.25 ? 0xf2c230 : 0xd84a4a);
      const showBar = b.kind === "bot" || b.hp < b.maxHp;
      b.bar.visible = showBar; b.barBg.visible = showBar;
      // Fell out of the world
      if (b.pos.y < -6) {
        if (this.teamBattle && b.kind === "bot") {
          this.bwBotDeath(b);
        } else if (this.mode === "bridgeduels" && b.kind === "bot") {
          const es = this.meta.enemySpawn as [number, number, number];
          b.pos.set(es[0], es[1], es[2]);
          b.vel.set(0, 0, 0);
          b.hp = b.maxHp;
          this.setMessage("The rival fell into the void!");
        } else if (this.mode === "spleef" && b.kind === "bot") {
          b.alive = false;
          this.scene.remove(b.group);
          this.setMessage("A bot fell! Keep going!");
          this.sfx.checkpoint();
          this.checkSpleefEnd();
        } else if (b.kind !== "bot") {
          b.alive = false; this.scene.remove(b.group);
        } else {
          b.alive = false; this.scene.remove(b.group);
        }
      }
    }
    // Respawn animals in survival to keep the fields lively.
    if (this.mode === "survival" && !this.islandsWorld) {
      this.animalT -= dt;
      const aliveAnimals = this.bots.filter((b) => b.alive && b.kind !== "bot" && b.kind !== "villager" && b.kind !== "fish" && b.kind !== "squid" && b.kind !== "bee").length;
      if (this.animalT <= 0) {
        this.animalT = 6;
        if (aliveAnimals < (this.effects.moreAnimals ? 8 : 5)) {
          const kinds: Bot["kind"][] = ["pig", "cow", "sheep", "chicken", "rabbit", "cat"];
          this.spawnCreature(kinds[Math.floor(Math.random() * kinds.length)]!, this.groundPosNear(this.spawn[0], this.spawn[2], 30), { baby: Math.random() < 0.15 });
        }
      }
    }
  }
  private checkSpleefEnd() {
    if (this.spleefOver) return;
    const aliveBots = this.bots.filter((b) => b.alive && b.kind === "bot").length;
    if (aliveBots === 0 && !this.deadFlag) {
      this.spleefOver = true;
      this.events.onRecord("spleef_wins", 1);
      this.finish("You win Spleef!", "All three bots fell through the snow. Champion!");
    }
  }

  // ---------- Bed Wars ----------
  private static BW_BOT_NAMES = [
    "PixelPanda", "BlockyBee", "CraftyFox", "TurboTurtle", "SkyNinja",
    "GemHunter", "BrickWizard", "CloudHopper", "MinerMax", "WoollySam",
    "JumpQueen", "StoneSmith", "ArrowAce", "BridgeBob", "TorchTina",
  ];
  /** Team index for each joining bot, in join order (player is Red's 1st). */
  private static BW_TEAM_SEQ = [0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3, 1, 2, 3];

  /** A spawn point that is safe to stand in: solid ground under the feet
   * (a real collision-box top within stepping distance below), two blocks
   * of headroom, and no collision box overlapping the body. Checks the
   * team's spawn point first, then expanding rings around it, then lifts
   * of one and two blocks — landing ON TOP of a defence built over the
   * spawn point is fine, spawning inside it is not. Used for the match
   * start and every respawn, for the player and for bots alike, so
   * nobody is ever placed inside a block. */
  private bwSafeSpawn(teamIdx: number, jitter = 0): THREE.Vector3 {
    const teams = this.meta.teams as BedwarsTeam[];
    const s = teams[teamIdx]!.spawn;
    const fits = (x: number, y: number, z: number): boolean => {
      if (this.collidesH(new THREE.Vector3(x, y, z), 1.8)) return false;
      const x0 = Math.floor(x - 0.3), x1 = Math.floor(x + 0.3);
      const z0 = Math.floor(z - 0.3), z1 = Math.floor(z + 0.3);
      for (let bx = x0; bx <= x1; bx++) for (let bz = z0; bz <= z1; bz++) {
        for (let by = Math.floor(y + 0.02); by >= Math.floor(y - 0.7); by--) {
          const id = this.world.get(bx, by, bz);
          if (!id || id === "water") continue;
          for (const b of collisionBoxes(id, this.orient.get(`${bx},${by},${bz}`) ?? 0)) {
            if (bx + b.max[0] <= x - 0.3 || bx + b.min[0] >= x + 0.3) continue;
            if (bz + b.max[2] <= z - 0.3 || bz + b.min[2] >= z + 0.3) continue;
            const top = by + b.max[1];
            if (top <= y + 0.02 && top >= y - 0.62) return true;
          }
        }
      }
      return false;
    };
    const jx = jitter ? (Math.random() - 0.5) * 2 * jitter : 0;
    const jz = jitter ? (Math.random() - 0.5) * 2 * jitter : 0;
    for (const dy of [0, 1, 2]) {
      for (let r = 0; r <= 4; r++) {
        for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const x = s[0] + jx + dx, z = s[2] + jz + dz;
          if (fits(x, s[1] + dy, z)) return new THREE.Vector3(x, s[1] + dy, z);
        }
      }
    }
    // Last resort: the raw spawn point, lifted until the body fits.
    const p = new THREE.Vector3(s[0], s[1], s[2]);
    let guard = 0;
    while (this.collidesH(p, 1.8) && guard++ < 12) p.y += 0.5;
    return p;
  }

  private bwUpdate(dt: number) {
    const teams = this.meta.teams as BedwarsTeam[];
    if (this.bwPhase === "queue") {
      // Public matchmaking: named players join one by one until 16/16.
      this.bwJoinT -= dt;
      if (this.bwJoinT <= 0 && this.bwNames.length < 16) {
        const name = Engine.BW_BOT_NAMES[this.bwNames.length - 1]!;
        this.bwNames.push(name);
        this.setMessage(`${name} joined the match (${this.bwNames.length}/16)`);
        this.sfx.pop();
        this.bwJoinT = 0.55 + Math.random() * 0.6;
        if (this.bwNames.length >= 16) {
          this.bwPhase = "countdown";
          this.bwCountdown = 3;
          this.setMessage("16 players in — match starting!");
        }
        this.pushHud();
      }
      return;
    }
    if (this.bwPhase === "countdown") {
      this.bwCountdown -= dt;
      if (this.bwCountdown <= 0) this.bwStartMatch(teams);
      return;
    }
    // Playing: player respawn timer.
    if (this.bwRespawnIn > 0) {
      this.bwRespawnIn -= dt;
      if (this.bwRespawnIn <= 0) {
        this.bwRespawnIn = 0;
        this.health = 20; this.hunger = 20;
        this.pos.copy(this.bwSafeSpawn(0));
        this.vel.set(0, 0, 0);
        this.setMessage(`Back in the fight — defend your ${this.teamNoun}!`);
        this.pushHud();
      }
    }
    // Bot respawns (only while their bed lives).
    for (const b of this.bots) {
      if (b.kind !== "bot" || b.alive || !b.respawnAt) continue;
      if (this.elapsed >= b.respawnAt) {
        b.respawnAt = 0;
        if (this.bwBedAlive[b.teamIdx ?? 0]) {
          b.pos.copy(this.bwSafeSpawn(b.teamIdx ?? 0, 1.2));
          b.vel.set(0, 0, 0);
          b.hp = b.maxHp;
          b.alive = true;
          this.scene.add(b.group);
        }
      }
    }
    // Generators: standing near a pad collects its resource.
    const near = (p: [number, number, number], r: number) =>
      Math.hypot(this.pos.x - p[0], this.pos.z - p[2]) < r && Math.abs(this.pos.y - p[1]) < 3;
    const mine = teams[0]!;
    const genMul = this.effects.richGens ? 2 : 1;
    this.bwGenT.iron -= dt;
    if (this.bwGenT.iron <= 0) {
      this.bwGenT.iron = 2;
      if (near(mine.ironGen, 2.6)) { this.addItem("iron_ingot", genMul); this.sfx.ensure(); }
    }
    this.bwGenT.gold -= dt;
    if (this.bwGenT.gold <= 0) {
      this.bwGenT.gold = 6;
      if (near(mine.goldGen, 2.6)) this.addItem("gold_ingot", genMul);
    }
    this.bwGenT.diamond -= dt;
    if (this.bwGenT.diamond <= 0) {
      this.bwGenT.diamond = 12;
      const gens = this.meta.diamondGens as [number, number, number][];
      if (gens.some((g) => near(g, 2.6))) { this.addItem("diamond", 1); this.setMessage("+1 Diamond from the generator!"); }
    }
    this.bwGenT.emerald -= dt;
    if (this.bwGenT.emerald <= 0) {
      this.bwGenT.emerald = 20;
      if (near(this.meta.emeraldGen as [number, number, number], 3)) { this.addItem("emerald", 1); this.setMessage("+1 Emerald from mid!"); }
    }
  }

  /** Egg Wars starts instantly: 7 bots fill the other 7 player slots (4 teams of 2). */
  private ewStartMatch() {
    // You drop onto the Red island, on a validated safe spot.
    this.pos.copy(this.bwSafeSpawn(0));
    this.vel.set(0, 0, 0);
    const seq = [0, 1, 2, 3, 1, 2, 3]; // your Red teammate first, then two per rival team
    this.bwNames = ["You"];
    seq.forEach((teamIdx, i) => {
      const name = Engine.BW_BOT_NAMES[i]!;
      this.bwNames.push(name);
      const at = this.bwSafeSpawn(teamIdx, 1.2);
      const bot = this.spawnBot(at, teamIdx, true, 20, 2.7, 2);
      bot.name = name;
      bot.teamIdx = teamIdx;
      const sameTeamCount = seq.slice(0, i).filter((t) => t === teamIdx).length;
      bot.bwRole = sameTeamCount === 0 ? "rusher" : "defender";
    });
    this.setMessage("Egg Wars started! Protect the Red egg!");
  }

  private bwStartMatch(_teams: BedwarsTeam[]) {
    this.bwPhase = "playing";
    // You drop onto the Red island, on a validated safe spot.
    this.pos.copy(this.bwSafeSpawn(0));
    this.vel.set(0, 0, 0);
    this.yaw = Math.atan2(-(60 - this.pos.x), -(60 - this.pos.z)); // face mid
    // Spawn the other 15 players on their teams.
    const rolesByTeam = new Map<number, number>();
    Engine.BW_BOT_NAMES.forEach((name, i) => {
      const teamIdx = Engine.BW_TEAM_SEQ[i]!;
      const n = rolesByTeam.get(teamIdx) ?? 0;
      rolesByTeam.set(teamIdx, n + 1);
      const role: Bot["bwRole"] = teamIdx === 0
        ? (n === 0 ? "rusher" : n === 1 ? "defender" : "collector")
        : (n < 2 ? "rusher" : n === 2 ? "defender" : "collector");
      const at = this.bwSafeSpawn(teamIdx, 1.2);
      const bot = this.spawnBot(at, teamIdx, true, 20, 2.7, 2);
      bot.name = name;
      bot.teamIdx = teamIdx;
      bot.bwRole = role;
    });
    this.setMessage("Match started! Protect the Red bed!");
    this.sfx.checkpoint();
    this.pushHud();
  }

  /** A team's bed was broken (by the player mining it, or a rusher bot). */
  private bwBedBroken(teamIdx: number, byName: string) {
    if (!this.bwBedAlive[teamIdx] || this.bwPhase !== "playing") return;
    const teams = this.meta.teams as BedwarsTeam[];
    const t = teams[teamIdx]!;
    this.bwBedAlive[teamIdx] = false;
    const bp = t.bedPos;
    if (this.world.get(bp[0], bp[1], bp[2]) === t.bedBlock) this.setBlock(bp[0], bp[1], bp[2], "", false);
    this.burst(new THREE.Vector3(bp[0] + 0.5, bp[1] + 0.5, bp[2] + 0.5), parseInt(t.color.slice(1), 16), 18);
    const noun = this.teamNoun;
    if (teamIdx === 0) {
      this.setMessage(`YOUR ${noun.toUpperCase()} WAS DESTROYED! One life left — play safe!`);
      this.sfx.lose();
    } else if (byName === "You") {
      this.setMessage(`You destroyed the ${t.name} ${noun}!`);
      this.sfx.win();
    } else {
      this.setMessage(`${t.name} ${noun} destroyed by ${byName}!`);
      this.sfx.checkpoint();
    }
    this.bwCheckEliminations();
    this.pushHud();
  }

  private bwBotDeath(b: Bot) {
    if (!b.alive) return;
    b.alive = false;
    b.respawnAt = 0;
    this.scene.remove(b.group);
    this.burst(b.pos.clone().setY(b.pos.y + 0.9), 0xd84a4a, 12);
    const teamIdx = b.teamIdx ?? 0;
    if (this.bwPhase === "playing" && this.bwBedAlive[teamIdx]) {
      b.respawnAt = this.elapsed + 4; // back at base in 4s
    } else if (this.bwPhase === "playing") {
      this.bwCheckEliminations();
    }
    this.pushHud();
  }

  private bwPlayerDeath() {
    if (this.finishedFlag || this.bwRespawnIn > 0) return;
    if (this.bwPhase !== "playing") { this.health = 20; return; } // queue platform bumps are free
    this.health = 0;
    this.mineHeld = false;
    this.resetMine();
    if (this.bwBedAlive[0]) {
      // Bed lives: short spectator pause at base, then back in.
      this.bwRespawnIn = 3;
      // Hover above a validated safe spot (never inside a defence tower).
      const safe = this.bwSafeSpawn(0);
      const hover = safe.clone(); hover.y += 4;
      this.pos.copy(this.collidesH(hover, 1.8) ? safe : hover);
      this.vel.set(0, 0, 0);
      this.setMessage("You were knocked out! Respawning in 3…");
      this.sfx.lose();
    } else {
      this.bwPlayerOut = true;
      this.bwCheckEliminations();
      if (!this.finishedFlag) {
        this.finish("Eliminated!", "Your bed was destroyed and you were knocked out. The other teams fight on without you — rematch?");
      }
    }
    this.pushHud();
  }

  /** Mark teams with no bed and nobody left standing as eliminated; check for a winner. */
  private bwCheckEliminations() {
    if (this.bwOver || this.bwPhase !== "playing") return;
    const teams = this.meta.teams as BedwarsTeam[];
    for (let t = 0; t < 4; t++) {
      if (this.bwEliminated[t] || this.bwBedAlive[t]) continue;
      const botsStanding = this.bots.some((b) => b.kind === "bot" && b.teamIdx === t && (b.alive || (b.respawnAt ?? 0) > 0));
      const playerStanding = t === 0 && !this.bwPlayerOut;
      if (!botsStanding && !playerStanding) {
        this.bwEliminated[t] = true;
        this.setMessage(`${teams[t]!.name} team eliminated!`);
        this.sfx.checkpoint();
      }
    }
    const remaining = [0, 1, 2, 3].filter((t) => !this.bwEliminated[t]);
    if (remaining.length === 1 && remaining[0] === 0) {
      this.bwOver = true;
      this.events.onRecord(this.mode === "eggwars" ? "eggwars_wins" : "bedwars_wins", 1);
      this.awardCoins(40);
      this.finish("Victory!", this.mode === "eggwars"
        ? "Your team is the last one standing — every other egg smashed and every rival eliminated. Egg Wars champions!"
        : "Your team is the last one standing — every other bed broken and every rival eliminated. Bed Wars champions!");
    } else if (remaining.length > 0 && !remaining.includes(0) && !this.finishedFlag) {
      this.bwOver = true;
      this.finish("Defeated", `The Red team is out. Protect the ${this.teamNoun} earlier and rush a neighbour while their rusher is away!`);
    }
  }

  // ---------- damage / death ----------
  private armourPoints(): number {
    let pts = this.kitArmour;
    for (const id of Object.values(this.armorSlots)) {
      if (!id) continue;
      const it = ITEM_MAP.get(id);
      if (it?.kind === "armour") pts += it.armour ?? 0;
    }
    return Math.min(24, pts);
  }
  private damagePlayer(amount: number, from?: THREE.Vector3) {
    if (this.creative || this.deadFlag || this.finishedFlag) return;
    let reduced = Math.max(1, Math.round(amount * (1 - this.armourPoints() * 0.03)));
    if (this.effects.playerDamageMul) reduced = Math.max(1, Math.round(reduced * this.effects.playerDamageMul));
    if (this.effects.blastShield) reduced = Math.max(1, Math.round(reduced * 0.75));
    // A held shield blocks most of a hit (and takes the wear itself).
    if (this.heldId() === "shield") {
      reduced = Math.max(1, Math.ceil(reduced * 0.35));
      this.useTool("shield");
    }
    this.health -= reduced;
    this.sfx.hurt();
    if (from) {
      const push = this.pos.clone().sub(from); push.y = 0;
      if (push.lengthSq() > 0) { push.normalize(); this.vel.x += push.x * 5; this.vel.z += push.z * 5; this.vel.y = Math.max(this.vel.y, 3); }
    }
    if (this.health <= 0) {
      this.health = 0;
      this.die();
    }
    this.pushHud();
  }
  private die() {
    if (this.teamBattle) {
      this.bwPlayerDeath();
      return;
    }
    if (this.mode === "bridgeduels") {
      // Duel knock-out: straight back to your base, no round end.
      const ys = this.meta.yourSpawn as [number, number, number];
      this.health = 20;
      this.pos.set(ys[0], ys[1], ys[2]);
      this.vel.set(0, 0, 0);
      this.fallStart = ys[1];
      this.setMessage("Knocked out! Back at your base — defend your goal!");
      this.sfx.lose();
      this.pushHud();
      return;
    }
    if (this.mode === "arena") {
      this.events.onRecord("arena_best_wave", this.wave);
      this.finish("Arena run over", `You reached wave ${this.wave}. Pick a kit and try to beat it!`);
      return;
    }
    if (this.mode === "spleef") {
      this.finish("You fell in Spleef", "The bots got the better of the snow floor this time. Rematch?");
      return;
    }
    this.deadFlag = true;
    this.mineHeld = false;
    this.deathPos = [this.pos.x, this.pos.y, this.pos.z];
    this.riding = null;
    if (document.pointerLockElement) document.exitPointerLock();
    this.sfx.lose();
    this.pushHud();
  }

  // ---------- main loop ----------
  private tick(dt: number) {
    this.elapsed += dt;
    if (this.preview) {
      for (const c of this.clouds) {
        c.position.x += dt * 0.7;
        if (c.position.x > 190) c.position.x = -50;
      }
      this.streamT -= dt;
      if (this.streamT <= 0) {
        this.streamT = 0.25;
        this.updateStreaming(new THREE.Vector3(this.spawn[0], this.spawn[1], this.spawn[2]));
      }
      const cx = this.spawn[0], cz = this.spawn[2];
      const r = 18;
      this.camera.position.set(
        cx + Math.cos(this.elapsed * 0.06) * r,
        this.spawn[1] + 8,
        cz + Math.sin(this.elapsed * 0.06) * r,
      );
      this.camera.lookAt(cx, this.spawn[1] + 0.5, cz);
      this.placeSun();
      return;
    }
    if (this.messageT > 0) this.messageT -= dt;
    for (const c of this.clouds) {
      c.position.x += dt * 0.7;
      if (c.position.x > 190) c.position.x = -50;
    }
    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]!;
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.points);
        p.points.geometry.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      const attr = p.points.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let j = 0; j < attr.count; j++) {
        // Bubbles buoy upward instead of falling.
        p.vel[j * 3 + 1] = p.rise
          ? Math.min(1.7, (p.vel[j * 3 + 1] ?? 0) + 5 * dt)
          : (p.vel[j * 3 + 1] ?? 0) - 12 * dt;
        attr.setXYZ(j, attr.getX(j) + p.vel[j * 3]! * dt, attr.getY(j) + p.vel[j * 3 + 1]! * dt, attr.getZ(j) + p.vel[j * 3 + 2]! * dt);
      }
      attr.needsUpdate = true;
    }
    // Arrows
    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const a = this.arrows[i]!;
      a.vel.y -= 9 * dt;
      a.mesh.position.addScaledVector(a.vel, dt);
      a.mesh.lookAt(a.mesh.position.clone().add(a.vel));
      const p = a.mesh.position;
      let dead = false;
      if (this.world.isSolid(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z))) dead = true;
      if (!dead && a.hostile) {
        // Skeleton arrows hunt the player instead of bots.
        const dx = p.x - this.pos.x, dz = p.z - this.pos.z, dy = p.y - (this.pos.y + 1.1);
        if (dx * dx + dz * dz < 0.5 && dy > -1.2 && dy < 1.2 && !this.deadFlag && !this.finishedFlag) {
          this.damagePlayer(3, p);
          dead = true;
        }
      }
      if (!dead && !a.hostile) {
        for (const b of this.bots) {
          if (!b.alive) continue;
          const dx = p.x - b.pos.x, dz = p.z - b.pos.z, dy = p.y - (b.pos.y + 0.9);
          if (dx * dx + dz * dz < 0.55 && dy > -1 && dy < 1.1) {
            this.damageBot(b, a.dmg ?? 6);
            if (this.effects.fireArrows) this.burst(p.clone(), 0xf2762e, 6);
            if (this.effects.explosiveArrows) this.explode(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z), 1.4, 3);
            dead = true;
            break;
          }
        }
      }
      if (dead || p.y < -4) { this.scene.remove(a.mesh); this.arrows.splice(i, 1); }
    }

    if (!this.finishedFlag && !this.deadFlag && this.bwRespawnIn <= 0) this.updatePlayer(dt);
    this.mineTick(dt);
    this.updateBots(dt);
    this.updateModes(dt);
    this.updateDayNight(dt);
    this.updateFurnaces(dt);
    this.updateDrops(dt);
    this.updateProjectiles(dt);
    this.updateTimers(dt);
    this.streamT -= dt;
    if (this.streamT <= 0) {
      this.streamT = 0.2;
      this.updateStreaming(this.pos);
    }
    // Flowing water: step the fluid sim and scroll the current texture so
    // surfaces and waterfalls visibly move.
    this.simT -= dt;
    if (this.simT <= 0) {
      this.simT = 0.12;
      this.stepWaterSim();
    }
    this.waterTex.offset.set((this.elapsed * 0.02) % 1, -((this.elapsed * 0.5) % 1));

    // Highlight targeted block + mining crack overlay that deepens as the
    // block is mined.
    const hit = this.raycast(6);
    if (hit && !this.finishedFlag) {
      this.highlight.visible = true;
      this.highlight.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
      // Pickaxe hint follows the crosshair, even before you start mining.
      const aimDef = BLOCK_MAP.get(hit.id);
      this.mineHint = aimDef ? this.pickaxeGate(aimDef).hint : "";
    } else { this.highlight.visible = false; this.mineHint = ""; }
    if (hit && this.mineProgress > 0.02 && !this.finishedFlag) {
      const stage = Math.min(4, Math.floor(this.mineProgress * 5));
      if (stage !== this.crackStage) {
        this.crackStage = stage;
        const t = tileUV(`crack_${stage}`);
        this.crackTex.repeat.set(t.u1 - t.u0, t.v1 - t.v0);
        this.crackTex.offset.set(t.u0, t.v0);
        this.crackTex.needsUpdate = true;
      }
      this.crackMesh.visible = true;
      this.crackMesh.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
    } else {
      this.crackMesh.visible = false;
      this.crackStage = -1;
    }

    // Camera (lower while crouching)
    this.camera.position.set(this.pos.x, this.pos.y + this.eyeHeight(), this.pos.z);
    this.camera.rotation.set(0, 0, 0);
    this.camera.rotation.order = "YXZ";
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
    this.placeSun();
    // Player model + third-person camera + trails (overrides the camera
    // above when third person is on).
    this.updatePlayerModel(dt);
    // Underwater: the world goes deep blue and closes in, like real water.
    {
      const eyeId = this.world.get(
        Math.floor(this.camera.position.x), Math.floor(this.camera.position.y), Math.floor(this.camera.position.z),
      );
      const uw = eyeId === "water";
      const fog = this.scene.fog as THREE.Fog | null;
      if (fog) {
        if (uw) {
          if (!this.underwaterNow) {
            this.scene.background = new THREE.Color("#155086");
            fog.color.set("#155086");
          }
          fog.near = 1; fog.far = 15;
          // Occasional bubbles drift up past the camera.
          this.bubbleT -= dt;
          if (this.bubbleT <= 0) {
            this.bubbleT = 0.35 + Math.random() * 0.3;
            const at = this.camera.position.clone();
            at.x += (Math.random() - 0.5) * 0.8;
            at.z += (Math.random() - 0.5) * 0.8;
            at.y -= 0.4;
            this.burst(at, 0xcfeaff, 2, { rise: true, life: 0.9 });
          }
        } else if (this.underwaterNow) {
          this.scene.background = this.baseSky.clone();
          fog.color.copy(this.baseSky);
          fog.near = this.baseFogNear; fog.far = this.baseFogFar;
        } else {
          fog.near = this.baseFogNear; fog.far = this.baseFogFar;
        }
      }
      this.underwaterNow = uw;
    }
    if (this.armSwing > 0) {
      this.armSwing = Math.max(0, this.armSwing - dt * 5);
      this.camera.rotation.z = Math.sin(this.armSwing * Math.PI) * 0.02;
    }
    // First-person arm: swings when mining/placing, bobs gently while walking.
    if (!this.preview) {
      const swinging = this.armSwing > 0 || this.mineProgress > 0;
      const swingPhase = this.mineProgress > 0 ? (this.elapsed % 0.45) / 0.45 : this.armSwing;
      const bob = this.onGround && (Math.abs(this.vel.x) + Math.abs(this.vel.z)) > 0.5
        ? Math.sin(this.elapsed * 9) * 0.025 : 0;
      this.updateHeldModel();
      this.armGroup.rotation.x = 0.35 - (swinging ? Math.sin(swingPhase * Math.PI) * 0.85 : 0);
      this.armGroup.position.y = -0.52 + bob;
      this.armGroup.visible = !this.uiOpen && !this.finishedFlag;
    }

    this.hudT -= dt;
    if (this.hudT <= 0) { this.hudT = 0.12; this.pushHud(); }
  }

  private updatePlayer(dt: number) {
    const inWater = this.blockAtFeet(0, 0.4, 0) === "water" || this.blockAtFeet(0, 1.2, 0) === "water";
    // Input direction
    let ix = this.touchMove.x, iz = this.touchMove.z;
    if (this.keys.has("KeyW")) iz -= 1;
    if (this.keys.has("KeyS")) iz += 1;
    if (this.keys.has("KeyA")) ix -= 1;
    if (this.keys.has("KeyD")) ix += 1;
    const len = Math.hypot(ix, iz);
    if (len > 1) { ix /= len; iz /= len; }
    // Sprint: double-tap W on keyboard, joystick pushed fully forward on
    // touch. Shift is crouch/sneak — slower, lower, and with the Minecraft
    // sneak edge-guard: a crouching player stops at block edges instead of
    // walking off them (standing players still fall normally).
    const crouch = this.crouching;
    // Riding: the vehicle/horse moves, the player just steers. Crouch dismounts.
    if (this.riding) {
      if (crouch) {
        this.dismount();
        return;
      }
      this.updateRiding(dt, ix, iz);
      return;
    }
    const sprint = !crouch && (this.sprintLatch || this.touchMove.z <= -0.95);
    const baseSpeed = this.mode === "parkour" ? 5.4 : 4.4;
    const bootsMul = (this.counts["speed_boots"] ?? 0) > 0 || this.armorSlots.boots === "speed_boots" ? 1.55 : 1;
    const speed = baseSpeed * (sprint ? 1.5 : 1) * (crouch ? 0.55 : 1) * (inWater ? 0.6 : 1) * this.effects.speed * bootsMul;
    // Forward (-z local) and right vectors rotated by yaw.
    const fwdX = -Math.sin(this.yaw), fwdZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw), rightZ = -Math.sin(this.yaw);
    const moveX = (fwdX * -iz + rightX * ix) * speed;
    const moveZ = (fwdZ * -iz + rightZ * ix) * speed;
    if (this.flying) {
      this.vel.x = moveX; this.vel.z = moveZ;
      let vy = 0;
      if (this.keys.has("Space") || this.touchButtons.jump || this.touchButtons.flyUp) vy = 8;
      if (this.keys.has("KeyC") || this.touchButtons.flyDown) vy = -8;
      this.vel.y = vy;
    } else {
      this.vel.x = moveX; this.vel.z = moveZ;
      if (inWater) {
        // Buoyancy: you float gently upward, sink only slowly, hold
        // crouch to dive, hold jump to swim up — and the current (flow
        // toward thinner water, down inside waterfalls) pushes you along.
        const diving = crouch;
        this.vel.y -= (diving ? 13 : 3) * this.effects.gravity * dt;
        if (!diving) this.vel.y += (0.55 - this.vel.y) * Math.min(1, dt * 4);
        if (this.keys.has("Space") || this.touchButtons.jump) {
          this.vel.y = Math.min(3.4, this.vel.y + 30 * dt);
        }
        this.vel.y = Math.max(diving ? -5 : -3.2, Math.min(3.4, this.vel.y));
        const cur = this.waterCurrent(this.pos.x, this.pos.y + 0.4, this.pos.z);
        this.vel.x += cur.x;
        this.vel.z += cur.z;
        if (cur.y < 0) this.vel.y += cur.y * dt * 3;
      } else if (this.blockAtFeet(0, 0, 0) === "ladder" || this.blockAtFeet(0, 1, 0) === "ladder") {
        // Ladders: hang in place, Space climbs, crouch slides down.
        if (this.keys.has("Space") || this.touchButtons.jump) this.vel.y = 3.4;
        else if (crouch) this.vel.y = -3.4;
        else this.vel.y = 0;
      } else {
        this.vel.y -= 24 * this.effects.gravity * dt;
        if (this.vel.y < -46) this.vel.y = -46;
        const jumpHeld = this.keys.has("Space") || this.touchButtons.jump;
        if (this.onGround) this.jumpsUsed = 0;
        if (jumpHeld && this.onGround) {
          this.vel.y = 8.4 * this.effects.jump;
          this.onGround = false;
          this.jumpsUsed = 1;
        } else if (jumpHeld && !this.jumpPrev && !this.onGround) {
          // Double jump (mod): a second press mid-air jumps again.
          if (this.effects.doubleJump && this.jumpsUsed === 1) {
            this.vel.y = 8.4 * this.effects.jump;
            this.jumpsUsed = 2;
            this.burst(this.pos.clone(), 0xdff2ff, 6);
          }
          // Wall climb (mod): hold jump against a wall to scramble up it.
          if (this.effects.wallClimb) {
            const fx = Math.floor(this.pos.x - Math.sin(this.yaw) * 0.8);
            const fz = Math.floor(this.pos.z - Math.cos(this.yaw) * 0.8);
            if (this.world.isSolid(fx, Math.floor(this.pos.y + 0.4), fz) || this.world.isSolid(fx, Math.floor(this.pos.y + 1.4), fz)) {
              this.vel.y = 3.4;
            }
          }
        }
        // Jetpack (mod): hold jump in the air to burn coal and climb.
        if (jumpHeld && !this.onGround && ((this.counts["jetpack"] ?? 0) > 0 || this.armorSlots.chest === "jetpack")) {
          this.jetpackFuelT -= dt;
          if (this.creative || (this.counts["coal"] ?? 0) > 0 || this.jetpackFuelT > 0) {
            if (this.jetpackFuelT <= 0) {
              if (!this.creative) this.counts["coal"] = Math.max(0, (this.counts["coal"] ?? 0) - 1);
              this.jetpackFuelT = 1.4;
            }
            this.vel.y = Math.min(5.6, this.vel.y + 42 * dt);
            if (Math.random() < 0.5) this.burst(this.pos.clone(), 0xffa03c, 1);
          }
        }
        // Glider (mod): crouching mid-air spreads the glider — slow fall,
        // fast glide. (On the ground crouch is still the sneak guard.)
        if (crouch && !this.onGround && this.effects.glide && this.vel.y < -1.4) {
          this.vel.y = -1.4;
          this.vel.x *= 1 + dt * 1.6;
          this.vel.z *= 1 + dt * 1.6;
        }
        this.jumpPrev = jumpHeld;
      }
    }
    const prevY = this.pos.y;
    const prevX = this.pos.x, prevZ = this.pos.z;
    const wasGround = this.onGround;
    if (wasGround) { this.lastGroundY = prevY; this.lastGroundAt = this.elapsed; }
    const res = this.moveBody(this.pos, this.vel, dt, this.bodyHeight(), this.onGround);
    this.onGround = res.grounded;
    // Sneak edge-guard: while crouching, a player who was standing on solid
    // ground must never be carried past the edge of the blocks underfoot by
    // a horizontal move. This is keyed on wasGround (grounded BEFORE the
    // move), never on the post-move grounded flag: the very frame the feet
    // clear an edge, moveBody reports airborne, so a guard that also
    // required "still grounded after the move" could never fire — which is
    // why crouching used to walk straight off ledges. Support is measured
    // against the pre-move standing height using real collision-box tops,
    // allowing a step DOWN of up to ~0.6 (stairs, slabs) like Minecraft
    // sneak, so crouch-walking down steps still works while any bigger
    // drop is refused: slide along whichever axis is still supported, else
    // stay put, and restore the standing height so no fall begins.
    if (crouch && !this.flying && (this.pos.x !== prevX || this.pos.z !== prevZ)) {
      const supported = (x: number, z: number, refY: number): boolean => {
        const x0 = Math.floor(x - 0.3), x1 = Math.floor(x + 0.3);
        const z0 = Math.floor(z - 0.3), z1 = Math.floor(z + 0.3);
        for (let bx = x0; bx <= x1; bx++) for (let bz = z0; bz <= z1; bz++) {
          for (let by = Math.floor(refY + 0.02); by >= Math.floor(refY - 0.7); by--) {
            const id = this.world.get(bx, by, bz);
            if (!id || id === "water") continue;
            for (const b of collisionBoxes(id, this.orient.get(`${bx},${by},${bz}`) ?? 0)) {
              if (bx + b.max[0] <= x - 0.3 || bx + b.min[0] >= x + 0.3) continue;
              if (bz + b.max[2] <= z - 0.3 || bz + b.min[2] >= z + 0.3) continue;
              const top = by + b.max[1];
              if (top <= refY + 0.02 && top >= refY - 0.62) return true;
            }
          }
        }
        return false;
      };
      if (wasGround) {
        // Only hold the player when they truly were standing on something —
        // if the floor itself vanished (block broken, explosion), they fall.
        if (supported(prevX, prevZ, prevY)) {
          // Grounded after the move means moveBody set the player on a real
          // surface (possibly a step up), so measure support at that height.
          const refY = this.onGround ? this.pos.y : prevY;
          if (!supported(this.pos.x, this.pos.z, refY)) {
            if (supported(this.pos.x, prevZ, refY)) { this.pos.z = prevZ; this.vel.z = 0; }
            else if (supported(prevX, this.pos.z, refY)) { this.pos.x = prevX; this.vel.x = 0; }
            else { this.pos.x = prevX; this.pos.z = prevZ; this.vel.x = 0; this.vel.z = 0; }
            this.pos.y = prevY;
            this.vel.y = 0;
            this.onGround = true;
          }
        }
      } else if (this.vel.y <= 1 && this.elapsed - this.lastGroundAt <= 0.25 && prevY >= this.lastGroundY - 0.62
        && supported(prevX, prevZ, this.lastGroundY) && !supported(this.pos.x, this.pos.z, this.lastGroundY)) {
        // Grace path: the player left the ground a split-second ago over
        // uneven ground (a dip between slabs, a snow layer, farmland) and
        // has not truly begun to fall — still within a step-down of the
        // last grounded height and not rising from a jump. The grounded
        // check above cannot see this frame (wasGround is already false),
        // which on bumpy real terrain was enough to carry a crouched
        // player past an edge. Cancel only the horizontal escape; the
        // small dip itself continues and the player lands in it.
        if (supported(this.pos.x, prevZ, this.lastGroundY)) this.pos.z = prevZ;
        else if (supported(prevX, this.pos.z, this.lastGroundY)) this.pos.x = prevX;
        else { this.pos.x = prevX; this.pos.z = prevZ; }
      }
    }
    // Water walker (mod): with the charm active you stand on the surface
    // instead of sinking (crouch to dive under).
    if (this.effects.waterWalker && !crouch && !this.flying) {
      const wx = Math.floor(this.pos.x), wz = Math.floor(this.pos.z);
      const wy = Math.floor(this.pos.y + 0.35);
      if (this.world.get(wx, wy, wz) === "water" && !this.world.get(wx, wy + 1, wz)) {
        const top = wy + 0.94;
        if (this.pos.y < top && this.pos.y > top - 0.7 && this.vel.y <= 0.5) {
          this.pos.y = top;
          this.vel.y = 0;
          this.onGround = true;
          this.fallStart = this.pos.y;
        }
      }
    }
    if (this.onGround && !wasGround) {
      const fell = this.fallStart - this.pos.y;
      if (!this.flying && !inWater && fell > 4) {
        let dmg = Math.floor(fell - 3.5);
        if (this.effects.featherFall) dmg = Math.max(0, Math.floor(dmg / 2));
        if (dmg > 0) this.damagePlayer(dmg);
      }
      this.fallStart = this.pos.y;
    }
    // Cactus prickles: standing in a cactus hurts, a little at a time.
    if (!this.creative && !this.deadFlag) {
      const cx = Math.floor(this.pos.x), cz = Math.floor(this.pos.z);
      if (this.world.get(cx, Math.floor(this.pos.y + 0.3), cz) === "cactus" || this.world.get(cx, Math.floor(this.pos.y + 1.1), cz) === "cactus") {
        this.cactusT -= dt;
        if (this.cactusT <= 0) {
          this.cactusT = 0.8;
          this.health -= 1;
          this.sfx.hurt();
          if (this.health <= 0) { this.health = 0; this.die(); }
          this.pushHud();
        }
      }
    }
    if (!this.onGround && this.vel.y < 0 && wasGround) this.fallStart = Math.max(this.fallStart, prevY);
    if (this.onGround) this.fallStart = this.pos.y;

    // Splashes when you break the surface, in or out.
    this.splashCd -= dt;
    if (this.splashCd <= 0 && inWater !== this.wasInWater) {
      this.splashCd = 0.4;
      const at = this.pos.clone();
      at.y = Math.floor(this.pos.y + 0.4) + 0.95;
      this.burst(at, 0xdff2ff, inWater ? 14 : 8);
      if (inWater) { this.sfx.ensure(); this.sfx.splash(); }
    }
    this.wasInWater = inWater;

    // Drowning: air runs out with your head under, then health ticks down.
    {
      const headId = this.world.get(Math.floor(this.pos.x), Math.floor(this.pos.y + this.eyeHeight()), Math.floor(this.pos.z));
      if (headId === "water" && !this.effects.gills && !this.creative && !this.flying && !this.deadFlag && !this.finishedFlag) {
        this.airT -= dt;
        if (this.airT <= 0) {
          this.drownT += dt;
          if (this.drownT >= 1) {
            this.drownT = 0;
            this.health -= 1;
            this.sfx.hurt();
            if (this.health <= 0) { this.health = 0; this.die(); }
            this.pushHud();
          }
        }
      } else {
        this.airT = Math.min(10, this.airT + dt * 5);
        this.drownT = 0;
      }
    }

    // Hunger / regen (survival + sky)
    if ((this.mode === "survival" || this.mode === "sky") && !this.creative) {
      // Auto-eat (mod): snack from the backpack before you starve.
      if (this.effects.autoEat && this.hunger <= 6) {
        const foodId = Object.keys(this.counts).find((k) => (this.counts[k] ?? 0) > 0 && ITEM_MAP.get(k)?.kind === "food");
        if (foodId) {
          const f = ITEM_MAP.get(foodId)!;
          this.counts[foodId] = (this.counts[foodId] ?? 0) - 1;
          this.hunger = Math.min(20, this.hunger + (f.food ?? 0));
          this.saturation = Math.min(this.hunger, this.saturation + (f.food ?? 0) * 0.6);
          this.setMessage(`Auto-eat: munched a ${f.name}.`);
          this.sfx.eat();
        }
      }
      // Regeneration charm (mod): slow healing even when peckish.
      if (this.effects.regen && this.health < 20 && this.health > 0) {
        this.regenT += dt;
        if (this.regenT > 2.2) { this.regenT = 0; this.health = Math.min(20, this.health + 1); this.pushHud(); }
      }
      this.hungerT += dt * (sprint && len > 0 ? 1.7 : 1) * (this.effects.playerDamageMul && this.effects.playerDamageMul > 1 ? 1.5 : 1);
      if (this.hungerT > 26) {
        this.hungerT = 0;
        // Saturation drains before hunger, like Minecraft.
        if (this.saturation > 0) this.saturation = Math.max(0, this.saturation - 1);
        else this.hunger = Math.max(0, this.hunger - 1);
      }
      if (this.hunger <= 0) {
        this.starveT += dt;
        if (this.starveT > 4) { this.starveT = 0; this.health = Math.max(1, this.health - 1); this.pushHud(); }
      } else if (this.hunger >= 14 && this.health < 20) {
        this.regenT += dt;
        if (this.regenT > 3.5) { this.regenT = 0; this.health = Math.min(20, this.health + 1); this.pushHud(); }
      }
    }
    // Out of world
    if (this.pos.y < -8) {
      if (this.teamBattle) {
        if (this.bwPhase === "playing") this.bwPlayerDeath();
        else {
          const lobby = this.meta.lobby as [number, number, number];
          this.pos.set(lobby[0], lobby[1], lobby[2]);
          this.vel.set(0, 0, 0);
          this.fallStart = lobby[1];
        }
      } else if (this.mode === "bridgeduels") {
        this.die();
      } else if (this.mode === "oneblock") {
        this.resetPlayer();
        this.vel.set(0, 0, 0);
        this.setMessage("You fell! Back on the block — careful!");
      } else if (this.mode === "sky" || this.islandsWorld) {
        this.resetPlayer();
        this.vel.set(0, 0, 0);
        this.setMessage("You fell! Back to the spawn island.");
      } else if (this.mode === "parkour") {
        const cps = this.meta.checkpoints as [number, number, number][];
        const cp = cps[this.checkpointIdx] ?? cps[0]!;
        this.pos.set(cp[0], cp[1], cp[2]);
        this.vel.set(0, 0, 0);
      } else if (this.mode === "spleef") {
        this.die();
      }
    }
  }

  private updateModes(dt: number) {
    if (this.finishedFlag) return;
    // Creator Studio custom-game rules: timer, collect goal, wave target.
    const cfg = this.custom?.config;
    if (cfg) {
      if (cfg.timerSec > 0) {
        this.timeLeft = Math.max(0, cfg.timerSec - this.elapsed);
        if (this.timeLeft <= 0 && !this.deadFlag) {
          if (cfg.winCondition === "sandbox") this.finish("Time!", "Your sandbox time ran out — nice building! Start again any time.");
          else this.finish("Time's up!", `The ${Math.round(cfg.timerSec / 60 * 10) / 10}-minute timer ran out in ${this.custom!.name}. Try again!`);
          return;
        }
      }
      if (cfg.winCondition === "collect" && this.goalCollected >= cfg.goalCount) {
        this.finish("Goal reached!", `You collected ${cfg.goalCount} × ${itemName(cfg.goalItem)} and won ${this.custom!.name}!`);
        return;
      }
    }
    if (this.mode === "parkour") {
      // Checkpoint + finish detection from the block under the player.
      const under = this.world.get(Math.floor(this.pos.x), Math.floor(this.pos.y - 0.5), Math.floor(this.pos.z));
      const cps = this.meta.checkpoints as [number, number, number][];
      for (let i = this.checkpointIdx + 1; i < cps.length; i++) {
        const cp = cps[i]!;
        if (Math.abs(this.pos.x - cp[0]) < 1.6 && Math.abs(this.pos.z - cp[2]) < 1.6 && Math.abs(this.pos.y - cp[1]) < 1.6) {
          this.checkpointIdx = i;
          this.setMessage(`Checkpoint ${i}!`);
          this.sfx.checkpoint();
        }
      }
      if (under === "diamond_block" && this.onGround) {
        const ms = this.parkourStart >= 0 ? Math.round((this.elapsed - this.parkourStart) * 1000) : 0;
        this.parkourTime = ms;
        this.events.onRecord("parkour_best_ms", ms);
        this.finish("Course complete!", `Your time: ${(ms / 1000).toFixed(1)}s. Hit Play Again to chase a faster run.`);
      }
      if (this.parkourStart >= 0) this.parkourTime = Math.round((this.elapsed - this.parkourStart) * 1000);
    } else if (this.mode === "arena") {
      this.waveT -= dt;
      const aliveBots = this.bots.filter((b) => b.alive && b.kind === "bot").length;
      if (this.waveState === "intro" && this.waveT <= 0) {
        this.wave += 1;
        const n = (cfg ? Math.max(1, cfg.botCount + this.wave - 1) : 2 + this.wave) + (this.effects.arenaPlus ? 1 : 0);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2;
          const at = new THREE.Vector3(22 + Math.cos(a) * 14, 2.01, 22 + Math.sin(a) * 14);
          this.spawnBot(at, i + this.wave, true, 10 + this.wave * 3, 2.5 + Math.min(1.2, this.wave * 0.12), this.wave >= 3 ? 3 : 2);
        }
        this.waveState = "fight";
        this.setMessage(`Wave ${this.wave} — ${n} bots!`);
        this.events.onRecord("arena_best_wave", this.wave - 1);
      } else if (this.waveState === "fight" && aliveBots === 0) {
        this.events.onRecord("arena_best_wave", this.wave);
        if (cfg?.winCondition === "waves" && this.wave >= cfg.goalCount) {
          this.finish("You survived!", `You cleared ${this.wave} waves and won ${this.custom!.name}!`);
          return;
        }
        this.waveState = "rest";
        this.waveT = 3;
        this.health = Math.min(20, this.health + 6);
        this.awardCoins(5);
        this.setMessage(`Wave ${this.wave} cleared! +6 health, +5 coins`);
        this.sfx.checkpoint();
      } else if (this.waveState === "rest" && this.waveT <= 0) {
        this.waveState = "intro"; this.waveT = 0.5;
      }
    } else if (this.mode === "spleef") {
      this.checkSpleefEnd();
    } else if (this.teamBattle) {
      this.bwUpdate(dt);
    } else if (this.mode === "bridgeduels") {
      this.bdUpdate(dt);
    }
  }

  /** Bridge Duels scoring: stand on the rival's gold pad to score; first to 3. */
  private bdUpdate(dt: number) {
    if (this.bdResetT > 0) {
      this.bdResetT -= dt;
      if (this.bdResetT <= 0) this.bdResetPositions();
      return;
    }
    const eg = this.meta.enemyGoal as [number, number, number];
    const yg = this.meta.yourGoal as [number, number, number];
    const onPad = (px: number, py: number, pz: number, g: [number, number, number]) =>
      Math.hypot(px - g[0], pz - g[2]) < 1.3 && Math.abs(py - g[1]) < 1.6;
    if (this.onGround && onPad(this.pos.x, this.pos.y, this.pos.z, eg)) {
      this.bdScoreYou += 1;
      this.awardCoins(5);
      if (this.bdScoreYou >= 3) {
        this.events.onRecord("bridgeduels_wins", 1);
        this.awardCoins(25);
        this.finish("You win the duel!", `Final score ${this.bdScoreYou}–${this.bdScoreBot}. You out-bridged and out-fought the rival. Bridge Duels champion!`);
        return;
      }
      this.setMessage(`GOAL! You ${this.bdScoreYou} — Rival ${this.bdScoreBot}. First to 3!`);
      this.sfx.win();
      this.bdResetT = 1.6;
      return;
    }
    const bot = this.bdBot;
    if (bot && bot.alive && onPad(bot.pos.x, bot.pos.y, bot.pos.z, yg)) {
      this.bdScoreBot += 1;
      if (this.bdScoreBot >= 3) {
        this.finish("The rival wins the duel", `Final score ${this.bdScoreYou}–${this.bdScoreBot}. Bridge faster and guard your own pad between pushes!`);
        return;
      }
      this.setMessage(`The rival scored! You ${this.bdScoreYou} — Rival ${this.bdScoreBot}.`);
      this.sfx.lose();
      this.bdResetT = 1.6;
    }
  }
  private bdResetPositions() {
    const ys = this.meta.yourSpawn as [number, number, number];
    const es = this.meta.enemySpawn as [number, number, number];
    this.pos.set(ys[0], ys[1], ys[2]);
    this.vel.set(0, 0, 0);
    this.fallStart = ys[1];
    if (this.bdBot) {
      this.bdBot.pos.set(es[0], es[1], es[2]);
      this.bdBot.vel.set(0, 0, 0);
      this.bdBot.hp = this.bdBot.maxHp;
    }
    this.pushHud();
  }

  // ---------- day/night, weather, growth, monsters ----------
  /** The day cycle runs in the open-world modes (not the minigames). */
  private dayCycleActive(): boolean {
    return this.mode === "survival" || this.mode === "creative" || this.mode === "sky" || this.mode === "oneblock";
  }
  /** Sun elevation: +1 at noon, -1 at midnight. */
  private sunEl(): number { return Math.sin(this.dayT * Math.PI * 2); }
  private isNight(): boolean { return this.dayCycleActive() && this.sunEl() < -0.03; }
  private daylight(): number {
    if (!this.dayCycleActive()) return 1;
    // Night-vision goggles (item or mod) keep the world readable after dark.
    const floor = this.effects.nightVision || (this.counts["night_goggles"] ?? 0) > 0 || this.armorSlots.helmet === "night_goggles" ? 0.55 : 0.07;
    const d = Math.max(floor, Math.min(1, this.sunEl() * 1.5 + 0.28));
    return this.raining ? d * 0.72 : d;
  }

  dismount() {
    if (!this.riding) return;
    const from = this.riding.type === "horse" ? this.riding.bot.pos : this.riding.v.pos;
    this.riding = null;
    // Step off to the side, on solid ground if possible.
    this.pos.set(from.x + 1.2, from.y + 0.6, from.z);
    this.vel.set(0, 0, 0);
    this.setMessage("Dismounted.");
    this.pushHud();
  }
  /** Steer the ridden vehicle or horse; the player sits on top. */
  private updateRiding(dt: number, ix: number, iz: number) {
    if (!this.riding) return;
    const fwdX = -Math.sin(this.yaw), fwdZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw), rightZ = -Math.sin(this.yaw);
    const wantX = fwdX * -iz + rightX * ix;
    const wantZ = fwdZ * -iz + rightZ * ix;
    const jump = this.keys.has("Space") || this.touchButtons.jump;
    if (this.riding.type === "horse") {
      const b = this.riding.bot;
      if (!b.alive) { this.riding = null; return; }
      const speed = 5.6;
      if (iz !== 0 || ix !== 0) {
        b.vel.x = wantX * speed;
        b.vel.z = wantZ * speed;
        b.group.rotation.y = Math.atan2(wantX, wantZ);
      } else { b.vel.x = 0; b.vel.z = 0; }
      if (jump && b.onGround) b.vel.y = 8.2;
      this.pos.set(b.pos.x, b.pos.y + 1.5 * b.group.scale.x, b.pos.z);
      this.vel.set(0, 0, 0);
      this.onGround = true;
      this.fallStart = this.pos.y;
      return;
    }
    const v = this.riding.v;
    if (v.kind === "boat" || v.kind === "motorboat") {
      const maxSpeed = v.kind === "boat" ? 5.2 : 9.5;
      const target = -iz * maxSpeed;
      v.speed += (target - v.speed) * Math.min(1, dt * 3);
      v.yaw = this.yaw;
      v.pos.x += fwdX * v.speed * dt + rightX * ix * 1.6 * dt;
      v.pos.z += fwdZ * v.speed * dt + rightZ * ix * 1.6 * dt;
      // Float on the water surface; beach slowly on land.
      const wx = Math.floor(v.pos.x), wz = Math.floor(v.pos.z);
      let wy = Math.floor(v.pos.y + 1);
      let foundWater = false;
      while (wy > 0 && wy > v.pos.y - 3) {
        if (this.world.get(wx, wy, wz) === "water") { foundWater = true; break; }
        wy--;
      }
      if (foundWater) v.pos.y += ((wy + 0.62) - v.pos.y) * Math.min(1, dt * 6);
      else v.speed *= 1 - Math.min(1, dt * 2);
      v.mesh.position.copy(v.pos);
      v.mesh.rotation.y = v.yaw;
      this.pos.set(v.pos.x, v.pos.y + 0.55, v.pos.z);
    } else if (v.kind === "car") {
      const target = -iz * 8.5;
      v.speed += (target - v.speed) * Math.min(1, dt * 2.5);
      v.yaw = this.yaw;
      const vel = new THREE.Vector3(fwdX * v.speed + rightX * ix * 2, v.mesh.position.y, fwdZ * v.speed + rightZ * ix * 2);
      void vel;
      const moveVel = new THREE.Vector3(fwdX * v.speed + rightX * ix * 2, -14, fwdZ * v.speed + rightZ * ix * 2);
      const res = this.moveBody(v.pos, moveVel, dt, 1.1, false);
      void res;
      v.mesh.position.copy(v.pos);
      v.mesh.rotation.y = v.yaw;
      this.pos.set(v.pos.x, v.pos.y + 1.15, v.pos.z);
    } else {
      // Minecart: rolls along rails, powered rails boost it.
      const cx = Math.floor(v.pos.x), cz = Math.floor(v.pos.z);
      const cy = Math.floor(v.pos.y);
      const under = this.world.get(cx, cy, cz) || this.world.get(cx, cy - 1, cz);
      const onRail = under === "rail" || under === "powered_rail";
      const maxSpeed = under === "powered_rail" ? 9 : 4.5;
      if (onRail) {
        const target = -iz !== 0 ? -iz * maxSpeed : v.speed * 0.98;
        v.speed += (target - v.speed) * Math.min(1, dt * 2);
        // Snap to the dominant axis so the cart follows the track.
        if (Math.abs(fwdX) > Math.abs(fwdZ)) { v.pos.x += Math.sign(fwdX) * Math.abs(v.speed) * dt * Math.sign(v.speed || 1); v.pos.z += (cz + 0.5 - v.pos.z) * Math.min(1, dt * 6); }
        else { v.pos.z += Math.sign(fwdZ) * Math.abs(v.speed) * dt * Math.sign(v.speed || 1); v.pos.x += (cx + 0.5 - v.pos.x) * Math.min(1, dt * 6); }
        v.pos.y += ((cy + 0.22) - v.pos.y) * Math.min(1, dt * 8);
      } else {
        v.speed *= 1 - Math.min(1, dt * 3);
        v.pos.y -= 9 * dt;
        let gy = Math.floor(v.pos.y);
        while (gy > 0 && !this.world.isSolid(cx, gy, cz)) gy--;
        if (v.pos.y < gy + 1.05) v.pos.y = gy + 1.05;
      }
      v.mesh.position.copy(v.pos);
      this.pos.set(v.pos.x, v.pos.y + 0.55, v.pos.z);
    }
    this.vel.set(0, 0, 0);
    this.onGround = true;
    this.fallStart = this.pos.y;
  }
  private updateDayNight(dt: number) {
    if (!this.dayCycleActive() || this.preview) return;
    this.dayT = this.effects.lockDay ? 0.1 : (this.dayT + dt / Engine.DAY_LEN) % 1;
    const dl = this.daylight();
    // Sky colour: day blue → sunset amber → deep night, and back.
    const day = new THREE.Color("#87c5eb");
    const dusk = new THREE.Color("#e8905a");
    const night = new THREE.Color("#0d1526");
    const el = this.sunEl();
    const sky = el > 0.25 ? day.clone() : el > -0.08
      ? night.clone().lerp(dusk, Math.max(0, (el + 0.08) / 0.33)).lerp(day, Math.max(0, (el - 0.02) / 0.23))
      : night.clone();
    if (this.raining) sky.lerp(new THREE.Color("#5d707e"), 0.45);
    this.baseSky.copy(sky);
    if (!this.underwaterNow) {
      if (this.scene.background instanceof THREE.Color) this.scene.background.copy(sky);
      const fog = this.scene.fog as THREE.Fog | null;
      if (fog) fog.color.copy(sky);
    }
    if (this.hemiLight) this.hemiLight.intensity = 0.25 + dl * 0.7;
    if (this.sunLight) {
      this.sunLight.intensity = 0.15 + dl * 0.95;
      this.sunLight.color.set(el < 0.12 && el > -0.1 ? "#ffb37a" : "#fff2d8");
    }
    // Weather: clear spells and rain spells alternate in the open world.
    if (this.mode === "survival" || this.mode === "sky") {
      this.weatherT -= dt;
      if (this.weatherT <= 0) {
        this.raining = !this.raining && Math.random() < (this.effects.stormy ? 0.85 : 0.55);
        this.weatherT = this.raining ? 50 + Math.random() * 70 : (this.effects.stormy ? 60 : 140) + Math.random() * 180;
        if (this.raining) this.setMessage("Rain is falling…");
      }
    }
    this.updateRain(dt);
    // Monsters rise at night and burn away at dawn (Minecraft rules).
    if ((this.mode === "survival" || this.mode === "sky") && !this.creative) {
      if (this.isNight()) {
        this.mobSpawnT -= dt;
        if (this.mobSpawnT <= 0) {
          this.mobSpawnT = this.effects.mobStorm ? 1.4 : 4;
          const alive = this.bots.filter((b) => b.alive && b.mob).length;
          const cap = this.effects.mobStorm ? 10 : 5;
          if (alive < cap && !this.finishedFlag && !this.deadFlag) this.spawnNightMob();
        }
      } else if (this.sunEl() > 0.18) {
        for (const b of this.bots) {
          if (b.alive && b.mob) {
            b.alive = false;
            this.scene.remove(b.group);
            this.burst(b.pos.clone().setY(b.pos.y + 1), 0xffa03c, 10);
          }
        }
      }
    }
    // Crop + sapling growth on a slow tick around the player.
    this.growT -= dt;
    if (this.growT <= 0) {
      this.growT = 5;
      this.growTick();
    }
    // Fishing: the bite moment, then a short window to reel in.
    if (this.fishBiteAt > 0) {
      if (this.fishWindowUntil < 0 && this.elapsed >= this.fishBiteAt) {
        this.fishWindowUntil = this.elapsed + 1.6;
        this.setMessage("Something's biting! Use the rod to reel in!");
        this.sfx.ensure(); this.sfx.splash();
        const at = this.pos.clone(); at.y += 1;
        this.burst(at, 0xdff2ff, 8);
      } else if (this.fishWindowUntil > 0 && this.elapsed > this.fishWindowUntil) {
        this.fishBiteAt = -1; this.fishWindowUntil = -1;
        this.setMessage("It got away…");
      }
    }
  }

  /** Rain: a recycled sheet of drops falling around the camera. */
  private updateRain(dt: number) {
    if (!this.raining || this.preview) {
      if (this.rainPoints) this.rainPoints.visible = false;
      return;
    }
    if (!this.rainPoints) {
      const n = 260;
      const pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        pos[i * 3] = (Math.random() - 0.5) * 34;
        pos[i * 3 + 1] = Math.random() * 18;
        pos[i * 3 + 2] = (Math.random() - 0.5) * 34;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      this.rainPoints = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xa8cdea, size: 0.16, transparent: true, opacity: 0.75 }));
      this.scene.add(this.rainPoints);
    }
    this.rainPoints.visible = !this.underwaterNow;
    this.rainPoints.position.set(this.camera.position.x, this.camera.position.y - 9, this.camera.position.z);
    const attr = this.rainPoints.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < attr.count; i++) {
      let y = attr.getY(i) - dt * 16;
      if (y < 0) y += 18;
      attr.setY(i, y);
    }
    attr.needsUpdate = true;
  }

  /** One growth tick: wheat ripens stage by stage, saplings become trees. */
  private growTick() {
    if (this.creative || this.finishedFlag) return;
    const px = Math.floor(this.pos.x), py = Math.floor(this.pos.y), pz = Math.floor(this.pos.z);
    const R = 11;
    for (let i = 0; i < 26; i++) {
      const x = px + Math.floor((Math.random() - 0.5) * R * 2);
      const z = pz + Math.floor((Math.random() - 0.5) * R * 2);
      const y = py + Math.floor((Math.random() - 0.5) * 10);
      const id = this.world.get(x, y, z);
      const growChance = (this.raining ? 0.55 : 0.34) * (this.effects.fastGrowth ? 2 : 1) * (this.effects.cropBonus ? 1.4 : 1);
      const stageMatch = id.match(/^(crop|carrot|potato|beet|corn)_([0-2])$/);
      const stemMatch = id.match(/^(melon_stem|pumpkin_stem)_([0-1])$/);
      if (stageMatch && Math.random() < growChance) {
        this.setBlock(x, y, z, `${stageMatch[1]}_${Number(stageMatch[2]) + 1}`, false);
      } else if (stemMatch && Math.random() < growChance) {
        this.setBlock(x, y, z, `${stemMatch[1]}_${Number(stemMatch[2]) + 1}`, false);
      } else if ((id === "melon_stem_2" || id === "pumpkin_stem_2") && Math.random() < 0.3) {
        // A mature stem grows its fruit on a free neighbouring dirt/grass cell.
        const fruit = id === "melon_stem_2" ? "melon_block" : "pumpkin";
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const below = this.world.get(x + dx, y - 1, z + dz);
          if (!this.world.get(x + dx, y, z + dz) && (below === "dirt" || below === "grass" || below === "farmland")) {
            this.setBlock(x + dx, y, z + dz, fruit, false);
            break;
          }
        }
      } else if (id === "sugar_cane" && Math.random() < 0.3) {
        // Cane grows upward to three tall while its base stays put.
        let top = y;
        while (this.world.get(x, top + 1, z) === "sugar_cane") top++;
        let height = 1;
        while (this.world.get(x, y - height, z) === "sugar_cane") height++;
        if (top - y + height <= 2 && !this.world.get(x, top + 1, z)) this.setBlock(x, top + 1, z, "sugar_cane", false);
      } else if (id === "cactus" && Math.random() < 0.25) {
        let top = y;
        while (this.world.get(x, top + 1, z) === "cactus") top++;
        let height = 1;
        while (this.world.get(x, y - height, z) === "cactus") height++;
        if (top - y + height <= 2 && !this.world.get(x, top + 1, z)) this.setBlock(x, top + 1, z, "cactus", false);
      } else if (id === "oak_sapling" && Math.random() < 0.16 * (this.effects.fastGrowth ? 2 : 1)) {
        this.growTree(x, y, z);
      }
    }
  }
  private growTree(x: number, y: number, z: number) {
    if (this.world.get(x, y - 1, z) !== "grass" && this.world.get(x, y - 1, z) !== "dirt") return;
    const h = 4 + Math.floor(Math.random() * 2);
    for (let dy = h - 1; dy <= h + 1; dy++) {
      const r = dy === h + 1 ? 1 : 2;
      for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
        if (dx === 0 && dz === 0 && dy <= h) continue;
        if (Math.abs(dx) === r && Math.abs(dz) === r && Math.random() < 0.5) continue;
        const cx = x + dx, cy = y + dy, cz = z + dz;
        if (!this.world.get(cx, cy, cz)) this.setBlock(cx, cy, cz, "oak_leaves", false);
      }
    }
    for (let i = 0; i <= h; i++) this.setBlock(x, y + i, z, "oak_log", false);
    this.setMessage("A sapling grew into an oak tree!");
  }

  // ---------- experience ----------
  /** Total XP points needed to *reach* a level (Minecraft-like curve). */
  private static xpForLevel(level: number): number {
    return level <= 0 ? 0 : level * level + 6 * level;
  }
  private xpLevel(): number {
    let l = 0;
    while (Engine.xpForLevel(l + 1) <= this.xpTotal) l++;
    return l;
  }
  private spendXpLevels(levels: number) {
    // Remove whole levels' worth of XP (anvil costs).
    for (let i = 0; i < levels; i++) {
      const lvl = this.xpLevel();
      if (lvl <= 0) break;
      this.xpTotal = Engine.xpForLevel(lvl - 1);
    }
  }
  private gainXp(n: number) {
    if (n <= 0 || this.creative) return;
    if (this.effects.xpMul) n = Math.round(n * this.effects.xpMul);
    const before = this.xpLevel();
    this.xpTotal += n;
    const now = this.xpLevel();
    if (now > before) {
      this.setMessage(`Level up! You are now level ${now}.`);
      this.sfx.checkpoint();
    }
    this.pushHud();
  }

  // ---------- tool durability + enchanting ----------
  private enchantOf(id: string, kind: string): number {
    return this.enchants.get(id)?.[kind] ?? 0;
  }
  /** Wear the held tool/weapon down by one use; it breaks at zero. */
  private useTool(id: string) {
    if (this.creative || !id) return;
    const max = toolDurability(ITEM_MAP.get(id));
    if (max <= 0) return;
    const unb = this.enchantOf(id, "unbreaking");
    if (unb > 0 && Math.random() < unb / (unb + 1)) return; // Unbreaking saves the use
    const left = (this.durability.get(id) ?? max) - 1;
    if (left <= 0) {
      this.durability.delete(id);
      this.counts[id] = Math.max(0, (this.counts[id] ?? 0) - 1);
      this.setMessage(`Your ${itemName(id)} broke!`);
      this.sfx.lose();
      if ((this.counts[id] ?? 0) <= 0) {
        this.hotbar = this.hotbar.map((h) => (h === id ? "" : h));
        this.enchants.delete(id);
      } else {
        this.durability.set(id, max);
      }
    } else {
      this.durability.set(id, left);
      if (left === Math.floor(max * 0.15)) this.setMessage(`Your ${itemName(id)} is nearly broken!`);
    }
    this.pushHud();
  }
  /** Enchanting-table data for the UI. */
  enchantInfo(): { held: string; heldName: string; lapis: number; level: number; enchants: Record<string, number>; bookshelves: number } {
    const held = this.heldId();
    let shelves = 0;
    const px = Math.floor(this.pos.x), py = Math.floor(this.pos.y), pz = Math.floor(this.pos.z);
    for (let x = px - 2; x <= px + 2; x++) for (let y = py - 1; y <= py + 1; y++) for (let z = pz - 2; z <= pz + 2; z++) {
      if (this.world.get(x, y, z) === "bookshelf") shelves++;
    }
    return {
      held, heldName: held ? itemName(held) : "",
      lapis: this.counts["lapis"] ?? 0,
      level: this.xpLevel(),
      enchants: { ...(this.enchants.get(held) ?? {}) },
      bookshelves: shelves,
    };
  }
  /** Apply one enchant level to the held tool/weapon. Costs lapis + XP
   * levels; nearby bookshelves raise the level cap (3, or 5 with 5+). */
  enchantHeld(kind: "efficiency" | "sharpness" | "unbreaking" | "fortune"): boolean {
    const held = this.heldId();
    const item = this.heldItem();
    if (!held || !item) { this.setMessage("Hold a tool or weapon to enchant it."); return false; }
    const okKind = kind === "sharpness"
      ? item.kind === "sword" || item.kind === "axe"
      : kind === "fortune" || kind === "efficiency"
        ? item.kind === "pickaxe" || item.kind === "axe" || item.kind === "shovel"
        : toolDurability(item) > 0;
    if (!okKind) { this.setMessage(`${item.name} can't take ${kind}.`); this.pushHud(); return false; }
    const cur = this.enchantOf(held, kind);
    const cap = this.enchantInfo().bookshelves >= 5 ? 5 : 3;
    if (cur >= cap) { this.setMessage(`${kind} is already at its max level here — more bookshelves raise the cap.`); this.pushHud(); return false; }
    const cost = cur + 1;
    if ((this.counts["lapis"] ?? 0) < cost) { this.setMessage(`You need ${cost} lapis lazuli.`); this.pushHud(); return false; }
    if (this.xpLevel() < cost) { this.setMessage(`You need ${cost} XP level${cost > 1 ? "s" : ""} — fight mobs and mine ores.`); this.pushHud(); return false; }
    this.counts["lapis"] = (this.counts["lapis"] ?? 0) - cost;
    // Spend exactly `cost` levels, keeping progress within the level.
    const oldLevel = this.xpLevel();
    const within = this.xpTotal - Engine.xpForLevel(oldLevel);
    this.xpTotal = Engine.xpForLevel(Math.max(0, oldLevel - cost)) + within;
    const map = { ...(this.enchants.get(held) ?? {}) };
    map[kind] = cost;
    this.enchants.set(held, map);
    this.setMessage(`${item.name} enchanted: ${kind} ${cost}!`);
    this.sfx.checkpoint();
    this.pushHud();
    return true;
  }

  /** The block id at a chest-storage key ("x,y,z"), or "" for shared
   * stashes ("linked" / "ender") and backpacks — used to title the
   * storage panel (Hopper, Dispenser, Barrel…). */
  blockIdAt(key: string): string {
    const parts = key.split(",").map(Number);
    if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return "";
    return this.world.get(parts[0]!, parts[1]!, parts[2]!);
  }
  // ---------- chest storage ----------
  chestContents(key: string): Record<string, number> {
    return { ...(this.chests.get(key) ?? {}) };
  }
  depositChest(key: string, id: string): boolean {
    if ((this.counts[id] ?? 0) <= 0) return false;
    this.counts[id] = (this.counts[id] ?? 0) - 1;
    const c = { ...(this.chests.get(key) ?? {}) };
    c[id] = (c[id] ?? 0) + 1;
    this.chests.set(key, c);
    this.events.onChestChange(key, { ...c });
    this.sfx.place();
    this.pushHud();
    return true;
  }
  withdrawChest(key: string, id: string): boolean {
    const c = { ...(this.chests.get(key) ?? {}) };
    if ((c[id] ?? 0) <= 0) return false;
    c[id] = (c[id] ?? 0) - 1;
    if (c[id]! <= 0) delete c[id];
    this.chests.set(key, c);
    this.events.onChestChange(key, { ...c });
    this.addItem(id, 1);
    if (!this.hotbar.includes(id)) {
      const empty = this.hotbar.indexOf("");
      if (empty >= 0) this.hotbar[empty] = id;
    }
    this.sfx.pop();
    this.pushHud();
    return true;
  }

  // ---------- furnace: real smelting ----------
  /** Smeltable inputs → outputs, derived from the smelt recipes (the
   * non-coal ingredient is the input; coal is the fuel). */
  private static smeltMap(): Record<string, string> {
    const map: Record<string, string> = {};
    for (const r of RECIPES) {
      if (!SMELT_IDS.has(r.id)) continue;
      const input = Object.keys(r.needs).find((id) => id !== "coal");
      if (input) map[input] = r.out;
    }
    return map;
  }
  private static SMELT_TIME = 4; // seconds per item
  private static COAL_BURN = 32; // one coal smelts 8 items
  furnaceState(key: string): FurnaceState {
    return { ...(this.furnaces.get(key) ?? { inputId: "", inputCount: 0, fuel: 0, burnLeft: 0, progress: 0, outputId: "", outputCount: 0 }) };
  }
  /** The furnace-family block at a key: "furnace" | "blast" | "smoker". */
  furnaceKind(key: string): string {
    const [x, y, z] = key.split(",").map(Number) as [number, number, number];
    const id = this.world.get(x, y, z);
    return id === "blast_furnace" ? "blast" : id === "smoker" ? "smoker" : "furnace";
  }
  /** Which backpack items this furnace can smelt right now. Blast furnaces
   * take ores only (twice as fast); smokers take food only (twice as fast). */
  smeltableInputs(key?: string): string[] {
    const kind = key ? this.furnaceKind(key) : "furnace";
    return Object.keys(Engine.smeltMap()).filter((id) => {
      if ((this.counts[id] ?? 0) <= 0) return false;
      if (kind === "blast") return BLAST_INPUTS.has(id);
      if (kind === "smoker") return SMOKER_INPUTS.has(id);
      return true;
    });
  }
  furnaceAddInput(key: string, id: string): boolean {
    const out = Engine.smeltMap()[id];
    if (!out || (this.counts[id] ?? 0) <= 0) return false;
    const kind = this.furnaceKind(key);
    if (kind === "blast" && !BLAST_INPUTS.has(id)) return false;
    if (kind === "smoker" && !SMOKER_INPUTS.has(id)) return false;
    const f = this.furnaceState(key);
    if (f.inputCount > 0 && f.inputId !== id) return false;
    if (f.outputCount > 0 && f.outputId !== out) return false;
    this.counts[id] = (this.counts[id] ?? 0) - 1;
    f.inputId = id; f.inputCount += 1;
    this.furnaces.set(key, f);
    this.sfx.place();
    this.pushHud();
    return true;
  }
  furnaceTakeInput(key: string): boolean {
    const f = this.furnaceState(key);
    if (f.inputCount <= 0) return false;
    this.addItem(f.inputId, f.inputCount);
    f.inputCount = 0; f.inputId = ""; f.progress = 0;
    this.furnaces.set(key, f);
    this.sfx.pop();
    this.pushHud();
    return true;
  }
  furnaceAddFuel(key: string): boolean {
    if ((this.counts["coal"] ?? 0) <= 0) return false;
    const f = this.furnaceState(key);
    this.counts["coal"] = (this.counts["coal"] ?? 0) - 1;
    f.fuel += 1;
    this.furnaces.set(key, f);
    this.sfx.place();
    this.pushHud();
    return true;
  }
  furnaceTakeOutput(key: string): boolean {
    const f = this.furnaceState(key);
    if (f.outputCount <= 0) return false;
    this.addItem(f.outputId, f.outputCount);
    if (!this.hotbar.includes(f.outputId)) {
      const empty = this.hotbar.indexOf("");
      if (empty >= 0) this.hotbar[empty] = f.outputId;
    }
    // XP is earned when you collect the smelted goods, like Minecraft.
    this.gainXp(f.outputCount);
    this.activity("smelt", f.outputId, f.outputCount);
    this.setMessage(`Collected ${f.outputCount}× ${itemName(f.outputId)} from the furnace!`);
    f.outputCount = 0; f.outputId = "";
    this.furnaces.set(key, f);
    this.sfx.pop();
    this.pushHud();
    return true;
  }
  private updateFurnaces(dt: number) {
    if (this.furnaces.size === 0) return;
    const map = Engine.smeltMap();
    for (const [key, f] of this.furnaces) {
      if (f.inputCount <= 0) { f.progress = 0; continue; }
      const out = map[f.inputId];
      if (!out) { f.inputCount = 0; f.inputId = ""; continue; }
      if (f.burnLeft <= 0) {
        if (f.fuel > 0) { f.fuel -= 1; f.burnLeft = Engine.COAL_BURN; }
        else { f.progress = Math.max(0, f.progress - dt * 0.25); continue; } // no fuel: progress cools
      }
      f.burnLeft = Math.max(0, f.burnLeft - dt);
      const kind = this.furnaceKind(key);
      f.progress += dt / (kind === "furnace" ? Engine.SMELT_TIME : Engine.SMELT_TIME / 2);
      if (f.progress >= 1) {
        f.progress = 0;
        f.inputCount -= 1;
        if (f.inputCount <= 0) f.inputId = "";
        f.outputId = out;
        f.outputCount += 1;
        this.furnaces.set(key, f);
        this.pushHud();
      }
    }
  }

  // ---------- redstone ----------
  private static RS_IDS = new Set(["redstone_dust", "redstone_torch", "lever", "lever_on", "redstone_lamp", "redstone_lamp_on", "piston", "sticky_piston", "piston_head", "door", "fence_gate", "tnt",
    "tnt_big", "tnt_fire", "tnt_water", "tnt_cluster", "tnt_arrow", "stone_button", "stone_button_on", "pressure_plate", "pressure_plate_on",
    "repeater", "repeater_on", "comparator", "observer", "observer_on", "solar_panel", "dispenser", "dropper", "note_block", "hopper"]);
  /** Is this cell receiving redstone power? Sources: a switched-on lever
   * or a redstone torch next door, or powered dust within signal range. */
  private isPowered(x: number, y: number, z: number): boolean {
    return this.poweredDepth(x, y, z, 0);
  }
  private poweredDepth(x: number, y: number, z: number, depth: number): boolean {
    const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const;
    // Comparators conduct: powered when the cell behind them is powered.
    if (depth < 2) {
      const faceDirs = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]] as const;
      for (const [dx, dy, dz] of dirs) {
        const nx = x + dx, ny = y + dy, nz = z + dz;
        if (this.world.get(nx, ny, nz) === "comparator") {
          const o = (this.orient.get(`${nx},${ny},${nz}`) ?? 0) & 3;
          const f = faceDirs[o]!;
          if (nx + f[0] !== x || nz + f[2] !== z) continue; // only the output side conducts
          if (this.poweredDepth(nx - f[0]!, ny, nz - f[2]!, depth + 1)) return true;
        }
      }
    }
    const isSource = (id: string) => id === "lever_on" || id === "redstone_torch" || id === "stone_button_on"
      || id === "pressure_plate_on" || id === "repeater_on" || id === "observer_on"
      || (id === "solar_panel" && this.dayCycleActive() && this.daylight() > 0.55);
    for (const [dx, dy, dz] of dirs) {
      const id = this.world.get(x + dx, y + dy, z + dz);
      if (isSource(id)) return true;
    }
    // Dust network: BFS from any source-adjacent dust, signal fades 1/step.
    const seen = new Map<string, number>();
    const queue: [number, number, number, number][] = [];
    for (const [dx, dy, dz] of dirs) {
      const nx = x + dx, ny = y + dy, nz = z + dz;
      if (this.world.get(nx, ny, nz) === "redstone_dust") queue.push([nx, ny, nz, 0]);
    }
    while (queue.length) {
      const [cx, cy, cz, steps] = queue.shift()!;
      if (steps > 14) continue;
      const key = `${cx},${cy},${cz}`;
      if ((seen.get(key) ?? Infinity) <= steps) continue;
      seen.set(key, steps);
      for (const [dx, dy, dz] of dirs) {
        const id = this.world.get(cx + dx, cy + dy, cz + dz);
        if (isSource(id)) return true;
        if (id === "redstone_dust") queue.push([cx + dx, cy + dy, cz + dz, steps + 1]);
      }
    }
    return false;
  }
  /** Re-evaluate lamps, doors and pistons around a changed redstone cell. */
  private refreshRedstone(cx: number, cy: number, cz: number) {
    if (this.rsBusy) return;
    this.rsBusy = true;
    try {
      const R = 16;
      for (let x = cx - R; x <= cx + R; x++) for (let y = Math.max(0, cy - 4); y <= cy + 4; y++) for (let z = cz - R; z <= cz + R; z++) {
        const id = this.world.get(x, y, z);
        if (!id) continue;
        if (id === "redstone_lamp" || id === "redstone_lamp_on") {
          const want = this.isPowered(x, y, z) ? "redstone_lamp_on" : "redstone_lamp";
          if (want !== id) this.setBlock(x, y, z, want, false);
        } else if (id === "door" || id === "fence_gate") {
          const key = `${x},${y},${z}`;
          const cur = this.orient.get(key) ?? 0;
          const want = (cur & 3) + (this.isPowered(x, y, z) ? 4 : 0);
          if (want !== cur) { this.orient.set(key, want); this.rebuildAt(x, z); }
        } else if (id === "piston" || id === "sticky_piston") {
          this.updatePiston(x, y, z);
        } else if (id === "repeater" || id === "repeater_on" || id === "comparator") {
          // Repeaters/comparators light up and re-emit power while fed.
          const fed = this.isPowered(x, y, z);
          if (id === "comparator") { /* comparator stays visual; it conducts like a repeater here */ }
          else {
            const want = fed ? "repeater_on" : "repeater";
            if (want !== id) this.setBlock(x, y, z, want, false);
          }
        } else if (id === "dispenser" || id === "dropper" || id === "note_block") {
          const key = `${x},${y},${z}`;
          const powered = this.isPowered(x, y, z);
          const was = this.dispenserWasOn.get(key) ?? false;
          if (powered && !was) {
            if (id === "note_block") {
              this.sfx.noteBlock(Math.abs(x * 3 + z * 5) % 15);
              this.burst(new THREE.Vector3(x + 0.5, y + 1.2, z + 0.5), 0xa55eea, 4, { rise: true });
            } else this.fireDispenser(x, y, z, id === "dropper");
          }
          this.dispenserWasOn.set(key, powered);
        } else if ((id === "tnt" || id.startsWith("tnt_")) && this.isPowered(x, y, z)) {
          this.setBlock(x, y, z, "", false);
          this.explodeTnt(x, y, z, id);
        }
      }
    } finally {
      this.rsBusy = false;
    }
  }
  /** Dispensers shoot arrows (or spit items out); droppers just drop. */
  private fireDispenser(x: number, y: number, z: number, isDropper: boolean) {
    const key = `${x},${y},${z}`;
    const contents = this.chests.get(key) ?? {};
    const itemId = Object.keys(contents).find((k) => (contents[k] ?? 0) > 0);
    if (!itemId) return;
    contents[itemId] = (contents[itemId] ?? 0) - 1;
    this.chests.set(key, { ...contents });
    this.events.onChestChange(key, { ...contents });
    const orient = this.orient.get(key) ?? 0;
    const dir = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]][orient & 3]!;
    const start = new THREE.Vector3(x + 0.5 + dir[0]!, y + 0.6, z + 0.5 + dir[2]!);
    if (!isDropper && itemId === "arrow") {
      const vel = new THREE.Vector3(dir[0]! * 20, 1.5, dir[2]! * 20);
      this.spawnArrow(start, vel);
      this.sfx.shoot();
    } else {
      this.spawnDrop(itemId, 1, start);
      this.sfx.pop();
    }
  }
  private updatePiston(x: number, y: number, z: number) {
    const key = `${x},${y},${z}`;
    const sticky = this.world.get(x, y, z) === "sticky_piston";
    const orient = this.orient.get(key) ?? 0;
    const dir = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]][orient & 3]!;
    const fx = x + dir[0]!, fy = y + dir[1]!, fz = z + dir[2]!;
    const extended = this.pistonState.get(key) ?? false;
    const powered = this.isPowered(x, y, z);
    if (powered && !extended) {
      // Push a short chain (1 block normally, up to 3 with the piston-plus mod).
      const maxPush = this.effects.pistonPlus ? 3 : 1;
      const chain: [number, number, number][] = [];
      let cx = fx, cy = fy, cz = fz;
      let blocked = false;
      for (let i = 0; i < maxPush; i++) {
        const cell = this.world.get(cx, cy, cz);
        if (!cell) break;
        if (cell === "bedrock" || cell === "piston" || cell === "sticky_piston" || cell === "piston_head" || cell === "water") { blocked = true; break; }
        chain.push([cx, cy, cz]);
        cx += dir[0]!; cy += dir[1]!; cz += dir[2]!;
      }
      const beyond = this.world.get(cx, cy, cz);
      if (!blocked && chain.length > 0 && (!beyond || beyond === "water")) {
        for (let i = chain.length - 1; i >= 0; i--) {
          const [px, py, pz] = chain[i]!;
          this.setBlock(px + dir[0]!, py + dir[1]!, pz + dir[2]!, this.world.get(px, py, pz), false);
          this.setBlock(px, py, pz, "", false);
        }
      }
      if (!blocked) {
        this.orient.set(`${fx},${fy},${fz}`, orient & 3);
        this.setBlock(fx, fy, fz, "piston_head", false);
        this.pistonState.set(key, true);
        this.sfx.place();
      }
    } else if (!powered && extended) {
      if (this.world.get(fx, fy, fz) === "piston_head") this.setBlock(fx, fy, fz, "", false);
      // Sticky pistons pull the block in front of the head back with them.
      if (sticky) {
        const bx = fx + dir[0]!, by = fy + dir[1]!, bz = fz + dir[2]!;
        const pulled = this.world.get(bx, by, bz);
        if (pulled && pulled !== "bedrock" && pulled !== "water" && pulled !== "piston_head") {
          this.setBlock(fx, fy, fz, pulled, false);
          this.setBlock(bx, by, bz, "", false);
        }
      }
      this.pistonState.set(key, false);
    }
  }
  /** TNT / creeper explosion: clears a sphere (never bedrock), hurts by distance. */
  private explode(x: number, y: number, z: number, radius: number, damage: number) {
    const cx = x + 0.5, cy = y + 0.5, cz = z + 0.5;
    for (let bx = Math.floor(cx - radius); bx <= cx + radius; bx++)
      for (let by = Math.floor(cy - radius); by <= cy + radius; by++)
        for (let bz = Math.floor(cz - radius); bz <= cz + radius; bz++) {
          const d = Math.hypot(bx + 0.5 - cx, by + 0.5 - cy, bz + 0.5 - cz);
          if (d > radius) continue;
          const id = this.world.get(bx, by, bz);
          if (id && id !== "bedrock" && id !== "water") this.setBlock(bx, by, bz, "", false);
        }
    const dp = Math.hypot(this.pos.x - cx, this.pos.y + 1 - cy, this.pos.z - cz);
    if (dp < radius + 2.5) this.damagePlayer(Math.max(1, Math.round(damage * (1 - dp / (radius + 3)))), new THREE.Vector3(cx, cy, cz));
    for (const b of this.bots) {
      if (!b.alive) continue;
      const db = Math.hypot(b.pos.x - cx, b.pos.y + 1 - cy, b.pos.z - cz);
      if (db < radius + 1.5) this.damageBot(b, damage);
    }
    this.burst(new THREE.Vector3(cx, cy, cz), 0xff8a3c, 30);
    this.burst(new THREE.Vector3(cx, cy, cz), 0x5a5a5a, 18);
    this.sfx.breakBlock();
    this.pushHud();
  }

  /** Spawn one night monster on the surface, a fair distance away. */
  private spawnNightMob() {
    if (this.effects.peaceful) return;
    const a = Math.random() * Math.PI * 2;
    const dist = 16 + Math.random() * 10;
    const x = Math.floor(this.pos.x + Math.cos(a) * dist);
    const z = Math.floor(this.pos.z + Math.sin(a) * dist);
    // Drowned rise from nearby water instead of dry land.
    if (Math.random() < 0.1) {
      for (let y = this.world.sy - 1; y > 2; y--) {
        if (this.world.get(x, y, z) === "water") {
          this.spawnNightMobAt("drowned", new THREE.Vector3(x + 0.5, y + 0.3, z + 0.5));
          return;
        }
      }
      return;
    }
    let y = this.world.sy - 1;
    while (y > 1 && !this.world.isSolid(x, y, z)) y--;
    if (y <= 1 || this.world.get(x, y, z) === "water") return;
    if (this.world.get(x, y + 1, z) || this.world.get(x, y + 2, z)) return;
    const at = new THREE.Vector3(x + 0.5, y + 1.01, z + 0.5);
    const groundId = this.world.get(x, y, z);
    const roll = Math.random();
    let type: NonNullable<Bot["mob"]> = "zombie";
    if (groundId === "sand" && roll < 0.3) type = "husk";
    else if (groundId === "snow" && roll < 0.3) type = "stray";
    else if (roll < 0.3) type = "zombie";
    else if (roll < 0.52) type = "skeleton";
    else if (roll < 0.72) type = "spider";
    else if (roll < 0.84) type = "creeper";
    else if (roll < 0.89) type = "enderman";
    else if (roll < 0.94) type = "slime";
    else if (roll < 0.97) type = "witch";
    else type = "pillager";
    this.spawnNightMobAt(type, at);
  }

  /** Keep the visible sun (or moon, at night) parked just inside the
   * camera's far plane, travelling across the sky with the day cycle. */
  private placeSun() {
    if (!this.sunDisc) return;
    let dir: THREE.Vector3;
    if (this.dayCycleActive()) {
      const th = this.dayT * Math.PI * 2;
      dir = new THREE.Vector3(Math.cos(th) * 0.55, Math.sin(th), 0.38).normalize();
      const night = this.sunEl() < 0;
      (this.sunDisc.material as THREE.MeshBasicMaterial).color.set(night ? "#dfe8ff" : "#fff6c9");
      (this.sunGlow.material as THREE.MeshBasicMaterial).color.set(night ? "#aebfe8" : "#ffeeb0");
      (this.sunGlow.material as THREE.MeshBasicMaterial).opacity = night ? 0.12 : 0.28;
    } else {
      dir = new THREE.Vector3(40, 80, 25).normalize();
    }
    const dist = this.camera.far * 0.8;
    this.sunDisc.position.copy(this.camera.position).addScaledVector(dir, dist);
    this.sunDisc.lookAt(this.camera.position);
    this.sunGlow.position.copy(this.sunDisc.position);
    this.sunGlow.lookAt(this.camera.position);
    const uw = this.underwaterNow;
    this.sunDisc.visible = !uw;
    this.sunGlow.visible = !uw;
  }

  private objectiveText(): { objective: string; stat: string } {
    const xyz = `XYZ ${Math.floor(this.pos.x)} / ${Math.floor(this.pos.y)} / ${Math.floor(this.pos.z)}`;
    const cfg = this.custom?.config;
    if (cfg) {
      let objective = "Explore and have fun!";
      switch (cfg.winCondition) {
        case "vault": objective = "Find the diamond goal block on its gold pillar and break it."; break;
        case "collect": objective = `Collect ${cfg.goalCount} × ${itemName(cfg.goalItem)}.`; break;
        case "waves": objective = `Survive ${cfg.goalCount} waves of bots.`; break;
        case "finish": objective = "Reach the diamond finish pad. Gold pads are checkpoints."; break;
        case "last_standing": objective = "Break the snow out from under the bots. Don't fall!"; break;
        case "sandbox": objective = "Sandbox: build and explore freely."; break;
      }
      const bits: string[] = [];
      if (cfg.winCondition === "collect") bits.push(`Collected ${Math.min(this.goalCollected, cfg.goalCount)}/${cfg.goalCount}`);
      if (cfg.winCondition === "waves" && this.mode === "arena") bits.push(`Wave ${this.wave}/${cfg.goalCount}`);
      if (cfg.winCondition === "finish" && this.mode === "parkour") {
        bits.push(this.parkourStart < 0 ? "Move to start the timer" : `Time ${(this.parkourTime / 1000).toFixed(1)}s`);
      }
      if (cfg.timerSec > 0 && this.timeLeft >= 0) {
        const s = Math.ceil(this.timeLeft);
        bits.push(`Time left ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`);
      }
      bits.push(xyz);
      return { objective, stat: bits.join(" · ") };
    }
    switch (this.mode) {
      case "survival": {
        const dm = this.effects.deathMarker && this.deathPos
          ? ` · Death marker: ${Math.floor(this.deathPos[0])} / ${Math.floor(this.deathPos[2])} (go back for your pride)`
          : "";
        return { objective: "Survive and build: gather, craft, and dig deep for diamonds.", stat: xyz + dm };
      }
      case "creative":
        return { objective: "Creative: unlimited blocks, flight is on. Build anything.", stat: xyz };
      case "sky":
        return { objective: "Reach the far vault island and break its diamond block.", stat: `Diamond blocks claimed: ${this.skyDiamonds} · ${xyz}` };
      case "parkour": {
        const cps = (this.meta.checkpoints as unknown[]).length;
        return {
          objective: "Reach the diamond finish pad. Gold pads are checkpoints.",
          stat: this.parkourStart < 0 ? "Move to start the timer" : `Time ${(this.parkourTime / 1000).toFixed(1)}s · Checkpoint ${this.checkpointIdx + 1}/${cps + 1}`,
        };
      }
      case "spleef": {
        const left = this.bots.filter((b) => b.alive && b.kind === "bot").length;
        return { objective: "Break the snow out from under the bots. Don't fall!", stat: `Bots still standing: ${left} · ${xyz}` };
      }
      case "arena": {
        const left = this.bots.filter((b) => b.alive && b.kind === "bot").length;
        return {
          objective: "Survive the waves. Clear every bot to advance.",
          stat: this.wave === 0 ? `Get ready… · ${xyz}` : `Wave ${this.wave} · Bots left: ${left} · ${xyz}`,
        };
      }
      case "bedwars":
      case "eggwars": {
        const teams = this.meta.teams as BedwarsTeam[];
        const noun = this.teamNoun;
        if (this.bwPhase !== "playing") {
          return {
            objective: "Public Bed Wars lobby — the match starts when all 16 players are in.",
            stat: `Players ${this.bwNames.length}/16 · ${xyz}`,
          };
        }
        const beds = teams.map((t, i) => `${t.name} ${this.bwEliminated[i] ? "OUT" : this.bwBedAlive[i] ? `${noun} ✓` : `${noun} ✗`}`).join(" · ");
        return {
          objective: this.bwBedAlive[0]
            ? `Protect the Red ${noun}! Bridge out, gather diamonds, break enemy ${noun}s.`
            : `Your ${noun} is gone — one life left! Eliminate the other teams.`,
          stat: `${beds} · ${xyz}`,
        };
      }
      case "bridgeduels": {
        return {
          objective: "Stand on the rival's gold goal pad to score. First to 3 goals wins.",
          stat: `You ${this.bdScoreYou} — Rival ${this.bdScoreBot} · ${xyz}`,
        };
      }
      case "oneblock": {
        const tier = Math.floor(this.obCount / 25) + 1;
        return {
          objective: "Mine the block — it always comes back as something new. Grow your island!",
          stat: `Blocks mined: ${this.obCount} · Phase ${tier} · Loot chest at ${this.obNextChestAt} · ${xyz}`,
        };
      }
    }
  }

  private bwHud(): BedwarsHud | null {
    if (!this.teamBattle) return null;
    const teams = this.meta.teams as BedwarsTeam[];
    return {
      phase: this.bwPhase,
      joined: this.bwNames.length,
      needed: 16,
      names: [...this.bwNames],
      countdown: Math.max(0, Math.ceil(this.bwCountdown)),
      teams: teams.map((t, i) => ({
        name: t.name, color: t.color,
        bedAlive: this.bwBedAlive[i]!,
        standing: this.bots.filter((b) => b.kind === "bot" && b.teamIdx === i && (b.alive || (b.respawnAt ?? 0) > 0)).length + (i === 0 && !this.bwPlayerOut ? 1 : 0),
        eliminated: this.bwEliminated[i]!,
        you: i === 0,
      })),
      yourBedAlive: this.bwBedAlive[0]!,
      respawnIn: Math.max(0, Math.ceil(this.bwRespawnIn)),
    };
  }

  private pruneEmptyInventory() {
    for (const [id, count] of Object.entries(this.counts)) {
      if (!Number.isFinite(count) || count <= 0) delete this.counts[id];
    }
    if (this.creative) return;
    for (let i = 0; i < this.hotbar.length; i++) {
      const id = this.hotbar[i];
      if (id && (this.counts[id] ?? 0) <= 0) this.hotbar[i] = "";
    }
  }

  private pushHud() {
    this.pruneEmptyInventory();
    const { objective, stat } = this.objectiveText();
    this.events.onHud({
      health: this.health,
      hunger: this.hunger,
      selected: this.selected,
      hotbar: [...this.hotbar],
      counts: { ...this.counts },
      armorSlots: { ...this.armorSlots },
      creative: this.creative,
      flying: this.flying,
      locked: this.locked,
      dragLook: this.dragLook,
      mineProgress: this.mineProgress,
      mineHint: this.mineHint,
      everHad: [...new Set([...this.everHadSet, ...Object.entries(this.counts).filter(([, n]) => n > 0).map(([id]) => id), ...this.hotbar.filter(Boolean)])],
      message: this.messageT > 0 ? this.message : "",
      objective,
      stat,
      finished: this.finishedFlag,
      finishTitle: this.finishTitle,
      finishDetail: this.finishDetail,
      dead: this.deadFlag,
      crouching: this.crouching,
      bedwars: this.bwHud(),
      xpLevel: this.xpLevel(),
      xpProgress: (() => {
        const lvl = this.xpLevel();
        const lo = Engine.xpForLevel(lvl), hi = Engine.xpForLevel(lvl + 1);
        return hi > lo ? Math.max(0, Math.min(1, (this.xpTotal - lo) / (hi - lo))) : 0;
      })(),
      tool: (() => {
        const held = this.heldItem();
        const max = toolDurability(held);
        if (!held || max <= 0) return null;
        return { name: held.name, left: this.durability.get(this.heldId()) ?? max, max };
      })(),
      air: Math.max(0, Math.ceil(this.airT)),
      timeLabel: !this.dayCycleActive() ? "Day"
        : this.isNight() ? (this.raining ? "Night · Raining" : "Night")
        : this.raining ? "Day · Raining" : "Day",
      gun: (() => {
        const held = this.heldId();
        const gun = GUNS[held];
        if (!gun) return null;
        return {
          name: ITEM_MAP.get(held)?.name ?? held,
          mag: this.gunMag.get(held) ?? gun.mag,
          magSize: gun.mag,
          reserve: this.creative ? 999 : (this.counts[gun.ammoId] ?? 0),
          reloading: this.elapsed < this.gunReloadUntil,
        };
      })(),
      riding: this.riding ? (this.riding.type === "horse" ? "Horse" : this.riding.v.kind === "boat" ? "Boat"
        : this.riding.v.kind === "motorboat" ? "Motorboat" : this.riding.v.kind === "car" ? "Car" : "Minecart") : "",
      compass: (() => {
        if ((this.counts["compass"] ?? 0) <= 0) return "";
        const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
        const heading = ((-this.yaw) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
        const idx = Math.round(heading / (Math.PI / 4)) % 8;
        const clock = (this.counts["clock"] ?? 0) > 0 && this.dayCycleActive()
          ? ` · ${String(Math.floor(((this.dayT + 0.25) % 1) * 24)).padStart(2, "0")}:${String(Math.floor((((this.dayT + 0.25) % 1) * 24 % 1) * 60)).padStart(2, "0")}`
          : "";
        return `Facing ${dirs[idx]}${clock}`;
      })(),
    });
  }
}
