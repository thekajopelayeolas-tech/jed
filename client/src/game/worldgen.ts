// World storage + procedural generation for every mode.
// Overworld only — there is no second dimension anywhere in this game.

export type ModeId = "survival" | "creative" | "sky" | "parkour" | "spleef" | "arena" | "bedwars" | "eggwars" | "bridgeduels" | "oneblock";

export const MODE_INFO: Record<ModeId, { name: string; tagline: string; how: string }> = {
  survival: {
    name: "Survival",
    tagline: "Mine, craft, eat and build in a rolling green world.",
    how: "Gather wood and stone, craft tools, dig for coal, iron, gold and diamond, and keep your hunger up.",
  },
  creative: {
    name: "Creative",
    tagline: "Every block in the catalogue, unlimited. Fly anywhere.",
    how: "Open the inventory for any block, double-tap jump or use the fly buttons, and build without limits.",
  },
  sky: {
    name: "Sky Islands",
    tagline: "Hop floating islands and claim the diamond vault.",
    how: "Bridge or jump between islands. Break the diamond block on the far vault island to win. Falling sends you back to spawn.",
  },
  parkour: {
    name: "Parkour",
    tagline: "A floating course of jumps, checkpoints and one golden finish.",
    how: "Reach the diamond finish pad as fast as you can. Gold pads are checkpoints — falling puts you back on the last one.",
  },
  spleef: {
    name: "Spleef",
    tagline: "Break the snow floor under three bots. Last one standing wins.",
    how: "Click snow blocks to smash them out from under the bots — and keep moving so they can't do the same to you.",
  },
  arena: {
    name: "Kit Arena",
    tagline: "Pick a kit and survive wave after wave of bots.",
    how: "Choose Knight, Archer or Builder, then clear each wave. Your best wave is saved.",
  },
  bedwars: {
    name: "Bed Wars",
    tagline: "Public match · 16 players · 4 teams of 4. Protect your bed, break theirs.",
    how: "Join the public queue — when 16 players are in, everyone drops into the arena. Collect iron and gold at your base, diamonds and emeralds at mid, buy gear at the shop, bridge to enemy islands and break their beds. You respawn while your bed lives; once it's gone, one death ends you. Last team standing wins.",
  },
  eggwars: {
    name: "Egg Wars",
    tagline: "Public match · 8 players · 4 teams of 2. Guard your dragon egg, smash theirs.",
    how: "The match starts right away — no queue. Collect iron and gold at your base, diamonds at mid, buy gear at the shop, bridge to enemy islands and break their dragon eggs. You respawn while your egg lives; once it's smashed, one death ends you. Last team standing wins.",
  },
  bridgeduels: {
    name: "Bridge Duels",
    tagline: "Public duel · 1v1 across the void. First to 3 goals wins.",
    how: "You and a rival duelist start on opposite islands. Bridge the gaps, knock your rival into the void, and stand on their gold goal pad to score. First to 3 goals wins the duel.",
  },
  oneblock: {
    name: "One Block",
    tagline: "Start on a single floating block. Every block you mine comes back as something new.",
    how: "Mine the block under you — it always returns as a new random block, better and better as you go. Every 20th block is a loot chest. Place blocks to grow your island, and don't fall!",
  },
};

/** One Bed Wars team: its island, bed, colours and generator pads. */
export interface BedwarsTeam {
  id: string;
  name: string;
  color: string; // hex for UI chips
  bedBlock: string;
  wool: string;
  spawn: [number, number, number];
  bedPos: [number, number, number];
  ironGen: [number, number, number];
  goldGen: [number, number, number];
}

/** Common world contract: fixed arenas (World) and the endless chunked terrain (ChunkWorld). */
export interface IWorld {
  sx: number; sy: number; sz: number;
  chunked: boolean;
  get(x: number, y: number, z: number): string;
  set(x: number, y: number, z: number, id: string): void;
  /** Write without recording a player edit (flowing water uses this, so a
   * passing stream never becomes a permanent saved edit). */
  setTransient(x: number, y: number, z: number, id: string): void;
  isSolid(x: number, y: number, z: number): boolean;
}

export class World implements IWorld {
  sx: number; sy: number; sz: number;
  chunked = false;
  data: Uint16Array;
  blockIds: string[] = [""];
  private idOf = new Map<string, number>();
  constructor(sx: number, sy: number, sz: number) {
    this.sx = sx; this.sy = sy; this.sz = sz;
    this.data = new Uint16Array(sx * sy * sz);
  }
  num(id: string): number {
    let n = this.idOf.get(id);
    if (n === undefined) {
      n = this.blockIds.length;
      this.blockIds.push(id);
      this.idOf.set(id, n);
    }
    return n;
  }
  inBounds(x: number, y: number, z: number) {
    return x >= 0 && y >= 0 && z >= 0 && x < this.sx && y < this.sy && z < this.sz;
  }
  get(x: number, y: number, z: number): string {
    if (!this.inBounds(x, y, z)) return "";
    return this.blockIds[this.data[(y * this.sz + z) * this.sx + x]!] ?? "";
  }
  set(x: number, y: number, z: number, id: string) {
    if (!this.inBounds(x, y, z)) return;
    this.data[(y * this.sz + z) * this.sx + x] = id === "" ? 0 : this.num(id);
  }
  setTransient(x: number, y: number, z: number, id: string) {
    this.set(x, y, z, id);
  }
  isSolid(x: number, y: number, z: number): boolean {
    const id = this.get(x, y, z);
    if (!id) return false;
    if (id === "water") return false;
    return true;
  }
}

export function hashSeed(seed: number, x: number, y: number, z: number): number {
  let h = seed ^ (x * 374761393) ^ (y * 668265263) ^ (z * 2147483647 % 2000000011);
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}
export function makeRng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
// Smooth value noise for rolling hills.
function noise2(seed: number, x: number, z: number): number {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const s = (t: number) => t * t * (3 - 2 * t);
  const a = hashSeed(seed, xi, 0, zi), b = hashSeed(seed, xi + 1, 0, zi);
  const c = hashSeed(seed, xi, 0, zi + 1), d = hashSeed(seed, xi + 1, 0, zi + 1);
  return a + (b - a) * s(xf) + (c - a) * s(zf) + (a - b - c + d) * s(xf) * s(zf);
}
export function heightAt(seed: number, x: number, z: number): number {
  const n = noise2(seed, x / 13, z / 13) * 0.65 + noise2(seed + 7, x / 5, z / 5) * 0.35;
  return Math.floor(6 + n * 9); // surface height 6..15
}

