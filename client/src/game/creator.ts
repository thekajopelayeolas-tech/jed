// Creator Studio shared types + runtime support.
// Custom games are described by a GameConfig; mods by a ModConfig. Both are
// produced by the AI actions, edited in the Studio, stored server-side, and
// sanitized again here before anything reaches the engine — the engine only
// ever sees ids that exist in the block/item catalogue.
import { BLOCKS, BLOCK_MAP, ITEMS, ITEM_MAP, RECIPES, type BlockDef, type ItemDef } from "./blocks";
import { registerModTile } from "./textures";
import type { ModeId } from "./worldgen";

export type BiomeId = "meadow" | "desert" | "snow" | "jungle" | "islands";
export type WinCondition = "sandbox" | "vault" | "collect" | "waves" | "finish" | "last_standing";
export type BotDifficulty = "easy" | "normal" | "hard";
export type KitChoice = "knight" | "archer" | "builder" | "none";

export interface GameConfig {
  template: ModeId;
  biome: BiomeId;
  palette: string[];
  winCondition: WinCondition;
  goalItem: string;
  goalCount: number;
  timerSec: number;
  botCount: number;
  botDifficulty: BotDifficulty;
  kit: KitChoice;
  gravity: number;
  speed: number;
  jump: number;
  skyColor: string;
  seed: number;
  startItems: { id: string; count: number }[];
}

export interface ModBlockDef { id: string; name: string; color: string; hardness: number }
export interface ModItemDef { id: string; name: string; color: string; kind: "gem" | "food" | "sword"; food: number; damage: number }
export interface ModRecipeDef { out: string; outCount: number; needs: Record<string, number> }
export interface ModConfig {
  blocks: ModBlockDef[];
  items: ModItemDef[];
  recipes: ModRecipeDef[];
  gravity: number;
  speed: number;
  jump: number;
  botSpeed: number;
  botDamage: number;
  skyColor: string;
  appliesTo: "all" | "custom" | ModeId;
}

export interface Creation {
  id: number;
  kind: "game" | "mod";
  name: string;
  description: string;
  config: string;
  isPublic: boolean;
  enabled: boolean;
  updatedAt: number;
}

/** Combined physics/theme effects from a custom game plus its active mods. */
export interface ModEffects {
  gravity: number;
  speed: number;
  jump: number;
  botSpeed: number;
  botDamage: number;
  skyColor: string; // "" = keep the game's own sky
  /** Built-in mod catalogue state (see mods.ts). All optional; absent = off. */
  mods?: string[];
  modNames?: string[];
  guns?: boolean;
  extraOres?: string[];
  oreMul?: number;
  bigCaves?: boolean;
  structures?: boolean;
  villagePlus?: boolean;
  tntKinds?: string[];
  lucky?: boolean;
  tridentPlus?: boolean;
  veinMiner?: boolean;
  treeCap?: boolean;
  autoSmelt?: boolean;
  magnet?: boolean;
  grapple?: boolean;
  jetpack?: boolean;
  doubleJump?: boolean;
  glide?: boolean;
  nightVision?: boolean;
  minimap?: boolean;
  fastGrowth?: boolean;
  autoReplant?: boolean;
  autoEat?: boolean;
  autoTool?: boolean;
  critChance?: number;
  lifesteal?: number;
  xpMul?: number;
  dropMul?: number;
  peaceful?: boolean;
  mobStorm?: boolean;
  friendlyCreepers?: boolean;
  giantMobs?: boolean;
  babyMobs?: boolean;
  pistonPlus?: boolean;
  solarPower?: boolean;
  linkedChests?: boolean;
  mountsPack?: boolean;
  motorboat?: boolean;
  car?: boolean;
  weatherWand?: boolean;
  timeWand?: boolean;
  explosiveArrows?: boolean;
  knockbackPlus?: boolean;
  backpacks?: boolean;
  mobPalette?: number[];
  uiHue?: number;
  fireArrows?: boolean;
  featherFall?: boolean;
  gills?: boolean;
  blastShield?: boolean;
  regen?: boolean;
  stormy?: boolean;
  lockDay?: boolean;
  cropBonus?: boolean;
  animalFriend?: boolean;
  arenaPlus?: boolean;
  spleefPlus?: boolean;
  richGens?: boolean;
  obLuck?: boolean;
  skyKit?: boolean;
  playerDamageMul?: number;
  fishingPlus?: boolean;
  foodMul?: number;
  hopperTurbo?: boolean;
  sorter?: boolean;
  coinMul?: number;
  deathMarker?: boolean;
  crossbowPlus?: boolean;
  shieldBash?: boolean;
  tntRain?: boolean;
  wallClimb?: boolean;
  waterWalker?: boolean;
  torchBuddy?: boolean;
  fullRepair?: boolean;
  mobArmour?: boolean;
  petPack?: boolean;
  moreAnimals?: boolean;
  beeKeepers?: boolean;
}

