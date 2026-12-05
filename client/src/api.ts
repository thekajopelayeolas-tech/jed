// Local data layer for the standalone Voxelcraft rebuild.
//
// This replaces the original's server actions with the same operations
// running entirely on this device, in the browser's local storage:
//   signUp / logIn / logOut / getAccount  — local sign-in profiles
//   getRecords / saveRecord / addCoins    — per-profile records and coins
//   listCreations / saveCreation / deleteCreation — per-profile creations
//   generateGameDraft / generateModDraft  — offline draft designer (the
//     original asked a server AI; this one designs from the same rules
//     and value ranges locally, with no network call)
//
// Profiles mirror the original's rules: usernames are 3–20 characters of
// letters, numbers and underscores; passwords are at least 6 characters
// and are never stored in plain text — each profile keeps a random salt
// and a PBKDF2-HMAC-SHA256 hash, exactly as the original server did.
// Session tokens are random; only their SHA-256 hash is kept. User id 0
// is the guest profile used when nobody is signed in. Profiles, records
// and creations never leave this device and are not shared between
// browsers or computers.

import {
  defaultGameConfig, defaultModConfig, sanitizeGameConfig, sanitizeModConfig,
  type Creation, type GameConfig, type ModConfig,
} from "./game/creator";
import type { ModeId } from "./game/worldgen";

export type RecordKeyName =
  | "parkour_best_ms" | "spleef_wins" | "arena_best_wave" | "sky_diamonds"
  | "bedwars_wins" | "eggwars_wins" | "bridgeduels_wins" | "coins";

interface LocalUser { id: number; username: string; salt: string; hash: string }
interface LocalSession { tokenHash: string; userId: number; expiresAt: number }
interface LocalRecord { userId: number; key: string; value: number }
interface LocalCreation extends Creation { userId: number }
interface LocalDb {
  users: LocalUser[];
  sessions: LocalSession[];
  records: LocalRecord[];
  creations: LocalCreation[];
  nextUserId: number;
  nextCreationId: number;
}

const DB_KEY = "voxelcraft:localdb:v1";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function emptyDb(): LocalDb {
  return { users: [], sessions: [], records: [], creations: [], nextUserId: 1, nextCreationId: 1 };
}

function loadDb(): LocalDb {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalDb>;
      if (Array.isArray(parsed.users) && Array.isArray(parsed.creations)) {
        return { ...emptyDb(), ...parsed } as LocalDb;
      }
    }
  } catch { /* storage unavailable — fall through to a fresh in-memory db */ }
  return emptyDb();
}

let dbCache: LocalDb | null = null;
function db(): LocalDb {
  if (!dbCache) dbCache = loadDb();
  return dbCache;
}
function persist(): void {
  try { localStorage.setItem(DB_KEY, JSON.stringify(db())); } catch { /* keep playing in-memory */ }
}

const textEnc = new TextEncoder();
const toHex = (bytes: Uint8Array): string =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const fromHex = (hex: string): Uint8Array => {
  const out = new Uint8Array(Math.floor(hex.length / 2));
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
};
async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", textEnc.encode(text));
  return toHex(new Uint8Array(digest));
}
async function hashPassword(password: string, saltHex: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", textEnc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: fromHex(saltHex), iterations: 100_000, hash: "SHA-256" },
    key, 256,
  );
  return toHex(new Uint8Array(bits));
}
function sameHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function resolveUserId(token: string | undefined): Promise<number> {
  if (!token) return 0;
  const hash = await sha256Hex(token);
  const session = db().sessions.find((s) => s.tokenHash === hash);
  if (!session || session.expiresAt <= Date.now()) return 0;
  return session.userId;
}

async function createSession(userId: number): Promise<string> {
  const token = toHex(crypto.getRandomValues(new Uint8Array(32)));
  db().sessions.push({ tokenHash: await sha256Hex(token), userId, expiresAt: Date.now() + SESSION_TTL_MS });
  persist();
  return token;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const slugId = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);