const WOODS = [
  { log: "oak_log", leaves: "oak_leaves", planks: "oak_planks" },
  { log: "birch_log", leaves: "birch_leaves", planks: "birch_planks" },
  { log: "spruce_log", leaves: "spruce_leaves", planks: "spruce_planks" },
  { log: "dark_oak_log", leaves: "dark_oak_leaves", planks: "dark_oak_planks" },
  { log: "jungle_log", leaves: "jungle_leaves", planks: "jungle_planks" },
];

function tree(w: World, rng: () => number, x: number, y: number, z: number, woodIdx = -1) {
  const wood = WOODS[woodIdx >= 0 ? woodIdx % WOODS.length : Math.floor(rng() * WOODS.length)]!;
  const h = 4 + Math.floor(rng() * 2);
  for (let i = 1; i <= h; i++) w.set(x, y + i, z, wood.log);
  for (let dy = h - 1; dy <= h + 1; dy++) {
    const r = dy === h + 1 ? 1 : 2;
    for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
      if (dx === 0 && dz === 0 && dy <= h) continue;
      if (Math.abs(dx) === r && Math.abs(dz) === r && rng() < 0.5) continue;
      if (!w.get(x + dx, y + dy, z + dz)) w.set(x + dx, y + dy, z + dz, wood.leaves);
    }
  }
}

export interface GenResult {
  world: IWorld;
  spawn: [number, number, number];
  meta: Record<string, unknown>;
}

/** Options from a Creator Studio custom game. Built-in modes pass nothing. */
export interface GenOptions {
  biome?: "meadow" | "desert" | "snow" | "jungle" | "islands";
  palette?: string[];
  goal?: boolean; // place a diamond goal pillar (terrain templates, "vault" wins)
  /** Built-in mod hooks: extra ore block ids to generate, ore multiplier,
   * wider caves, structure pack, bigger village. */
  extraOres?: string[];
  oreMul?: number;
  bigCaves?: boolean;
  structures?: boolean;
  villagePlus?: boolean;
  luckyWorld?: boolean;
}

/** The meadow village: a fixed site east of spawn, flattened and built
 * deterministically so every chunk agrees on it. */
export const VILLAGE = { x: 64, z: 64, r: 15 };
export function villageYAt(seed: number): number {
  return heightAt(seed, VILLAGE.x, VILLAGE.z);
}
function inVillage(x: number, z: number, pad = 0): boolean {
  const dx = x - VILLAGE.x, dz = z - VILLAGE.z;
  return dx * dx + dz * dz <= (VILLAGE.r + pad) * (VILLAGE.r + pad);
}

// ---- Chunked endless terrain (Survival / Creative) ----
// The world is generated one 16x16 chunk at a time, deterministically from
// the seed and the block coordinates, so chunks can load around the player
// and unload far away while always regenerating identically. Player edits
// are stored per chunk and re-applied on top of the generated terrain, so
// they survive unloading, leaving and re-entering.
export const CHUNK = 16;
export const WORLD_H = 40;

type BiomeName = "meadow" | "desert" | "snow" | "jungle" | "islands";

function terrainTop(seed: number, biome: string, x: number, z: number): { h: number; top: string } {
  const h = heightAt(seed, x, z);
  const waterY = biome === "desert" ? 5 : 8;
  const topBlock = biome === "desert" ? "sand" : biome === "snow" ? "snow" : "grass";
  const top = h <= waterY + 1 && biome === "meadow" ? "sand" : topBlock;
  return { h, top };
}

/** Deterministic tree (same shape for a given trunk position in any chunk). */
function treeDet(
  seed: number, tx: number, tz: number, groundY: number, woodIdx: number,
  put: (x: number, y: number, z: number, id: string, onlyEmpty: boolean) => void,
) {
  const rng = makeRng(((seed ^ (tx * 374761393) ^ (tz * 668265263)) >>> 0) || 1);
  const wood = WOODS[woodIdx >= 0 ? woodIdx % WOODS.length : Math.floor(rng() * WOODS.length)]!;
  const h = 4 + Math.floor(rng() * 2);
  for (let i = 1; i <= h; i++) put(tx, groundY + i, tz, wood.log, false);
  for (let dy = h - 1; dy <= h + 1; dy++) {
    const r = dy === h + 1 ? 1 : 2;
    for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
      if (dx === 0 && dz === 0 && dy <= h) continue;
      if (Math.abs(dx) === r && Math.abs(dz) === r && rng() < 0.5) continue;
      put(tx + dx, groundY + dy, tz + dz, wood.leaves, true);
    }
  }
}

export class ChunkWorld implements IWorld {
  sx = 8192; sy = WORLD_H; sz = 8192;
  chunked = true;
  private seed: number;
  private biome: string;
  private chunks = new Map<string, Uint16Array>();
  private blockIds: string[] = [""];
  private idOf = new Map<string, number>();
  /** Player edits bucketed by chunk key ("cx,cz" -> "lx,y,lz" -> block id). */
  private editsByChunk = new Map<string, Map<string, string>>();
  private centerCx = 0;
  private centerCz = 0;
  private genOpts: GenOptions;

  constructor(seed: number, biome: string, edits: Record<string, string>, genOpts: GenOptions = {}) {
    this.seed = seed;
    this.biome = biome;
    this.genOpts = genOpts;
    for (const [key, id] of Object.entries(edits)) {
      const [x, y, z] = key.split(",").map(Number);
      if (x === undefined || y === undefined || z === undefined) continue;
      const ck = `${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`;
      let bucket = this.editsByChunk.get(ck);
      if (!bucket) { bucket = new Map(); this.editsByChunk.set(ck, bucket); }
      bucket.set(`${x - Math.floor(x / CHUNK) * CHUNK},${y},${z - Math.floor(z / CHUNK) * CHUNK}`, id);
    }
  }