export const NO_EFFECTS: ModEffects = { gravity: 1, speed: 1, jump: 1, botSpeed: 1, botDamage: 1, skyColor: "" };

export const BIOMES: { id: BiomeId; name: string }[] = [
  { id: "meadow", name: "Meadow" },
  { id: "desert", name: "Desert" },
  { id: "snow", name: "Snow" },
  { id: "jungle", name: "Jungle" },
  { id: "islands", name: "Floating islands" },
];

export const WIN_CONDITIONS: { id: WinCondition; name: string; hint: string }[] = [
  { id: "sandbox", name: "Sandbox — no win, just play", hint: "Free building and exploring." },
  { id: "vault", name: "Break the diamond vault block", hint: "A diamond goal block waits out in the world — find it and break it." },
  { id: "collect", name: "Collect goal items", hint: "Gather the goal item until you reach the target count." },
  { id: "waves", name: "Survive arena waves", hint: "Arena template: clear the target number of waves." },
  { id: "finish", name: "Race to the finish pad", hint: "Parkour template: reach the diamond finish as fast as you can." },
  { id: "last_standing", name: "Last one standing", hint: "Spleef template: knock every bot through the floor." },
];

export const SKY_PRESETS = ["#87c5eb", "#ffd9a0", "#f7a8c4", "#b8e6c9", "#a0c8f0", "#e8e0f5", "#ffe9b0", "#9fd8e8"];

const clamp = (v: number, lo: number, hi: number) => {
  const n = Number.isFinite(v) ? v : lo;
  return Math.max(lo, Math.min(hi, n));
};
const isHex = (s: unknown): s is string => typeof s === "string" && /^#[0-9a-fA-F]{6}$/.test(s);
const MODE_IDS: ModeId[] = ["survival", "creative", "sky", "parkour", "spleef", "arena"];
const BIOME_IDS: BiomeId[] = ["meadow", "desert", "snow", "jungle", "islands"];
const WIN_IDS: WinCondition[] = ["sandbox", "vault", "collect", "waves", "finish", "last_standing"];

export function defaultGameConfig(): GameConfig {
  return {
    template: "survival", biome: "meadow", palette: ["grass", "stone", "oak_planks"],
    winCondition: "sandbox", goalItem: "diamond", goalCount: 3, timerSec: 0,
    botCount: 3, botDifficulty: "normal", kit: "knight",
    gravity: 1, speed: 1, jump: 1, skyColor: "#87c5eb",
    seed: Math.floor(Math.random() * 900000) + 1000, startItems: [],
  };
}