// ---- Offline draft designer (stands in for the original's server AI) ----
function titleWords(prompt: string): string[] {
  const stop = new Set(["a", "an", "the", "with", "and", "of", "in", "on", "to", "my", "make", "game", "mod", "please"]);
  return prompt.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/\s+/)
    .filter((w) => w && !stop.has(w)).slice(0, 3);
}
function titleCase(words: string[]): string {
  return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

function designGame(prompt: string, template: GameConfig["template"], biome: GameConfig["biome"]): GameConfig {
  const p = prompt.toLowerCase();
  const cfg = defaultGameConfig();
  cfg.template = template;
  cfg.biome = biome;
  if (/snow|winter|frozen/.test(p)) cfg.biome = "snow";
  else if (/desert|sand|pyramid/.test(p)) cfg.biome = "desert";
  else if (/jungle|rainforest/.test(p)) cfg.biome = "jungle";
  else if (/island|ocean|floating/.test(p)) cfg.biome = "islands";
  if (/parkour|race|jump/.test(p)) { cfg.template = "parkour"; cfg.winCondition = "finish"; cfg.timerSec = 180; }
  else if (/wave|arena|zombie|survive/.test(p)) { cfg.template = "arena"; cfg.winCondition = "waves"; cfg.goalCount = 5; }
  else if (/spleef/.test(p)) { cfg.template = "spleef"; cfg.winCondition = "last_standing"; }
  else if (/sky|floating island/.test(p)) { cfg.template = "sky"; }
  else if (/collect|gather/.test(p)) { cfg.winCondition = "collect"; }
  else if (/vault|treasure|break into/.test(p)) { cfg.winCondition = "vault"; }
  if (/diamond/.test(p)) cfg.goalItem = "diamond";
  else if (/emerald/.test(p)) cfg.goalItem = "emerald";
  else if (/gold/.test(p)) cfg.goalItem = "gold_ingot";
  if (/low gravity|floaty|moon/.test(p)) { cfg.gravity = 0.6; cfg.jump = 1.3; }
  if (/fast|speed/.test(p)) cfg.speed = 1.4;
  if (/hard|difficult/.test(p)) cfg.botDifficulty = "hard";
  if (/easy|chill|relaxed/.test(p)) cfg.botDifficulty = "easy";
  const skins: Record<string, string> = {
    snow: "#dceefb", desert: "#f2d38a", jungle: "#7ec850", islands: "#87c5eb", meadow: "#87c5eb",
  };
  cfg.skyColor = skins[cfg.biome] ?? cfg.skyColor;
  return sanitizeGameConfig(cfg);
}

function designMod(prompt: string): ModConfig {
  const p = prompt.toLowerCase();
  const words = titleWords(prompt);
  const theme = slugId(words[0] ?? "crystal") || "crystal";
  const themeName = titleCase([theme]) || "Crystal";
  const palette = ["#b04ae8", "#f2c14e", "#4ae8c8", "#e84a7a", "#4a7ae8"];
  let hash = 0;
  for (const ch of theme) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const color = palette[hash % palette.length]!;
  const blockId = `mod_${theme}_block`;
  const itemKind: ModItemDefKind = /sword|blade/.test(p) ? "sword" : /food|snack|eat/.test(p) ? "food" : "gem";
  const itemId = `mod_${theme}_${itemKind === "sword" ? "sword" : itemKind === "food" ? "snack" : "gem"}`;
  const cfg = defaultModConfig();
  cfg.blocks = [{ id: blockId, name: `${themeName} Block`, color, hardness: 2 }];
  cfg.items = [{
    id: itemId,
    name: `${themeName} ${itemKind === "sword" ? "Sword" : itemKind === "food" ? "Snack" : "Gem"}`,
    color, kind: itemKind,
    food: itemKind === "food" ? 6 : 0,
    damage: itemKind === "sword" ? 8 : 0,
  }];
  cfg.recipes = [{ out: blockId, outCount: 1, needs: { stone: 4, coal: 1 } }];
  if (/low gravity|floaty|moon/.test(p)) { cfg.gravity = 0.6; cfg.jump = 1.3; }
  if (/fast|speed/.test(p)) cfg.speed = 1.4;
  return sanitizeModConfig(cfg);
}
type ModItemDefKind = "gem" | "food" | "sword";

export const api = {
  async signUp(args: { username: string; password: string }): Promise<{ ok: true; token: string; username: string }> {
    const username = args.username.trim().toLowerCase();
    if (username.length < 3 || username.length > 20) throw new Error("Usernames are 3 to 20 characters.");
    if (!/^[a-z0-9_]+$/.test(username)) throw new Error("Usernames use letters, numbers and underscores only.");
    if (args.password.length < 6 || args.password.length > 72) throw new Error("Pick a password of at least 6 characters.");
    if (db().users.some((u) => u.username === username)) throw new Error("That username is taken — try another one.");
    const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
    const user: LocalUser = { id: db().nextUserId++, username, salt, hash: await hashPassword(args.password, salt) };
    db().users.push(user);
    persist();
    const token = await createSession(user.id);
    return { ok: true, token, username };
  },

  async logIn(args: { username: string; password: string }): Promise<{ ok: true; token: string; username: string }> {
    const username = args.username.trim().toLowerCase();
    const user = db().users.find((u) => u.username === username);
    // Same message for unknown user and wrong password.
    if (!user) throw new Error("Username or password doesn't match.");
    const hash = await hashPassword(args.password, user.salt);
    if (!sameHex(hash, user.hash)) throw new Error("Username or password doesn't match.");
    const token = await createSession(user.id);
    return { ok: true, token, username: user.username };
  },

  async logOut(args: { token: string }): Promise<{ ok: true }> {
    const hash = await sha256Hex(args.token);
    const d = db();
    d.sessions = d.sessions.filter((s) => s.tokenHash !== hash);
    persist();
    return { ok: true };
  },

  async getAccount(args: { token: string }): Promise<{ username: string | null }> {
    const userId = await resolveUserId(args.token);
    if (userId === 0) return { username: null };
    return { username: db().users.find((u) => u.id === userId)?.username ?? null };
  },

  async getRecords(args: { token?: string }): Promise<{ records: { key: string; value: number }[] }> {
    const userId = await resolveUserId(args.token);
    return {
      records: db().records.filter((r) => r.userId === userId).map((r) => ({ key: r.key, value: r.value })),
    };
  },

  async saveRecord(args: { key: RecordKeyName; value: number; token?: string }): Promise<{ ok: true; stored: number }> {
    const userId = await resolveUserId(args.token);
    const value = clamp(Number.isFinite(args.value) ? args.value : 0, 0, 1_000_000_000);
    const existing = db().records.find((r) => r.userId === userId && r.key === args.key);
    const prev = existing?.value;
    // Parkour time is lower-is-better; everything else is higher-is-better.
    const better = prev === undefined || (args.key === "parkour_best_ms" ? value < prev : value > prev);
    const stored = better ? value : (prev ?? value);
    if (better) {
      if (existing) existing.value = value;
      else db().records.push({ userId, key: args.key, value });
      persist();
    }
    return { ok: true, stored };
  },

  async addCoins(args: { delta: number; token?: string }): Promise<{ ok: true; coins: number }> {
    const userId = await resolveUserId(args.token);
    const delta = Math.round(clamp(args.delta, -100_000, 100_000));
    const existing = db().records.find((r) => r.userId === userId && r.key === "coins");
    const next = clamp((existing?.value ?? 0) + delta, 0, 100_000_000);
    if (existing) existing.value = next;
    else db().records.push({ userId, key: "coins", value: next });
    persist();
    return { ok: true, coins: next };
  },

  async listCreations(args: { token?: string }): Promise<{ creations: Creation[] }> {
    const userId = await resolveUserId(args.token);
    const creations = db().creations
      .filter((c) => c.userId === userId)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map(({ userId: _drop, ...rest }) => rest);
    return { creations };
  },

  async saveCreation(args: {
    id?: number; kind: "game" | "mod"; name: string; description: string;
    config: string; isPublic: boolean; enabled: boolean; token?: string;
  }): Promise<{ ok: true; id: number }> {
    let parsed: unknown;
    try { parsed = JSON.parse(args.config); } catch {
      throw new Error("That creation's settings could not be read. Try generating it again.");
    }
    if (!parsed || typeof parsed !== "object") {
      throw new Error("Some settings in that creation are out of range. Open it in the editor and check the values.");
    }
    const clean = args.kind === "game" ? sanitizeGameConfig(parsed) : sanitizeModConfig(parsed);
    const configJson = JSON.stringify(clean);
    const userId = await resolveUserId(args.token);
    const d = db();
    if (args.id !== undefined) {
      const existing = d.creations.find((c) => c.id === args.id);
      if (!existing || existing.kind !== args.kind || existing.userId !== userId) {
        throw new Error("That creation no longer exists.");
      }
      Object.assign(existing, {
        name: args.name.slice(0, 80), description: args.description.slice(0, 500),
        config: configJson, isPublic: args.isPublic, enabled: args.enabled, updatedAt: Date.now(),
      });
      persist();
      return { ok: true, id: args.id };
    }
    const creation: LocalCreation = {
      id: d.nextCreationId++, userId, kind: args.kind,
      name: args.name.slice(0, 80), description: args.description.slice(0, 500),
      config: configJson, isPublic: args.isPublic, enabled: args.enabled, updatedAt: Date.now(),
    };
    d.creations.push(creation);
    persist();
    return { ok: true, id: creation.id };
  },

  async deleteCreation(args: { id: number; token?: string }): Promise<{ ok: true }> {
    const userId = await resolveUserId(args.token);
    const d = db();
    d.creations = d.creations.filter((c) => !(c.id === args.id && c.userId === userId));
    persist();
    return { ok: true };
  },

  async generateGameDraft(args: {
    prompt: string; template: ModeId; biome: GameConfig["biome"];
  }): Promise<{ name: string; description: string; config: GameConfig }> {
    const prompt = args.prompt.trim();
    if (prompt.length < 3) throw new Error("Tell the designer a little more — at least a few words about your game.");
    const config = designGame(prompt, args.template, args.biome);
    const words = titleWords(prompt);
    const name = (titleCase(words) || "My Game").slice(0, 60);
    const goalText: Record<GameConfig["winCondition"], string> = {
      sandbox: "Explore and build freely — there is no win condition.",
      vault: "Break into the vault block to win.",
      collect: `Collect ${config.goalCount} of the goal item to win.`,
      waves: `Survive ${config.goalCount} arena waves to win.`,
      finish: "Race to the finish pad before the timer runs out.",
      last_standing: "Be the last player standing as the floor falls away.",
    };
    return {
      name,
      description: `A ${config.biome} ${config.template} game from your idea: “${prompt.slice(0, 120)}”. ${goalText[config.winCondition]}`,
      config,
    };
  },

  async generateModDraft(args: { prompt: string }): Promise<{ name: string; description: string; config: ModConfig }> {
    const prompt = args.prompt.trim();
    if (prompt.length < 3) throw new Error("Tell the designer a little more — at least a few words about your mod.");
    const config = designMod(prompt);
    const words = titleWords(prompt);
    const name = (`${titleCase(words) || "Crystal"} Mod`).slice(0, 60);
    return {
      name,
      description: `A mod from your idea: “${prompt.slice(0, 120)}”. It adds ${config.blocks[0]?.name ?? "a custom block"} and ${config.items[0]?.name ?? "a custom item"}, with a recipe to craft them.`,
      config,
    };
  },
};

export type Actions = typeof api;