  private num(id: string): number {
    let n = this.idOf.get(id);
    if (n === undefined) {
      n = this.blockIds.length;
      this.blockIds.push(id);
      this.idOf.set(id, n);
    }
    return n;
  }
  get(x: number, y: number, z: number): string {
    if (y < 0 || y >= WORLD_H) return "";
    const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
    const data = this.chunkData(cx, cz);
    return this.blockIds[data[(y * CHUNK + (z - cz * CHUNK)) * CHUNK + (x - cx * CHUNK)]!] ?? "";
  }
  set(x: number, y: number, z: number, id: string) {
    if (y < 0 || y >= WORLD_H) return;
    const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
    const ck = `${cx},${cz}`;
    let bucket = this.editsByChunk.get(ck);
    if (!bucket) { bucket = new Map(); this.editsByChunk.set(ck, bucket); }
    bucket.set(`${x - cx * CHUNK},${y},${z - cz * CHUNK}`, id);
    const data = this.chunks.get(ck);
    if (data) data[(y * CHUNK + (z - cz * CHUNK)) * CHUNK + (x - cx * CHUNK)] = id === "" ? 0 : this.num(id);
  }
  setTransient(x: number, y: number, z: number, id: string) {
    if (y < 0 || y >= WORLD_H) return;
    const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
    const data = this.chunks.get(`${cx},${cz}`);
    // Only already-generated chunks carry transient water; if the chunk is
    // regenerated later the stream simply isn't there anymore.
    if (data) data[(y * CHUNK + (z - cz * CHUNK)) * CHUNK + (x - cx * CHUNK)] = id === "" ? 0 : this.num(id);
  }
  isSolid(x: number, y: number, z: number): boolean {
    const id = this.get(x, y, z);
    return !!id && id !== "water";
  }
  /** Evict generated chunk data far from the player (edits are kept separately). */
  setCenter(x: number, z: number) {
    this.centerCx = Math.floor(x / CHUNK);
    this.centerCz = Math.floor(z / CHUNK);
    if (this.chunks.size > 320) {
      for (const k of [...this.chunks.keys()]) {
        const [cx, cz] = k.split(",").map(Number);
        if (cx === undefined || cz === undefined) continue;
        if (Math.max(Math.abs(cx - this.centerCx), Math.abs(cz - this.centerCz)) > 12) this.chunks.delete(k);
      }
    }
  }
  private chunkData(cx: number, cz: number): Uint16Array {
    const key = `${cx},${cz}`;
    let data = this.chunks.get(key);
    if (!data) {
      data = this.genChunk(cx, cz);
      this.chunks.set(key, data);
    }
    return data;
  }
  private genChunk(cx: number, cz: number): Uint16Array {
    const seed = this.seed, biome = this.biome;
    const data = new Uint16Array(CHUNK * WORLD_H * CHUNK);
    const x0 = cx * CHUNK, z0 = cz * CHUNK;
    const put = (x: number, y: number, z: number, id: string, onlyEmpty: boolean) => {
      if (x < x0 || x >= x0 + CHUNK || z < z0 || z >= z0 + CHUNK || y < 0 || y >= WORLD_H) return;
      const idx = (y * CHUNK + (z - z0)) * CHUNK + (x - x0);
      if (onlyEmpty && data[idx] !== 0) return;
      data[idx] = this.num(id);
    };
    const WATER_Y = biome === "desert" ? 5 : 8;
    const topBlock = biome === "desert" ? "sand" : biome === "snow" ? "snow" : "grass";
    const vY = villageYAt(seed);
    const isVillageBiome = biome === "meadow";
    // Base terrain columns.
    for (let lx = 0; lx < CHUNK; lx++) for (let lz = 0; lz < CHUNK; lz++) {
      const x = x0 + lx, z = z0 + lz;
      const vil = isVillageBiome && inVillage(x, z);
      const h = vil ? vY : heightAt(seed, x, z);
      for (let y = 0; y <= h; y++) {
        let id = "stone";
        if (y === 0) id = "bedrock";
        else if (y === h) {
          if (vil) id = Math.abs(x - VILLAGE.x) <= 1 || Math.abs(z - VILLAGE.z) <= 1 ? "gravel" : "grass";
          else id = h <= WATER_Y + 1 && biome === "meadow" ? "sand" : topBlock;
        }
        else if (y >= h - 3) id = biome === "desert" || (biome === "meadow" && h <= WATER_Y + 1) ? "sand" : "dirt";
        else {
          const r = hashSeed(seed + 31, x, y, z);
          const mul = this.genOpts.oreMul ?? 1;
          if (r < 0.012 * mul) id = "coal_ore";
          else if (r < 0.02 * mul && y < 12) id = "iron_ore";
          else if (r < 0.024 * mul && y < 8) id = "gold_ore";
          else if (r < 0.027 * mul && y < 6) id = "diamond_ore";
          else if (r < 0.0285 * mul && y < 10) id = "emerald_ore";
          else if (r < 0.0295 * mul && y < 5) id = "rainbow_ore";
          else if (r < 0.0315 * mul && y < 9) id = "redstone_ore";
          else if (r < 0.0325 * mul && y < 7) id = "lapis_ore";
          else if (r < 0.034 && y < 14) id = "copper_ore";
          // Modded ores (built-in ore mods) live in their own band.
          const extras = this.genOpts.extraOres;
          if (id === "stone" && extras && extras.length) {
            const er = hashSeed(seed + 77, x, y, z);
            const band = extras.includes("titanium_ore") || extras.includes("ruby_ore") ? 10 : 16;
            if (er < 0.0055 && y < band) id = extras[Math.floor(hashSeed(seed + 78, x, y, z) * extras.length) % extras.length]!;
          }
          if (id === "stone" && this.genOpts.luckyWorld) {
            if (hashSeed(seed + 79, x, y, z) < 0.0016 && y < 12) id = "lucky_block";
          }
        }
        data[(y * CHUNK + lz) * CHUNK + lx] = this.num(id);
      }
      if (h < WATER_Y) for (let y = h + 1; y <= WATER_Y; y++) data[(y * CHUNK + lz) * CHUNK + lx] = this.num("water");
      // Caves: smooth trig "worm" tunnels in world coordinates (identical
      // across chunk borders), carved only well below the surface and
      // never under lakes, so cave systems stay dry and hidden until dug
      // into. Bedrock floor is never carved.
      if (h > WATER_Y + 2) {
        for (let y = 3; y <= h - 6; y++) {
          const idx = (y * CHUNK + lz) * CHUNK + lx;
          if (data[idx] === this.num("bedrock")) continue;
          const c1 = Math.sin(x * 0.075 + Math.sin(z * 0.05 + seed * 0.013) * 2.1 + y * 0.16);
          const c2 = Math.cos(z * 0.068 + Math.sin(x * 0.045) * 1.7 - y * 0.13);
          if (Math.abs(c1 + c2 * 0.7) < (this.genOpts.bigCaves ? 0.36 : 0.24)) data[idx] = 0;
          else if (y < h - 10) {
            // Occasional round caverns where two sine fields align.
            const c3 = Math.sin((x + z) * 0.05 + y * 0.3 + seed * 0.007);
            if (Math.abs(c1) < 0.13 && Math.abs(c3) < 0.2) data[idx] = 0;
          }
        }
      }
    }
    // Trees: consider trunks up to 2 blocks outside the chunk so canopies
    // that overhang the border appear identically in both chunks.
    const treeChance = biome === "desert" ? 0 : biome === "jungle" ? 0.06 : 0.02;
    const woodIdx = biome === "snow" ? 2 : biome === "jungle" ? 4 : -1;
    if (treeChance > 0) {
      for (let tx = x0 - 2; tx < x0 + CHUNK + 2; tx++) for (let tz = z0 - 2; tz < z0 + CHUNK + 2; tz++) {
        const { h, top } = terrainTop(seed, biome, tx, tz);
        if (top !== topBlock) continue;
        if ((tx - 32) ** 2 + (tz - 32) ** 2 <= 9) continue; // keep the spawn clearing open
        if (biome === "meadow" && inVillage(tx, tz, 2)) continue; // no trees inside the village
        if (hashSeed(seed + 911, tx, 0, tz) >= treeChance) continue;
        treeDet(seed, tx, tz, h, woodIdx, put);
      }
    }
    // Flowers, bamboo and desert pillars (single-column decorations).
    for (let lx = 0; lx < CHUNK; lx++) for (let lz = 0; lz < CHUNK; lz++) {
      const x = x0 + lx, z = z0 + lz;
      if (biome === "meadow" && inVillage(x, z)) continue;
      const { h, top } = terrainTop(seed, biome, x, z);
      if (top !== topBlock && top !== "sand") continue;
      if ((x - 32) ** 2 + (z - 32) ** 2 <= 9) continue;
      const roll = hashSeed(seed + 913, x, 0, z);
      // Sugar cane: on sand or grass right beside water.
      const nearWater = heightAt(seed, x + 1, z) < WATER_Y || heightAt(seed, x - 1, z) < WATER_Y
        || heightAt(seed, x, z + 1) < WATER_Y || heightAt(seed, x, z - 1) < WATER_Y;
      if (biome !== "desert" && biome !== "snow" && nearWater && h >= WATER_Y && roll < 0.3) {
        const ch = 2 + Math.floor(hashSeed(seed + 916, x, 0, z) * 2);
        for (let i = 1; i <= ch; i++) put(x, h + i, z, "sugar_cane", false);
        continue;
      }
      if (top !== topBlock) continue;
      if (biome === "desert") {
        if (roll < 0.02) {
          const ch = 1 + Math.floor(hashSeed(seed + 917, x, 0, z) * 3);
          for (let i = 1; i <= ch; i++) put(x, h + i, z, "cactus", false);
        } else if (roll < 0.032) {
          const ph = 2 + Math.floor(hashSeed(seed + 915, x, 0, z) * 2);
          for (let i = 1; i <= ph; i++) put(x, h + i, z, "cobblestone", false);
        }
      } else if (biome !== "snow" && roll < 0.035) {
        const fi = Math.floor(hashSeed(seed + 914, x, 0, z) * 4);
        put(x, h + 1, z, ["flower_red", "flower_yellow", "flower_blue", "flower_white"][fi]!, true);
      } else if (roll < 0.045) {
        put(x, h + 1, z, "bamboo", true);
      } else if (biome === "meadow" && roll < 0.052) {
        put(x, h + 1, z, hashSeed(seed + 918, x, 0, z) < 0.5 ? "pumpkin" : "melon_block", false);
      }
      // Structure pack: small stone ruins scattered as you explore.
      if (this.genOpts.structures && roll > 0.996 && (x - 32) ** 2 + (z - 32) ** 2 > 400) {
        for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) put(x + dx, h, z + dz, "stone_bricks", false);
        put(x - 1, h + 1, z - 1, "cobblestone", false); put(x - 1, h + 2, z - 1, "cobblestone", false);
        put(x + 1, h + 1, z + 1, "cobblestone", false);
        put(x, h + 1, z, "chest", false);
        put(x + 1, h + 1, z - 1, "torch", false);
      }
    }
    // The village itself (meadow biome): houses, farm, well and lamps,
    // written per column so chunks agree across their borders.
    if (isVillageBiome) this.villageOverlay(put, vY);
    // Player edits for this chunk go on top of the generated terrain.
    const bucket = this.editsByChunk.get(`${cx},${cz}`);
    if (bucket) {
      for (const [cell, id] of bucket) {
        const [lx, y, lz] = cell.split(",").map(Number);
        if (lx === undefined || y === undefined || lz === undefined) continue;
        data[(y * CHUNK + lz) * CHUNK + lx] = id === "" ? 0 : this.num(id);
      }
    }
    return data;
  }

  /** Village buildings, written through the chunk-local `put` so every
   * chunk renders its slice identically. Floor level is the flattened
   * village height vY; houses face the central crossroads. */
  private villageOverlay(
    put: (x: number, y: number, z: number, id: string, onlyEmpty: boolean) => void,
    vY: number,
  ) {
    const cx = VILLAGE.x, cz = VILLAGE.z;
    const plots: [number, number][] = [[-9, -9], [0, -10], [9, -9], [-10, 3], [10, 3]];
    if (this.genOpts.villagePlus) plots.push([-9, 10], [9, 10], [1, 11]);
    plots.forEach(([ox, oz], hi) => {
      const hx = cx + ox, hz = cz + oz;
      // Floor + walls (5×5), corners in logs, door facing the centre.
      for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
        put(hx + dx, vY, hz + dz, "oak_planks", false);
        const edge = Math.abs(dx) === 2 || Math.abs(dz) === 2;
        if (!edge) continue;
        const corner = Math.abs(dx) === 2 && Math.abs(dz) === 2;
        for (let dy = 1; dy <= 3; dy++) {
          let id = corner ? "oak_log" : "oak_planks";
          if (dy === 2 && !corner && (Math.abs(dx) + Math.abs(dz)) % 2 === 0) id = "glass";
          put(hx + dx, vY + dy, hz + dz, id, false);
        }
      }
      // Door opening toward the village centre.
      const ddx = ox === 0 ? 0 : ox < 0 ? 1 : -1;
      const ddz = ox === 0 ? (oz < 0 ? 1 : -1) : 0;
      put(hx + ddx * 2, vY + 1, hz + ddz * 2, "door", false);
      put(hx + ddx * 2, vY + 2, hz + ddz * 2, "", false);
      // Pyramid roof.
      for (let r = 3; r >= 1; r--) {
        const y = vY + 4 + (3 - r);
        for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
          if (Math.abs(dx) === r || Math.abs(dz) === r || r === 1) put(hx + dx, y, hz + dz, "oak_planks", false);
        }
      }
      // Furniture rotates by house: bed, table, chest, furnace, torch.
      put(hx - 1, vY + 1, hz - 1, ["bed_red", "bed_blue", "bed_green", "bed_yellow", "bed_white"][hi % 5]!, false);
      put(hx + 1, vY + 1, hz - 1, hi % 2 === 0 ? "crafting_table" : "furnace", false);
      put(hx + 1, vY + 1, hz + 1, "chest", false);
      put(hx - 1, vY + 1, hz + 1, "barrel", false);
      put(hx, vY + 2, hz, "torch", false);
    });
    // Farm: farmland rows with mixed crops and a water channel.
    for (let dx = -3; dx <= 3; dx++) for (let dz = 6; dz <= 10; dz++) {
      const x = cx + dx, z = cz + dz;
      if (dz === 8) { put(x, vY, z, "water", false); continue; }
      put(x, vY, z, "farmland", false);
      const stage = Math.abs((x * 7 + z * 13) % 4);
      const crop = (x + z) % 3 === 0 ? "carrot_crop_" : (x + z) % 3 === 1 ? "potato_crop_" : "crop_";
      put(x, vY + 1, z, `${crop}${stage}`, false);
    }
    // Well at the crossroads corner + lamp posts along the roads.
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      if (dx === 0 && dz === 0) { put(cx + 3, vY, cz + 3, "water", false); continue; }
      put(cx + 3 + dx, vY + 1, cz + 3 + dz, "cobblestone", false);
    }
    put(cx + 3, vY + 2, cz + 3, "oak_fence", false);
    put(cx + 3, vY + 3, cz + 3, "torch", false);
    for (const [lx, lz] of [[-6, 0], [6, 0], [0, -6], [0, 6]] as const) {
      put(cx + lx, vY + 1, cz + lz, "oak_fence", false);
      put(cx + lx, vY + 2, cz + lz, "oak_fence", false);
      put(cx + lx, vY + 3, cz + lz, "torch", false);
    }
  }
}