export function sanitizeGameConfig(raw: unknown): GameConfig {
  const d = defaultGameConfig();
  if (!raw || typeof raw !== "object") return d;
  const r = raw as Partial<GameConfig>;
  const palette = Array.isArray(r.palette)
    ? r.palette.filter((id): id is string => typeof id === "string" && BLOCK_MAP.has(id)).slice(0, 8)
    : d.palette;
  const startItems = Array.isArray(r.startItems)
    ? r.startItems
        .filter((s) => s && typeof s.id === "string" && (BLOCK_MAP.has(s.id) || ITEM_MAP.has(s.id)))
        .map((s) => ({ id: s.id, count: Math.round(clamp(Number(s.count) || 1, 1, 64)) }))
        .slice(0, 6)
    : [];
  return {
    template: MODE_IDS.includes(r.template as ModeId) ? (r.template as ModeId) : d.template,
    biome: BIOME_IDS.includes(r.biome as BiomeId) ? (r.biome as BiomeId) : d.biome,
    palette: palette.length ? palette : d.palette,
    winCondition: WIN_IDS.includes(r.winCondition as WinCondition) ? (r.winCondition as WinCondition) : d.winCondition,
    goalItem: typeof r.goalItem === "string" && (ITEM_MAP.has(r.goalItem) || BLOCK_MAP.has(r.goalItem)) ? r.goalItem : "diamond",
    goalCount: Math.round(clamp(Number(r.goalCount) || 3, 1, 50)),
    timerSec: Math.round(clamp(Number(r.timerSec) || 0, 0, 3600)),
    botCount: Math.round(clamp(Number(r.botCount) ?? 3, 0, 8)),
    botDifficulty: r.botDifficulty === "easy" || r.botDifficulty === "hard" ? r.botDifficulty : "normal",
    kit: r.kit === "archer" || r.kit === "builder" || r.kit === "none" ? r.kit : "knight",
    gravity: clamp(Number(r.gravity) || 1, 0.3, 1.8),
    speed: clamp(Number(r.speed) || 1, 0.5, 2),
    jump: clamp(Number(r.jump) || 1, 0.5, 1.8),
    skyColor: isHex(r.skyColor) ? r.skyColor : d.skyColor,
    seed: Math.round(clamp(Number(r.seed) || d.seed, 1, 999999999)),
    startItems,
  };
}

export function defaultModConfig(): ModConfig {
  return {
    blocks: [], items: [], recipes: [],
    gravity: 1, speed: 1, jump: 1, botSpeed: 1, botDamage: 1,
    skyColor: "", appliesTo: "all",
  };
}

export function sanitizeModConfig(raw: unknown): ModConfig {
  const d = defaultModConfig();
  if (!raw || typeof raw !== "object") return d;
  const r = raw as Partial<ModConfig>;
  const blocks = Array.isArray(r.blocks)
    ? r.blocks.filter((b) => b && /^mod_[a-z0-9_]+$/.test(b.id ?? "")).slice(0, 4).map((b) => ({
        id: b.id, name: String(b.name || "Mod Block").slice(0, 40),
        color: isHex(b.color) ? b.color : "#b04ae8",
        hardness: clamp(Number(b.hardness) || 1, 0.1, 10),
      }))
    : [];
  const items = Array.isArray(r.items)
    ? r.items.filter((i) => i && /^mod_[a-z0-9_]+$/.test(i.id ?? "")).slice(0, 4).map((i) => ({
        id: i.id, name: String(i.name || "Mod Item").slice(0, 40),
        color: isHex(i.color) ? i.color : "#f2c14e",
        kind: i.kind === "food" || i.kind === "sword" ? i.kind : "gem" as const,
        food: Math.round(clamp(Number(i.food) || 0, 0, 20)),
        damage: Math.round(clamp(Number(i.damage) || 0, 0, 20)),
      }))
    : [];
  const known = new Set([...blocks.map((b) => b.id), ...items.map((i) => i.id)]);
  const recipes = Array.isArray(r.recipes)
    ? r.recipes.slice(0, 4).map((rec) => {
        const needs: Record<string, number> = {};
        if (rec && typeof rec.needs === "object" && rec.needs) {
          for (const [k, v] of Object.entries(rec.needs).slice(0, 4)) {
            if (BLOCK_MAP.has(k) || ITEM_MAP.has(k) || known.has(k)) needs[k] = Math.round(clamp(Number(v) || 1, 1, 64));
          }
        }
        return {
          out: rec && (BLOCK_MAP.has(rec.out) || ITEM_MAP.has(rec.out) || known.has(rec.out)) ? rec.out : "",
          outCount: Math.round(clamp(Number(rec?.outCount) || 1, 1, 64)),
          needs,
        };
      }).filter((rec) => rec.out && Object.keys(rec.needs).length > 0)
    : [];
  const appliesRaw = r.appliesTo as string | undefined;
  const appliesTo: ModConfig["appliesTo"] =
    appliesRaw === "custom" || (appliesRaw !== undefined && (MODE_IDS as string[]).includes(appliesRaw))
      ? (appliesRaw as ModConfig["appliesTo"])
      : "all";
  return {
    blocks, items, recipes,
    gravity: clamp(Number(r.gravity) || 1, 0.3, 1.8),
    speed: clamp(Number(r.speed) || 1, 0.5, 2),
    jump: clamp(Number(r.jump) || 1, 0.5, 1.8),
    botSpeed: clamp(Number(r.botSpeed) || 1, 0.4, 2),
    botDamage: clamp(Number(r.botDamage) || 1, 0.4, 2.5),
    skyColor: r.skyColor === "" || isHex(r.skyColor) ? (r.skyColor as string) : "",
    appliesTo,
  };
}