function genChunked(seed: number, edits: Record<string, string>, opts: GenOptions = {}): GenResult {
  const biome = (opts.biome ?? "meadow") as BiomeName;
  const w = new ChunkWorld(seed, biome, edits, opts);
  const WATER_Y = biome === "desert" ? 5 : 8;
  const topBlock = biome === "desert" ? "sand" : biome === "snow" ? "snow" : "grass";
  const cx = 32, cz = 32;
  // Spawn on the surface block closest to (32, 32) with clear space above it
  // (no tree trunk, flower or bamboo in the player's body cells).
  let spawnX = cx, spawnZ = cz, bestD = Infinity;
  for (let pass = 0; pass < 2 && bestD === Infinity; pass++) {
    for (let x = 2; x < 62; x++) for (let z = 2; z < 62; z++) {
      const h = heightAt(seed, x, z);
      const top = w.get(x, h, z);
      if (pass === 0 && top !== topBlock) continue;
      if (pass === 1 && top !== topBlock && top !== "sand") continue;
      if (w.get(x, h + 1, z) || w.get(x, h + 2, z)) continue;
      const above = w.get(x, h + 3, z) || w.get(x, h + 4, z);
      if (above) continue;
      let nearTrunk = false;
      for (let dx = -1; dx <= 1 && !nearTrunk; dx++) for (let dz = -1; dz <= 1 && !nearTrunk; dz++) {
        if (dx === 0 && dz === 0) continue;
        for (let dy = 1; dy <= 3; dy++) {
          const id = w.get(x + dx, h + dy, z + dz);
          if (id.endsWith("_log") || id.endsWith("_leaves")) { nearTrunk = true; break; }
        }
      }
      if (nearTrunk) continue;
      const d = (x - cx) ** 2 + (z - cz) ** 2;
      if (d < bestD) { bestD = d; spawnX = x; spawnZ = z; }
    }
  }
  const spawnH = heightAt(seed, spawnX, spawnZ);
  const meta: Record<string, unknown> = {};
  if (biome === "meadow") {
    meta.village = [VILLAGE.x + 0.5, villageYAt(seed) + 1.01, VILLAGE.z + 0.5] as [number, number, number];
  }
  if (opts.goal) {
    // Diamond goal pillar on a gold column, a short trek from spawn on dry land.
    let gx = spawnX, gz = spawnZ, gh = spawnH;
    outer: for (let rad = 10; rad <= 22; rad += 4) {
      for (const [dx, dz] of [[rad, 0], [-rad, 0], [0, rad], [0, -rad], [rad, rad], [-rad, -rad]] as const) {
        const px = spawnX + dx, pz = spawnZ + dz;
        if (px < 3 || pz < 3 || px > 60 || pz > 60) continue;
        const ph = heightAt(seed, px, pz);
        if (ph > WATER_Y + 1) { gx = px; gz = pz; gh = ph; break outer; }
      }
    }
    for (let y = gh + 1; y <= gh + 3; y++) w.set(gx, y, gz, "gold_block");
    w.set(gx, gh + 4, gz, "diamond_block");
    w.set(gx + 1, gh + 1, gz, "torch");
    w.set(gx - 1, gh + 1, gz, "torch");
    meta.goal = [gx, gh + 4, gz];
  }
  return { world: w, spawn: [spawnX + 0.5, spawnH + 1.01, spawnZ + 0.5], meta };
}

function island(w: World, rng: () => number, cx: number, cy: number, cz: number, r: number, withTree: boolean, topBlock = "grass") {
  for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) {
    const d = Math.sqrt(x * x + z * z);
    if (d > r) continue;
    const depth = Math.max(1, Math.floor((r - d) * 0.9));
    for (let y = 0; y <= depth; y++) {
      let id = "stone";
      if (y === 0) id = topBlock;
      else if (y <= 2) id = topBlock === "sand" ? "sand" : "dirt";
      else if (rng() < 0.03) id = "coal_ore";
      else if (rng() < 0.012) id = "diamond_ore";
      w.set(cx + x, cy - y, cz + z, id);
    }
  }
  if (withTree) tree(w, rng, cx, cy, cz);
}

function genSky(seed: number, edits: Record<string, string>, opts: GenOptions = {}): GenResult {
  const w = new World(96, 48, 96);
  const rng = makeRng(seed);
  const cy = 26;
  const topBlock = opts.biome === "desert" ? "sand" : opts.biome === "snow" ? "snow" : "grass";
  island(w, rng, 16, cy, 16, 6, true, topBlock); // spawn island
  island(w, rng, 38, cy + 1, 22, 4, true, topBlock);
  island(w, rng, 58, cy - 1, 14, 4, false, topBlock);
  island(w, rng, 70, cy + 2, 34, 5, true, topBlock);
  island(w, rng, 48, cy + 3, 52, 4, false, topBlock);
  island(w, rng, 26, cy + 1, 62, 4, true, topBlock);
  // Vault island with the diamond block prize.
  island(w, rng, 80, cy + 4, 66, 5, false, topBlock);
  w.set(80, cy + 5, 66, "gold_block");
  w.set(80, cy + 6, 66, "diamond_block");
  w.set(79, cy + 5, 66, "torch");
  w.set(81, cy + 5, 66, "torch");
  applyEdits(w, edits);
  // Spawn a few blocks from the island's tree so the player starts on open grass.
  return { world: w, spawn: [13.5, cy + 1.01, 19.5], meta: { vault: [80, cy + 6, 66] } };
}