export function parseGameConfig(creation: Creation): GameConfig {
  try { return sanitizeGameConfig(JSON.parse(creation.config)); } catch { return defaultGameConfig(); }
}
export function parseModConfig(creation: Creation): ModConfig {
  try { return sanitizeModConfig(JSON.parse(creation.config)); } catch { return defaultModConfig(); }
}

// ---- Runtime mod application ----
// Registering a mod pushes its blocks/items/recipes into the live catalogue
// (and its tiles into the texture atlas) so the engine, inventory and
// crafting all see them. Registration is idempotent per mod id.
const appliedMods = new Set<number>();

export function applyModConfig(modId: number, cfg: ModConfig) {
  if (appliedMods.has(modId)) return;
  appliedMods.add(modId);
  for (const b of cfg.blocks) {
    if (BLOCK_MAP.has(b.id)) continue;
    const tile = `modtile_${b.id}`;
    registerModTile(tile, b.color, "block");
    const def: BlockDef = {
      id: b.id, name: b.name, tiles: [tile, tile], hardness: b.hardness,
      solid: true, iconColor: b.color, category: "Building",
    };
    BLOCKS.push(def);
    BLOCK_MAP.set(b.id, def);
  }
  for (const it of cfg.items) {
    if (ITEM_MAP.has(it.id)) continue;
    const tile = `modtile_${it.id}`;
    registerModTile(tile, it.color, it.kind === "food" ? "food" : "gem");
    const def: ItemDef = {
      id: it.id, name: it.name, tile, iconColor: it.color,
      category: it.kind === "food" ? "Food" : it.kind === "sword" ? "Tools" : "Misc",
      kind: it.kind === "food" ? "food" : it.kind === "sword" ? "sword" : undefined,
      tier: it.kind === "sword" ? 1 : undefined,
      damage: it.kind === "sword" ? Math.max(1, it.damage) : undefined,
      food: it.kind === "food" ? Math.max(1, it.food) : undefined,
      heal: it.kind === "food" ? Math.floor(it.food / 3) : undefined,
    };
    ITEMS.push(def);
    ITEM_MAP.set(it.id, def);
  }
  cfg.recipes.forEach((r, i) => {
    const id = `mod${modId}_recipe_${i}`;
    if (!RECIPES.some((x) => x.id === id)) RECIPES.push({ id, out: r.out, outCount: r.outCount, needs: { ...r.needs } });
  });
}