function genParkour(seed: number, opts: GenOptions = {}): GenResult {
  const w = new World(24, 48, 220);
  const rng = makeRng(seed);
  const checkpoints: [number, number, number][] = [];
  let x = 11, y = 20, z = 4;
  // Start pad
  for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) w.set(x + dx, y, z + dz, "stone_bricks");
  checkpoints.push([x + 0.5, y + 1.01, z + 0.5]);
  const paletteMats = (opts.palette ?? []).filter((id) => id !== "gold_block" && id !== "diamond_block");
  const mats = paletteMats.length >= 3 ? paletteMats : ["stone", "oak_planks", "cobblestone", "sand", "spruce_planks", "stone_bricks", "wool_white", "wool_red", "wool_blue", "wool_yellow", "glass", "bricks"];
  const total = 46;
  for (let i = 0; i < total; i++) {
    const gap = 2 + Math.floor(rng() * 2) + (i > 30 ? 1 : 0);
    z += gap + 1;
    x += Math.floor(rng() * 5) - 2;
    x = Math.max(3, Math.min(20, x));
    y += Math.floor(rng() * 3) - 1;
    y = Math.max(14, Math.min(30, y));
    const isCheckpoint = (i + 1) % 8 === 0;
    const size = isCheckpoint ? 1 : rng() < 0.25 ? 0 : 1;
    const mat = isCheckpoint ? "gold_block" : mats[Math.floor(rng() * mats.length)]!;
    for (let dx = -size; dx <= size; dx++) for (let dz = -size; dz <= size; dz++) w.set(x + dx, y, z + dz, mat);
    if (isCheckpoint) checkpoints.push([x + 0.5, y + 1.01, z + 0.5]);
    if (rng() < 0.2) { // single-block hop stone beside the path
      w.set(x + (rng() < 0.5 ? 3 : -3), y + 1, z + 1, "stone");
    }
  }
  z += 4;
  for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) w.set(x + dx, y, z + dz, "diamond_block");
  const finish: [number, number, number] = [x, y, z];
  return { world: w, spawn: checkpoints[0]!, meta: { checkpoints, finish } };
}

function genSpleef(): GenResult {
  const w = new World(40, 24, 40);
  const cx = 19, cz = 19, fy = 14, R = 13;
  for (let x = 0; x < 40; x++) for (let z = 0; z < 40; z++) {
    const d = Math.sqrt((x - cx) ** 2 + (z - cz) ** 2);
    if (d <= R) {
      w.set(x, fy, z, "snow");
      w.set(x, fy - 1, z, "snow");
    }
    if (d > R && d <= R + 1) {
      for (let y = fy - 1; y <= fy + 3; y++) w.set(x, y, z, "glass");
    }
  }
  return { world: w, spawn: [cx + 0.5, fy + 1.01, cz + 0.5], meta: { floorY: fy, cx, cz, radius: R } };
}

function genArena(seed: number): GenResult {
  const w = new World(44, 24, 44);
  const rng = makeRng(seed);
  for (let x = 0; x < 44; x++) for (let z = 0; z < 44; z++) {
    w.set(x, 0, z, "bedrock");
    w.set(x, 1, z, (x + z) % 2 === 0 ? "stone_bricks" : "polished_stone");
    if (x === 0 || z === 0 || x === 43 || z === 43) {
      for (let y = 2; y <= 6; y++) w.set(x, y, z, "stone_bricks");
    }
  }
  // Pillars to dodge behind.
  for (const [px, pz] of [[10, 10], [33, 10], [10, 33], [33, 33], [21, 21]] as const) {
    for (let y = 2; y <= 5; y++) { w.set(px, y, pz, "cobblestone"); w.set(px + 1, y, pz, "cobblestone"); w.set(px, y, pz + 1, "cobblestone"); w.set(px + 1, y, pz + 1, "cobblestone"); }
    w.set(px, 6, pz, "torch"); w.set(px + 1, 6, pz + 1, "torch");
  }
  for (let i = 0; i < 8; i++) {
    const x = 4 + Math.floor(rng() * 36), z = 4 + Math.floor(rng() * 36);
    w.set(x, 2, z, "hay_bale");
  }
  return { world: w, spawn: [16.5, 2.01, 22.5], meta: {} };
}

function genBedwars(seed: number): GenResult {
  const w = new World(120, 48, 120);
  const rng = makeRng(seed);
  const cy = 26; // island surface height
  // Waiting platform high above mid — the public queue stands here until
  // all 16 players are in, then everyone drops to their team island.
  for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) {
    const edge = Math.abs(dx) === 4 || Math.abs(dz) === 4;
    w.set(60 + dx, 40, 60 + dz, edge ? "stone_bricks" : "glass");
  }
  w.set(60, 41, 56, "torch"); w.set(60, 41, 64, "torch");
  w.set(56, 41, 60, "torch"); w.set(64, 41, 60, "torch");
  // Mid island: emerald generator in the centre.
  island(w, rng, 60, cy, 60, 9, false);
  w.set(60, cy, 60, "emerald_ore");
  w.set(58, cy + 1, 60, "torch"); w.set(62, cy + 1, 60, "torch");
  // Four diamond islands on the diagonals.
  const diamondGens: [number, number, number][] = [];
  for (const [dx, dz] of [[-20, -20], [20, -20], [-20, 20], [20, 20]] as const) {
    island(w, rng, 60 + dx, cy, 60 + dz, 3, false);
    w.set(60 + dx, cy, 60 + dz, "diamond_block");
    diamondGens.push([60 + dx + 0.5, cy + 1, 60 + dz + 0.5]);
  }
  // Team islands on the four sides. The player is always Red (team 0).
  const defs: { id: string; name: string; color: string; bedBlock: string; wool: string; cx: number; cz: number; bedOff: [number, number]; spawnOff: [number, number] }[] = [
    { id: "red", name: "Red", color: "#d84a4a", bedBlock: "bed_red", wool: "wool_red", cx: 60, cz: 14, bedOff: [0, -2], spawnOff: [2, 2] },
    { id: "blue", name: "Blue", color: "#3d8fe8", bedBlock: "bed_blue", wool: "wool_blue", cx: 60, cz: 106, bedOff: [0, 2], spawnOff: [-2, -2] },
    { id: "green", name: "Green", color: "#37b95f", bedBlock: "bed_green", wool: "wool_green", cx: 14, cz: 60, bedOff: [-2, 0], spawnOff: [2, -2] },
    { id: "yellow", name: "Yellow", color: "#f2c230", bedBlock: "bed_yellow", wool: "wool_yellow", cx: 106, cz: 60, bedOff: [2, 0], spawnOff: [-2, 2] },
  ];
  const teams: BedwarsTeam[] = defs.map((d) => {
    island(w, rng, d.cx, cy, d.cz, 6, false);
    // Team-coloured wool ring so each base reads at a distance.
    for (let dx = -6; dx <= 6; dx++) for (let dz = -6; dz <= 6; dz++) {
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist > 5.4 && dist <= 6.2 && w.get(d.cx + dx, cy, d.cz + dz)) w.set(d.cx + dx, cy, d.cz + dz, d.wool);
    }
    const bedPos: [number, number, number] = [d.cx + d.bedOff[0], cy + 1, d.cz + d.bedOff[1]];
    w.set(bedPos[0], bedPos[1], bedPos[2], d.bedBlock);
    // Generator pads: marked floor blocks; standing near them collects.
    w.set(d.cx - 3, cy, d.cz, "polished_stone"); // iron pad
    w.set(d.cx + 3, cy, d.cz, "gold_block"); // gold pad
    w.set(d.cx, cy + 1, d.cz + (d.id === "red" ? 3 : d.id === "blue" ? -3 : 0), "torch");
    return {
      id: d.id, name: d.name, color: d.color, bedBlock: d.bedBlock, wool: d.wool,
      spawn: [d.cx + d.spawnOff[0] + 0.5, cy + 1.01, d.cz + d.spawnOff[1] + 0.5],
      bedPos,
      ironGen: [d.cx - 3 + 0.5, cy + 1, d.cz + 0.5],
      goldGen: [d.cx + 3 + 0.5, cy + 1, d.cz + 0.5],
    };
  });
  return {
    world: w,
    spawn: [60.5, 41.01, 60.5], // queue platform; the engine moves the player to Red at match start
    meta: {
      teams,
      diamondGens,
      emeraldGen: [60.5, cy + 1, 60.5] as [number, number, number],
      lobby: [60.5, 41.01, 60.5] as [number, number, number],
    },
  };
}

function applyEdits(w: World, edits: Record<string, string>) {
  for (const [key, id] of Object.entries(edits)) {
    const [x, y, z] = key.split(",").map(Number);
    if (x !== undefined && y !== undefined && z !== undefined) w.set(x, y, z, id);
  }
}