/** Mods that should affect a game launched with the given template. */
export function modsFor(mods: { creation: Creation; config: ModConfig }[], template: ModeId, isCustom: boolean) {
  return mods.filter(({ config }) =>
    config.appliesTo === "all" ||
    config.appliesTo === template ||
    (isCustom && config.appliesTo === "custom"),
  );
}

/** Multiply a custom game's own physics by every active mod's tweaks. */
export function resolveEffects(game: GameConfig | null, mods: ModConfig[]): ModEffects {
  const out: ModEffects = {
    gravity: game?.gravity ?? 1,
    speed: game?.speed ?? 1,
    jump: game?.jump ?? 1,
    botSpeed: 1, botDamage: 1, skyColor: "",
  };
  for (const m of mods) {
    out.gravity = clamp(out.gravity * m.gravity, 0.2, 2.5);
    out.speed = clamp(out.speed * m.speed, 0.3, 3);
    out.jump = clamp(out.jump * m.jump, 0.3, 2.5);
    out.botSpeed = clamp(out.botSpeed * m.botSpeed, 0.3, 3);
    out.botDamage = clamp(out.botDamage * m.botDamage, 0.3, 3.5);
    if (m.skyColor) out.skyColor = m.skyColor;
  }
  return out;
}

/** Short human summary of what a game config does — shown in the Studio preview and Discover cards. */
export function gameSummary(cfg: GameConfig): string[] {
  const rows: string[] = [];
  const win = WIN_CONDITIONS.find((w) => w.id === cfg.winCondition);
  rows.push(`Goal: ${win?.name ?? cfg.winCondition}`);
  if (cfg.winCondition === "collect") rows.push(`Collect ${cfg.goalCount} of the goal item`);
  if (cfg.winCondition === "waves") rows.push(`Survive ${cfg.goalCount} waves`);
  rows.push(cfg.timerSec > 0 ? `Timer: ${Math.round(cfg.timerSec / 60 * 10) / 10} min` : "No timer");
  if (cfg.template === "spleef" || cfg.template === "arena") rows.push(`Bots: ${cfg.botCount} · ${cfg.botDifficulty}`);
  if (cfg.gravity !== 1 || cfg.speed !== 1 || cfg.jump !== 1) {
    rows.push(`Physics: gravity ×${cfg.gravity}, speed ×${cfg.speed}, jump ×${cfg.jump}`);
  }
  return rows;
}

export function modSummary(cfg: ModConfig): string[] {
  const rows: string[] = [];
  if (cfg.blocks.length) rows.push(`${cfg.blocks.length} new block${cfg.blocks.length > 1 ? "s" : ""}: ${cfg.blocks.map((b) => b.name).join(", ")}`);
  if (cfg.items.length) rows.push(`${cfg.items.length} new item${cfg.items.length > 1 ? "s" : ""}: ${cfg.items.map((i) => i.name).join(", ")}`);
  if (cfg.recipes.length) rows.push(`${cfg.recipes.length} new recipe${cfg.recipes.length > 1 ? "s" : ""}`);
  const tweaks: string[] = [];
  if (cfg.gravity !== 1) tweaks.push(`gravity ×${cfg.gravity}`);
  if (cfg.speed !== 1) tweaks.push(`speed ×${cfg.speed}`);
  if (cfg.jump !== 1) tweaks.push(`jump ×${cfg.jump}`);
  if (cfg.botSpeed !== 1) tweaks.push(`bot speed ×${cfg.botSpeed}`);
  if (cfg.botDamage !== 1) tweaks.push(`bot damage ×${cfg.botDamage}`);
  if (tweaks.length) rows.push(`Tweaks: ${tweaks.join(", ")}`);
  if (cfg.skyColor) rows.push("Re-themes the sky");
  if (!rows.length) rows.push("Rule tweaks only");
  return rows;
}