function genEggwars(seed: number): GenResult {
  const w = new World(120, 48, 120);
  const rng = makeRng(seed);
  const cy = 26;
  // Mid island: emerald generator in the centre.
  island(w, rng, 60, cy, 60, 7, false);
  w.set(60, cy, 60, "emerald_ore");
  w.set(58, cy + 1, 60, "torch"); w.set(62, cy + 1, 60, "torch");
  // Four diamond islands on the diagonals.
  const diamondGens: [number, number, number][] = [];
  for (const [dx, dz] of [[-18, -18], [18, -18], [-18, 18], [18, 18]] as const) {
    island(w, rng, 60 + dx, cy, 60 + dz, 3, false);
    w.set(60 + dx, cy, 60 + dz, "diamond_block");
    diamondGens.push([60 + dx + 0.5, cy + 1, 60 + dz + 0.5]);
  }
  // Team islands on the four sides. The player is always Red (team 0).
  // The "bed" of Egg Wars is a dragon egg on a stone pedestal.
  const defs: { id: string; name: string; color: string; bedBlock: string; wool: string; cx: number; cz: number; spawnOff: [number, number] }[] = [
    { id: "red", name: "Red", color: "#d84a4a", bedBlock: "dragon_egg", wool: "wool_red", cx: 60, cz: 16, spawnOff: [2, 2] },
    { id: "blue", name: "Blue", color: "#3d8fe8", bedBlock: "dragon_egg", wool: "wool_blue", cx: 60, cz: 104, spawnOff: [-2, -2] },
    { id: "green", name: "Green", color: "#37b95f", bedBlock: "dragon_egg", wool: "wool_green", cx: 16, cz: 60, spawnOff: [2, -2] },
    { id: "yellow", name: "Yellow", color: "#f2c230", bedBlock: "dragon_egg", wool: "wool_yellow", cx: 104, cz: 60, spawnOff: [-2, 2] },
  ];
  const teams: BedwarsTeam[] = defs.map((d) => {
    island(w, rng, d.cx, cy, d.cz, 5, false);
    for (let dx = -5; dx <= 5; dx++) for (let dz = -5; dz <= 5; dz++) {
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist > 4.4 && dist <= 5.2 && w.get(d.cx + dx, cy, d.cz + dz)) w.set(d.cx + dx, cy, d.cz + dz, d.wool);
    }
    // Egg pedestal at the island centre.
    w.set(d.cx, cy + 1, d.cz, "stone_bricks");
    const bedPos: [number, number, number] = [d.cx, cy + 2, d.cz];
    w.set(bedPos[0], bedPos[1], bedPos[2], d.bedBlock);
    w.set(d.cx - 3, cy, d.cz, "polished_stone"); // iron pad
    w.set(d.cx + 3, cy, d.cz, "gold_block"); // gold pad
    return {
      id: d.id, name: d.name, color: d.color, bedBlock: d.bedBlock, wool: d.wool,
      spawn: [d.cx + d.spawnOff[0] + 0.5, cy + 1.01, d.cz + d.spawnOff[1] + 0.5],
      bedPos,
      ironGen: [d.cx - 3 + 0.5, cy + 1, d.cz + 0.5],
      goldGen: [d.cx + 3 + 0.5, cy + 1, d.cz + 0.5],
    };
  });
  const red = teams[0]!;
  return {
    world: w,
    spawn: red.spawn,
    meta: {
      teams,
      diamondGens,
      emeraldGen: [60.5, cy + 1, 60.5] as [number, number, number],
      lobby: red.spawn,
    },
  };
}

function genBridgeDuels(): GenResult {
  const w = new World(64, 36, 64);
  const y = 16; // platform level
  const buildIsland = (cz: number) => {
    for (let x = 27; x <= 37; x++) for (let z = cz - 5; z <= cz + 5; z++) {
      w.set(x, y, z, "stone_bricks");
      w.set(x, y - 1, z, "stone");
      if (Math.abs(x - 32) <= 2 && Math.abs(z - cz) <= 2) w.set(x, y - 2, z, "stone");
    }
  };
  buildIsland(10); // your island (south)
  buildIsland(54); // rival island (north)
  // Goal pads: a gold block in each island floor — stand on the rival's to score.
  w.set(32, y, 7, "gold_block");
  w.set(32, y, 57, "gold_block");
  w.set(30, y + 1, 10, "torch"); w.set(34, y + 1, 10, "torch");
  w.set(30, y + 1, 54, "torch"); w.set(34, y + 1, 54, "torch");
  // A 3-wide plank bridge with two gaps to cross (or rebuild).
  for (let z = 16; z <= 48; z++) {
    if ((z >= 25 && z <= 28) || (z >= 37 && z <= 40)) continue;
    for (let x = 31; x <= 33; x++) w.set(x, y, z, "oak_planks");
  }
  return {
    world: w,
    spawn: [32.5, y + 1.01, 12.5],
    meta: {
      yourGoal: [32.5, y + 1, 7.5] as [number, number, number],
      enemyGoal: [32.5, y + 1, 57.5] as [number, number, number],
      yourSpawn: [32.5, y + 1.01, 12.5] as [number, number, number],
      enemySpawn: [32.5, y + 1.01, 51.5] as [number, number, number],
    },
  };
}

function genOneBlock(): GenResult {
  const w = new World(32, 48, 32);
  w.set(16, 24, 16, "grass");
  return { world: w, spawn: [16.5, 25.01, 16.5], meta: { oneBlock: [16, 24, 16] as [number, number, number] } };
}

export function generate(mode: ModeId, seed: number, edits: Record<string, string>, opts: GenOptions = {}): GenResult {
  switch (mode) {
    case "survival": return opts.biome === "islands" ? genSky(seed, edits, opts) : genChunked(seed, edits, opts);
    case "creative": return opts.biome === "islands" ? genSky(seed, edits, opts) : genChunked(seed, edits, opts);
    case "sky": return genSky(seed, edits, opts);
    case "parkour": return genParkour(seed, opts);
    case "spleef": return genSpleef();
    case "arena": return genArena(seed);
    case "bedwars": return genBedwars(seed);
    case "eggwars": return genEggwars(seed);
    case "bridgeduels": return genBridgeDuels();
    case "oneblock": return genOneBlock();
  }
}
