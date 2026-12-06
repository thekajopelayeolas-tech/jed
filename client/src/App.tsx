import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Engine, type CustomSpec, type PlayerSaveState, type RecordKey, type Settings } from "./game/engine";
import { MODE_INFO, type ModeId } from "./game/worldgen";
import { GameScreen, type KitId } from "./game/GameScreen";
import { ItemIcon } from "./game/ui";
import { Studio } from "./game/Studio";
import { SKINS, skinById } from "./game/skins";
import {
applyModConfig, modsFor, parseGameConfig, parseModConfig, resolveEffects,
type Creation, type ModEffects,
} from "./game/creator";
import { BUILTIN_MODS, MOD_CATEGORIES, resolveBuiltinEffects, mergeEffects, tintsForMods } from "./game/mods";
import { CAPES, TRAILS, HAIR_STYLES, HAIR_COLORS, HATS, OUTFITS, capeById, type CapeDef, type TrailDef } from "./game/cosmetics";
import { setTextureTints } from "./game/textures";
import {
ACHIEVEMENTS, ACHIEVEMENT_HOWTO, SHOP_BUNDLES, activityMatches, dailyQuestsFor, weeklyQuestsFor, weekKeyOf,
type QuestDef,
} from "./game/quests";

// Standalone rebuild: form-field props are plain HTML in this edition.
const FIELDS = new Proxy({}, { get: () => new Proxy({}, { get: () => ({}) }) }) as any;
function SafeAreaTopScrim(_props: { backgroundColor?: string }) { return null; }

const LS_SETTINGS = "voxelcraft:settings:v1";
const LS_SAVES = "voxelcraft:saves:v1";
const LS_PLAYER_STATES = "voxelcraft:player-states:v1";
const LS_CHESTS = "voxelcraft:chests:v1";
const LS_SKINS = "voxelcraft:skins:v1";
const LS_DAILY = "voxelcraft:daily:v1";
const LS_BUILTIN_MODS = "voxelcraft:builtin-mods:v1";
const LS_QUESTS = "voxelcraft:quests:v1";
const LS_PENDING = "voxelcraft:pending:v1";
const LS_COSMETICS = "voxelcraft:cosmetics:v1";
const LS_PLAYTIME = "voxelcraft:playtime:v1";

// Accounts: the session token itself is stored un-namespaced; every other
// saved key (settings, worlds, quests, skins, cosmetics…) is namespaced
// per account, so each signed-in player keeps their own progress on this
// device while the guest profile keeps the original keys untouched.
const LS_ACCOUNT = "voxelcraft:account:v1";
interface StoredAccount { token: string; username: string }
function readStoredAccount(): StoredAccount | null {
  try {
    const raw = localStorage.getItem(LS_ACCOUNT);
    if (raw) {
      const p = JSON.parse(raw) as Partial<StoredAccount>;
      if (typeof p.token === "string" && p.token && typeof p.username === "string" && p.username) {
        return { token: p.token, username: p.username };
      }
    }
  } catch { /* no stored session */ }
  return null;
}
const bootAccount = readStoredAccount();
let lsSuffix = bootAccount ? `@u:${bootAccount.username}` : "";
function lsKey(base: string): string { return base + lsSuffix; }

interface CosmeticsOwned { capes: string[]; trails: string[] }
function loadCosmetics(): CosmeticsOwned {
  try {
    const raw = localStorage.getItem(lsKey(LS_COSMETICS));
    if (raw) {
      const p = JSON.parse(raw) as Partial<CosmeticsOwned>;
      return {
        capes: Array.isArray(p.capes) ? p.capes.filter((id) => CAPES.some((c) => c.id === id)) : ["traveller"],
        trails: Array.isArray(p.trails) ? p.trails.filter((id) => TRAILS.some((t) => t.id === id)) : [],
      };
    }
  } catch { /* fresh */ }
  return { capes: ["traveller"], trails: [] };
}
function loadPlaytime(): number {
  try {
    const n = Number(localStorage.getItem(lsKey(LS_PLAYTIME)) ?? 0);
    return Number.isFinite(n) && n >= 0 ? Math.min(599, Math.floor(n)) : 0;
  } catch { return 0; }
}

/** Built-in mod choices per world key (mode id, or custom-<creation id>). */
function loadBuiltinMods(): Record<string, string[]> {
  try {
    const raw = localStorage.getItem(lsKey(LS_BUILTIN_MODS));
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, string[]>;
      const valid = new Set(BUILTIN_MODS.map((m) => m.id));
      const out: Record<string, string[]> = {};
      for (const [k, ids] of Object.entries(parsed)) out[k] = (ids ?? []).filter((id) => valid.has(id));
      return out;
    }
  } catch { /* fresh start */ }
  return {};
}

interface QuestState {
  dailyKey: string;
  weeklyKey: string;
  progress: Record<string, number>;
  claimed: string[];
  achProgress: Record<string, number>;
  achClaimed: string[];
}
function loadQuestState(): QuestState {
  const fresh: QuestState = { dailyKey: todayKey(), weeklyKey: weekKeyOf(new Date()), progress: {}, claimed: [], achProgress: {}, achClaimed: [] };
  try {
    const raw = localStorage.getItem(lsKey(LS_QUESTS));
    if (raw) {
      const s = { ...fresh, ...(JSON.parse(raw) as QuestState) };
      // New day / week: last period's quest progress and claims reset.
      if (s.dailyKey !== fresh.dailyKey) {
        for (const q of [...dailyQuestsFor(s.dailyKey)]) { delete s.progress[q.id]; }
        s.claimed = s.claimed.filter((id) => !id.startsWith("d-"));
        s.dailyKey = fresh.dailyKey;
      }
      if (s.weeklyKey !== fresh.weeklyKey) {
        for (const q of [...weeklyQuestsFor(s.weeklyKey)]) { delete s.progress[q.id]; }
        s.claimed = s.claimed.filter((id) => !id.startsWith("w-"));
        s.weeklyKey = fresh.weeklyKey;
      }
      return s;
    }
  } catch { /* fresh start */ }
  return fresh;
}
function loadPending(): { items: Record<string, number>; xp: number } {
  try {
    const raw = localStorage.getItem(lsKey(LS_PENDING));
    if (raw) return JSON.parse(raw) as { items: Record<string, number>; xp: number };
  } catch { /* fresh start */ }
  return { items: {}, xp: 0 };
}

const NEWS: { date: string; tag: string; title: string; body: string }[] = [
  { date: "Dec 4, 2026", tag: "Update", title: "One combined game — Chrome edition merged in", body: "Both editions are now one game: the Chrome edition's polished shine is on every panel (turn it off in Settings), ender chests open one shared personal stash, hoppers open for loading, and cake can be set down and eaten a slice at a time." },
  { date: "Dec 4, 2026", tag: "Guide", title: "Survival guide + quest steps are here", body: "Every quest now has a How to complete button with step-by-step instructions. In Survival, the new Guide walks you from your first tree to iron gear — and mining now follows real pickaxe tiers: the wrong pickaxe is slow and drops nothing." },
  { date: "Dec 4, 2026", tag: "Update", title: "The Everything Update is here", body: "Villagers and trading, horses, boats and minecarts, crossbows and tridents, blast furnaces, smokers, stonecutters, anvils — plus carrots, melons, sugar cane and cactus farming." },
  { date: "Dec 4, 2026", tag: "Mods", title: "108 built-in mods arrive", body: "Guns, lucky blocks, five TNT variants, new ores, jetpacks, grappling hooks and texture packs. Toggle them per world in the Mods catalogue below." },
  { date: "Dec 3, 2026", tag: "Quests", title: "The quest board is open", body: "Daily and weekly quests now pay coins for mining, crafting, farming, trading and winning. Spend coins on skins and shop bundles." },
  { date: "Dec 2, 2026", tag: "Spotlight", title: "Mod spotlight: Guns", body: "Pistol, rifle, shotgun and sniper — each with its own magazine, reload and recoil. Craft one at a crafting table with the Guns mod on." },
  { date: "Dec 1, 2026", tag: "World", title: "A village grows at spawn", body: "Survival worlds now grow a village near spawn with farmers, librarians, blacksmiths and more, all ready to trade emeralds." },
];

interface ModeSave { seed: number; edits: Record<string, string> }
type Saves = Record<string, ModeSave>;
type PlayerSaves = Record<string, PlayerSaveState>;

function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(lsKey(LS_SETTINGS));
    if (raw) return { sensitivity: 1, fov: 75, sound: true, renderDistance: 3, skin: "classic", chromeShine: true, ...JSON.parse(raw) };
  } catch { /* fresh start */ }
  return { sensitivity: 1, fov: 75, sound: true, renderDistance: 3, skin: "classic", chromeShine: true };
}
function loadUnlockedSkins(): string[] {
  try {
    const raw = localStorage.getItem(lsKey(LS_SKINS));
    if (raw) {
      const ids = JSON.parse(raw) as string[];
      if (Array.isArray(ids)) return ids.filter((id) => SKINS.some((s) => s.id === id));
    }
  } catch { /* fresh start */ }
  return [];
}
function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function loadSaves(): Saves {
  try {
    const raw = localStorage.getItem(lsKey(LS_SAVES));
    if (raw) return JSON.parse(raw) as Saves;
  } catch { /* fresh start */ }
  return {};
}
function loadPlayerSaves(): PlayerSaves {
  try {
    const raw = localStorage.getItem(lsKey(LS_PLAYER_STATES));
    if (raw) return JSON.parse(raw) as PlayerSaves;
  } catch { /* fresh player state */ }
  return {};
}
function freshSave(): ModeSave {
  return { seed: Math.floor(Math.random() * 900000) + 1000, edits: {} };
}
/** Chest contents per world key, then per chest position ("x,y,z"). */
type ChestStore = Record<string, Record<string, Record<string, number>>>;
function loadChests(): ChestStore {
  try {
    const raw = localStorage.getItem(lsKey(LS_CHESTS));
    if (raw) return JSON.parse(raw) as ChestStore;
  } catch { /* fresh start */ }
  return {};
}

const MODE_ICONS: Record<ModeId, string> = {
  survival: "grass",
  creative: "diamond_block",
  sky: "gold_block",
  parkour: "wool_yellow",
  spleef: "snow",
  arena: "iron_sword",
  bedwars: "bed_red",
  eggwars: "dragon_egg",
  bridgeduels: "oak_planks",
  oneblock: "chest",
};
const MODE_ORDER: ModeId[] = ["survival", "creative", "sky", "parkour", "spleef", "arena", "bedwars", "eggwars", "bridgeduels", "oneblock"];
const PERSISTED: ModeId[] = ["survival", "creative", "sky", "parkour", "oneblock"];

const KITS: { id: KitId; name: string; desc: string; icon: string }[] = [
  { id: "knight", name: "Knight", desc: "Iron sword, shield and hearty food. Tough armour, steady damage.", icon: "iron_sword" },
  { id: "archer", name: "Archer", desc: "Bow with 40 arrows plus a stone sword for close calls.", icon: "bow" },
  { id: "builder", name: "Builder", desc: "64 cobblestone and 32 planks to wall off the bots, plus a stone sword.", icon: "cobblestone" },
];

type Screen =
  | { type: "mode"; mode: ModeId; session: number }
  | { type: "custom"; creation: Creation; session: number };

export function App() {
  const [screen, setScreen] = useState<Screen | null>(() => null);
  const [studioTab, setStudioTab] = useState<"game" | "mod" | "mine" | "discover" | null>(null);
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [saves, setSaves] = useState<Saves>(loadSaves);
  const [playerSaves, setPlayerSaves] = useState<PlayerSaves>(loadPlayerSaves);
  const [chestStore, setChestStore] = useState<ChestStore>(loadChests);
  const [kitPick, setKitPick] = useState(false);
  const [kit, setKit] = useState<KitId>("knight");
  const [unlockedSkins, setUnlockedSkins] = useState<string[]>(loadUnlockedSkins);
  const [dailyClaimed, setDailyClaimed] = useState<boolean>(() => {
    try { return localStorage.getItem(lsKey(LS_DAILY)) === todayKey(); } catch { return false; }
  });
  const [builtinMods, setBuiltinMods] = useState<Record<string, string[]>>(loadBuiltinMods);
  const [modsWorld, setModsWorld] = useState<string>("survival");
  const [modSearch, setModSearch] = useState("");
  const [modCat, setModCat] = useState<string>("All");
  const [questState, setQuestState] = useState<QuestState>(loadQuestState);
  const [pending, setPending] = useState(loadPending);
  const [cosmetics, setCosmetics] = useState<CosmeticsOwned>(loadCosmetics);
  const [playSecs, setPlaySecs] = useState<number>(loadPlaytime);
  const [sessionRewards, setSessionRewards] = useState<{ items: Record<string, number>; xp: number } | null>(null);
  const [toasts, setToasts] = useState<{ id: number; text: string }[]>([]);
  const [confirmResetWorlds, setConfirmResetWorlds] = useState(false);
  const queryClient = useQueryClient();

  const pushToast = (text: string) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-3), { id, text }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 6000);
  };

  // ---- Accounts ------------------------------------------------------
  const [account, setAccount] = useState<StoredAccount | null>(bootAccount);
  const [authName, setAuthName] = useState("");
  const [authPass, setAuthPass] = useState("");
  const [authError, setAuthError] = useState("");
  /** Switch the whole app — server records/creations and every local
   * save — to another account's data, or back to the guest profile. */
  const applyAccount = (next: StoredAccount | null) => {
    lsSuffix = next ? `@u:${next.username}` : "";
    try {
      if (next) localStorage.setItem(LS_ACCOUNT, JSON.stringify(next));
      else localStorage.removeItem(LS_ACCOUNT);
    } catch { /* private mode */ }
    setAccount(next);
    setSettings(loadSettings());
    setSaves(loadSaves());
    setPlayerSaves(loadPlayerSaves());
    setChestStore(loadChests());
    setUnlockedSkins(loadUnlockedSkins());
    try { setDailyClaimed(localStorage.getItem(lsKey(LS_DAILY)) === todayKey()); } catch { setDailyClaimed(false); }
    setBuiltinMods(loadBuiltinMods());
    setQuestState(loadQuestState());
    setPending(loadPending());
    setCosmetics(loadCosmetics());
    setPlaySecs(loadPlaytime());
    setScreen(null);
    setStudioTab(null);
    queryClient.invalidateQueries();
  };
  const signUpMut = useMutation({
    mutationFn: async () => await api.signUp({ username: authName.trim(), password: authPass }),
    onSuccess: (res) => {
      applyAccount({ token: res.token, username: res.username });
      setAuthPass(""); setAuthError("");
      pushToast(`Account created — welcome, ${res.username}!`);
    },
    onError: (e) => setAuthError(e instanceof Error ? e.message : "Sign up failed — try again."),
  });
  const logInMut = useMutation({
    mutationFn: async () => await api.logIn({ username: authName.trim(), password: authPass }),
    onSuccess: (res) => {
      applyAccount({ token: res.token, username: res.username });
      setAuthPass(""); setAuthError("");
      pushToast(`Welcome back, ${res.username}!`);
    },
    onError: (e) => setAuthError(e instanceof Error ? e.message : "Log in failed — try again."),
  });
  const logOutMut = useMutation({
    mutationFn: async () => await api.logOut({ token: account?.token ?? "" }),
    onSettled: () => { applyAccount(null); pushToast("Logged out — you're playing as a guest now."); },
  });
  const tryAuth = (kind: "up" | "in") => {
    if (authName.trim().length < 3) { setAuthError("Pick a username of at least 3 characters."); return; }
    if (!authPass) { setAuthError("Enter a password."); return; }
    if (kind === "up" && authPass.length < 6) { setAuthError("Pick a password of at least 6 characters."); return; }
    setAuthError("");
    if (kind === "up") signUpMut.mutate(); else logInMut.mutate();
  };
  // Validate the stored session once on load; an expired session quietly
  // returns the app to the guest profile (a network hiccup keeps it).
  useEffect(() => {
    if (!bootAccount) return;
    let cancelled = false;
    api.getAccount({ token: bootAccount.token })
      .then((res) => { if (!cancelled && !res.username) applyAccount(null); })
      .catch(() => { /* keep the local session when the server can't be reached */ });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const saveBuiltinMods = (next: Record<string, string[]>) => {
    setBuiltinMods(next);
    try { localStorage.setItem(lsKey(LS_BUILTIN_MODS), JSON.stringify(next)); } catch { /* ignore */ }
  };
  const toggleBuiltinMod = (worldKey: string, modId: string) => {
    const cur = builtinMods[worldKey] ?? [];
    const next = cur.includes(modId) ? cur.filter((x) => x !== modId) : [...cur, modId];
    saveBuiltinMods({ ...builtinMods, [worldKey]: next });
  };
  /** All mod ids active for a world: its catalogue toggles + the chosen texture pack. */
  const modIdsFor = (worldKey: string): string[] => {
    const ids = [...(builtinMods[worldKey] ?? [])];
    const pack = settings.texturePack;
    if (pack && !ids.includes(pack)) ids.push(pack);
    return ids;
  };
  const saveQuestState = (next: QuestState) => {
    setQuestState(next);
    try { localStorage.setItem(lsKey(LS_QUESTS), JSON.stringify(next)); } catch { /* ignore */ }
  };
  const grantPending = (items: Record<string, number>, xp: number) => {
    setPending((prev) => {
      const merged = { items: { ...prev.items }, xp: prev.xp + xp };
      for (const [id, n] of Object.entries(items)) merged.items[id] = (merged.items[id] ?? 0) + n;
      try { localStorage.setItem(lsKey(LS_PENDING), JSON.stringify(merged)); } catch { /* ignore */ }
      return merged;
    });
  };
  /** Engine activity → quest + achievement progress, with toasts. */
  const handleActivity = (kind: string, id: string, n: number) => {
    if (n <= 0) return;
    setQuestState((prev) => {
      const next: QuestState = { ...prev, progress: { ...prev.progress }, achProgress: { ...prev.achProgress } };
      const active = [...dailyQuestsFor(next.dailyKey), ...weeklyQuestsFor(next.weeklyKey)];
      for (const q of active) {
        if (next.claimed.includes(q.id)) continue;
        if (!activityMatches(q, kind, id)) continue;
        const before = next.progress[q.id] ?? 0;
        const after = Math.min(q.goal, before + n);
        next.progress[q.id] = after;
        if (before < q.goal && after >= q.goal) pushToast(`Quest complete: ${q.title} — claim ${q.rewardCoins} coins on the quest board!`);
      }
      for (const a of ACHIEVEMENTS) {
        if (next.achClaimed.includes(a.id)) continue;
        if (!activityMatches(a, kind, id)) continue;
        const before = next.achProgress[a.id] ?? 0;
        const after = Math.min(a.goal, before + n);
        next.achProgress[a.id] = after;
        if (before < a.goal && after >= a.goal) pushToast(`Achievement unlocked: ${a.title}! Claim ${a.rewardCoins} coins on the quest board.`);
      }
      try { localStorage.setItem(lsKey(LS_QUESTS), JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  };
  const claimQuest = (q: QuestDef) => {
    if (questState.claimed.includes(q.id)) return;
    if ((questState.progress[q.id] ?? 0) < q.goal) return;
    saveQuestState({ ...questState, claimed: [...questState.claimed, q.id] });
    if (q.rewardCoins > 0) addCoins.mutate({ delta: q.rewardCoins });
    if (q.rewardItem || q.rewardXp) grantPending(q.rewardItem ? { [q.rewardItem.id]: q.rewardItem.count } : {}, q.rewardXp ?? 0);
    pushToast(`Claimed ${q.rewardCoins} coins for “${q.title}”!${q.rewardItem ? " Item reward arrives in your next game." : ""}`);
  };
  const claimAchievement = (a: (typeof ACHIEVEMENTS)[number]) => {
    if (questState.achClaimed.includes(a.id)) return;
    if ((questState.achProgress[a.id] ?? 0) < a.goal) return;
    saveQuestState({ ...questState, achClaimed: [...questState.achClaimed, a.id] });
    if (a.rewardCoins > 0) addCoins.mutate({ delta: a.rewardCoins });
    pushToast(`Claimed ${a.rewardCoins} coins for “${a.title}”!`);
  };
  const buyBundle = (b: (typeof SHOP_BUNDLES)[number]) => {
    if ((recordsRef.current["coins"] ?? 0) < b.cost) return;
    addCoins.mutate({ delta: -b.cost });
    grantPending(b.items, 0);
    pushToast(`${b.name} bought! It will be in your backpack next game.`);
  };

  const saveCosmetics = (c: CosmeticsOwned) => {
    setCosmetics(c);
    try { localStorage.setItem(lsKey(LS_COSMETICS), JSON.stringify(c)); } catch { /* private mode */ }
  };
  const buyCape = (cape: CapeDef) => {
    if (cosmetics.capes.includes(cape.id)) { updateSettings({ ...settings, cape: cape.id }); return; }
    if ((recordsRef.current["coins"] ?? 0) < cape.cost) return;
    addCoins.mutate({ delta: -cape.cost });
    saveCosmetics({ ...cosmetics, capes: [...cosmetics.capes, cape.id] });
    updateSettings({ ...settings, cape: cape.id });
    pushToast(`${cape.name} bought and worn! See it in third-person view (T).`);
  };
  const buyTrail = (trail: TrailDef) => {
    if (cosmetics.trails.includes(trail.id)) { updateSettings({ ...settings, trail: trail.id }); return; }
    if ((recordsRef.current["coins"] ?? 0) < trail.cost) return;
    addCoins.mutate({ delta: -trail.cost });
    saveCosmetics({ ...cosmetics, trails: [...cosmetics.trails, trail.id] });
    updateSettings({ ...settings, trail: trail.id });
    pushToast(`${trail.name} bought and equipped! It sparkles behind you as you move.`);
  };

  // Playtime coins: every full 10 minutes of active play pays 10 coins.
  // Progress persists between sessions; the timer only runs in a game
  // while the tab is visible.
  const inGame = screen?.type === "mode" || screen?.type === "custom";
  useEffect(() => {
    if (!inGame) return;
    const iv = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      setPlaySecs((prev) => {
        const next = prev + 1;
        if (next >= 600) {
          addCoins.mutate({ delta: 10 });
          pushToast("Playtime reward: +10 coins for 10 minutes of play!");
          try { localStorage.setItem(lsKey(LS_PLAYTIME), "0"); } catch { /* ignore */ }
          return 0;
        }
        try { localStorage.setItem(lsKey(LS_PLAYTIME), String(next)); } catch { /* ignore */ }
        return next;
      });
    }, 1000);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inGame]);

  const recordsQuery = useQuery({
    queryKey: ["records", account?.username ?? "guest"],
    queryFn: () => api.getRecords({ token: account?.token }),
  });
  const creationsQuery = useQuery({
    queryKey: ["creations", account?.username ?? "guest"],
    queryFn: () => api.listCreations({ token: account?.token }),
  });
  const creations: Creation[] = creationsQuery.data?.creations ?? [];
  const enabledMods = useMemo(
    () => creations.filter((c) => c.kind === "mod" && c.enabled).map((c) => ({ creation: c, config: parseModConfig(c) })),
    [creations],
  );
  /** Apply the enabled mods that fit a game and resolve their combined effects. */
  const prepareMods = (template: ModeId, isCustom: boolean): ModEffects => {
    const active = modsFor(enabledMods, template, isCustom);
    for (const m of active) applyModConfig(m.creation.id, m.config);
    return resolveEffects(null, active.map((m) => m.config));
  };
  /** Built-in catalogue effects for a world key, merged over creation mods. */
  const withBuiltin = (worldKey: string, base: ModEffects): ModEffects => {
    const ids = modIdsFor(worldKey);
    setTextureTints(tintsForMods(ids));
    return mergeEffects(base, resolveBuiltinEffects(ids));
  };
  const recordsRef = useRef<Record<string, number>>({});
  useEffect(() => {
    if (recordsQuery.data) {
      const map: Record<string, number> = {};
      for (const r of recordsQuery.data.records) map[r.key] = r.value;
      recordsRef.current = map;
    }
  }, [recordsQuery.data]);
  const saveRecord = useMutation({
    mutationFn: async (args: { key: Exclude<RecordKey, "coins">; value: number }) => await api.saveRecord({ ...args, token: account?.token }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["records"] }),
    onError: () => { /* records are a bonus — gameplay never blocks on them */ },
  });
  const addCoins = useMutation({
    mutationFn: async (args: { delta: number }) => await api.addCoins({ ...args, token: account?.token }),
    onSuccess: (res) => {
      recordsRef.current["coins"] = res.coins;
      queryClient.invalidateQueries({ queryKey: ["records"] });
    },
    onError: () => { /* coins are a bonus — gameplay never blocks on them */ },
  });

  const updateSettings = (s: Settings) => {
    setSettings(s);
    try { localStorage.setItem(lsKey(LS_SETTINGS), JSON.stringify(s)); } catch { /* private mode */ }
  };
  const saveFor = (key: string): ModeSave => {
    const existing = saves[key];
    if (existing) return existing;
    const created = freshSave();
    const next = { ...saves, [key]: created };
    setSaves(next);
    try { localStorage.setItem(lsKey(LS_SAVES), JSON.stringify(next)); } catch { /* ignore */ }
    return created;
  };
  const handleEdit = (key: string) => (editKey: string, id: string) => {
    setSaves((prev) => {
      const cur = prev[key] ?? freshSave();
      const edits = { ...cur.edits };
      if (id) edits[editKey] = id; else edits[editKey] = "";
      const next = { ...prev, [key]: { seed: cur.seed, edits } };
      try { localStorage.setItem(lsKey(LS_SAVES), JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  };
  const handleChestChange = (worldKey: string) => (chestKey: string, contents: Record<string, number>) => {
    setChestStore((prev) => {
      const next = { ...prev, [worldKey]: { ...(prev[worldKey] ?? {}), [chestKey]: contents } };
      try { localStorage.setItem(lsKey(LS_CHESTS), JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  };
  const handlePlayerSave = (worldKey: string) => (player: PlayerSaveState) => {
    setPlayerSaves((prev) => {
      const next = { ...prev, [worldKey]: player };
      try { localStorage.setItem(lsKey(LS_PLAYER_STATES), JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  };
  const handleRecord = (key: RecordKey, value: number) => {
    if (key === "coins") {
      // Coin awards arrive as deltas and accumulate server-side.
      recordsRef.current["coins"] = (recordsRef.current["coins"] ?? 0) + value;
      addCoins.mutate({ delta: value });
      return;
    }
    if (key === "spleef_wins" || key === "bedwars_wins" || key === "eggwars_wins" || key === "bridgeduels_wins") {
      const total = (recordsRef.current[key] ?? 0) + value;
      recordsRef.current[key] = total;
      saveRecord.mutate({ key, value: total });
    } else {
      saveRecord.mutate({ key, value });
    }
  };
  const claimDaily = () => {
    if (dailyClaimed) return;
    try { localStorage.setItem(lsKey(LS_DAILY), todayKey()); } catch { /* ignore */ }
    setDailyClaimed(true);
    addCoins.mutate({ delta: 50 });
  };
  const buySkin = (skinId: string, cost: number) => {
    if (unlockedSkins.includes(skinId)) return;
    if ((recordsRef.current["coins"] ?? 0) < cost) return;
    addCoins.mutate({ delta: -cost });
    const next = [...unlockedSkins, skinId];
    setUnlockedSkins(next);
    try { localStorage.setItem(lsKey(LS_SKINS), JSON.stringify(next)); } catch { /* ignore */ }
    updateSettings({ ...settings, skin: skinId });
  };
  const newWorld = (key: string) => {
    setSaves((prev) => {
      const next = { ...prev, [key]: freshSave() };
      try { localStorage.setItem(lsKey(LS_SAVES), JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  };
  const takePending = () => {
    if (Object.keys(pending.items).length > 0 || pending.xp > 0) {
      setSessionRewards(pending);
      setPending({ items: {}, xp: 0 });
      try { localStorage.setItem(lsKey(LS_PENDING), JSON.stringify({ items: {}, xp: 0 })); } catch { /* ignore */ }
    } else setSessionRewards(null);
  };
  const startGame = (mode: ModeId) => {
    saveFor(mode);
    takePending();
    setScreen({ type: "mode", mode, session: Date.now() });
  };
  const startCustomGame = (creation: Creation) => {
    const key = `custom-${creation.id}`;
    if (!saves[key]) {
      const cfg = parseGameConfig(creation);
      const created: ModeSave = { seed: cfg.seed, edits: {} };
      const next = { ...saves, [key]: created };
      setSaves(next);
      try { localStorage.setItem(lsKey(LS_SAVES), JSON.stringify(next)); } catch { /* ignore */ }
    }
    takePending();
    setStudioTab(null);
    setScreen({ type: "custom", creation, session: Date.now() });
  };

  if (screen?.type === "custom") {
    const creation = screen.creation;
    const config = parseGameConfig(creation);
    const key = `custom-${creation.id}`;
    const save: ModeSave = saves[key] ?? { seed: config.seed, edits: {} };
    const active = modsFor(enabledMods, config.template, true);
    for (const m of active) applyModConfig(m.creation.id, m.config);
    const effects = withBuiltin(key, resolveEffects(config, active.map((m) => m.config)));
    const spec: CustomSpec = { name: creation.name, config, effects };
    return (
      <GameScreen
        key={`custom-${creation.id}-${screen.session}`}
        mode={config.template}
        seed={save.seed}
        edits={PERSISTED.includes(config.template) ? save.edits : {}}
        settings={settings}
        kit={kit}
        custom={spec}
        customDesc={creation.description}
        chests={chestStore[key] ?? {}}
        onChestChange={handleChestChange(key)}
        onEdit={handleEdit(key)}
        onRecord={() => { /* custom games don't overwrite built-in mode records */ }}
        onSettingsChange={updateSettings}
        onActivity={handleActivity}
        pendingRewards={sessionRewards}
        onExit={() => setScreen(null)}
        onRestart={() => setScreen({ type: "custom", creation, session: Date.now() })}
      />
    );
  }

  if (screen?.type === "mode") {
    const save: ModeSave = saves[screen.mode] ?? { seed: 20240, edits: {} };
    const modEffects = withBuiltin(screen.mode, prepareMods(screen.mode, false));
    return (
      <GameScreen
        key={`${screen.mode}-${screen.session}`}
        mode={screen.mode}
        seed={save.seed}
        edits={PERSISTED.includes(screen.mode) ? save.edits : {}}
        settings={settings}
        kit={kit}
        modEffects={modEffects}
        chests={chestStore[screen.mode] ?? {}}
        onChestChange={handleChestChange(screen.mode)}
        playerSave={playerSaves[screen.mode]}
        onPlayerSave={handlePlayerSave(screen.mode)}
        onEdit={handleEdit(screen.mode)}
        onRecord={handleRecord}
        onSettingsChange={updateSettings}
        onActivity={handleActivity}
        pendingRewards={sessionRewards}
        onExit={() => setScreen(null)}
        onRestart={() => setScreen({ type: "mode", mode: screen.mode, session: Date.now() })}
      />
    );
  }

  if (studioTab) {
    return (
      <Studio
        creations={creations}
        loading={creationsQuery.isPending}
        token={account?.token}
        initialTab={studioTab}
        onPlayGame={startCustomGame}
        onBack={() => setStudioTab(null)}
      />
    );
  }

  const rec = recordsRef.current;
  const dailyQuests = dailyQuestsFor(questState.dailyKey);
  const weeklyQuests = weeklyQuestsFor(questState.weeklyKey);
  const claimableCount =
    [...dailyQuests, ...weeklyQuests].filter((q) => (questState.progress[q.id] ?? 0) >= q.goal && !questState.claimed.includes(q.id)).length
    + ACHIEVEMENTS.filter((a) => (questState.achProgress[a.id] ?? 0) >= a.goal && !questState.achClaimed.includes(a.id)).length;
  const modsWorldOptions: { key: string; label: string }[] = [
    { key: "survival", label: "Survival" },
    { key: "creative", label: "Creative" },
    { key: "sky", label: "Sky Islands" },
    ...creations.filter((c) => c.kind === "game").map((c) => ({ key: `custom-${c.id}`, label: c.name })),
  ];
  const modsWorldLabel = modsWorldOptions.find((o) => o.key === modsWorld)?.label ?? "Survival";
  const filteredMods = BUILTIN_MODS.filter((m) =>
    (modCat === "All" || m.cat === modCat)
    && (modSearch.trim() === "" || `${m.name} ${m.desc}`.toLowerCase().includes(modSearch.trim().toLowerCase())));
  const texturePacks = BUILTIN_MODS.filter((m) => m.cat === "Texture Packs");
  const recordChip = (mode: ModeId): string | null => {
    if (mode === "parkour" && rec["parkour_best_ms"]) return `Best: ${(rec["parkour_best_ms"]! / 1000).toFixed(1)}s`;
    if (mode === "spleef" && rec["spleef_wins"]) return `Wins: ${rec["spleef_wins"]}`;
    if (mode === "arena" && rec["arena_best_wave"]) return `Best wave: ${rec["arena_best_wave"]}`;
    if (mode === "sky" && rec["sky_diamonds"]) return `Vaults claimed: ${rec["sky_diamonds"]}`;
    if (mode === "bedwars" && rec["bedwars_wins"]) return `Match wins: ${rec["bedwars_wins"]}`;
    if (mode === "eggwars" && rec["eggwars_wins"]) return `Match wins: ${rec["eggwars_wins"]}`;
    if (mode === "bridgeduels" && rec["bridgeduels_wins"]) return `Duels won: ${rec["bridgeduels_wins"]}`;
    return null;
  };

  return (
    <div className={`relative min-h-screen overflow-hidden${settings.chromeShine !== false ? " vc-chrome" : ""}`} style={{ background: "linear-gradient(180deg, #6db3e8 0%, #87c5eb 45%, #a8d8f0 100%)" }}>
      <SafeAreaTopScrim backgroundColor="#6db3e8" />
      <LobbyBackdrop seed={saves.creative?.seed ?? 20240} settings={settings} />
      {/* readability gradient at the bottom */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56" style={{ background: "linear-gradient(180deg, transparent, rgba(38,84,38,0.35))" }} />
      {/* CSS clouds */}
      <div className="vc-cloud" style={{ top: 54, width: 120, height: 22, animationDuration: "75s" }} />
      <div className="vc-cloud" style={{ top: 120, width: 84, height: 16, animationDuration: "105s", animationDelay: "-40s" }} />
      <div className="vc-cloud" style={{ top: 30, width: 64, height: 14, animationDuration: "90s", animationDelay: "-70s" }} />

      <main className="relative z-10 mx-auto w-full max-w-7xl px-4 pb-14 pt-8 sm:pt-12">
        {/* Title */}
        <div className="flex flex-col items-center text-center">
          <div className="vc-bob">
            <ItemIcon id="grass" size={76} />
          </div>
          <h1 className="font-display mt-1 text-[44px] leading-none sm:text-6xl"
            style={{ color: "#fff", textShadow: "4px 4px 0 #2c5c1a, 8px 8px 0 rgba(29,39,51,0.55), 0 18px 32px rgba(29,39,51,0.24)", letterSpacing: 2 }}>
            VOXEL<span style={{ color: "#f2c14e", textShadow: "4px 4px 0 #8f6410, 8px 8px 0 rgba(29,39,51,0.55)" }}>CRAFT</span>
          </h1>
          <p className="mt-4 max-w-xl text-[16px] font-extrabold text-white" style={{ textShadow: "2px 2px 0 rgba(29,39,51,0.75)" }}>
            Explore endless worlds, mine legendary ores, build anything, and survive the night.
          </p>
          <button type="button" className="vc-btn vc-btn-green mt-6 px-14 py-4 text-3xl" aria-label="Play Survival mode"
            style={{ minWidth: 260, borderWidth: 4, boxShadow: "0 7px 0 #1d2733, 0 12px 24px rgba(29,39,51,0.28)", borderRadius: 6 }}
            onClick={() => startGame("survival")}>
            ▶ Play
          </button>
          {/* Balance + quest highlights, up front */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <span className="vc-panel flex items-center gap-2 px-3 py-1.5">
              <ItemIcon id="gold_ingot" size={22} />
              <span className="font-display text-sm">{rec["coins"] ?? 0} coins</span>
            </span>
            <a href="#quest-board" className="vc-panel flex items-center gap-2 px-3 py-1.5 no-underline">
              <ItemIcon id="paper" size={22} />
              <span className="font-display text-sm">{claimableCount > 0 ? `${claimableCount} quest reward${claimableCount > 1 ? "s" : ""} to claim!` : "Quests on the board below"}</span>
            </a>
            <a href="#mods-catalogue" className="vc-panel flex items-center gap-2 px-3 py-1.5 no-underline">
              <ItemIcon id="redstone_dust" size={22} />
              <span className="font-display text-sm">{BUILTIN_MODS.length} mods · {(builtinMods["survival"] ?? []).length} on in Survival</span>
            </a>
          </div>
        </div>

        <div className="mt-10 grid items-start gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
          {/* Left column: Account + News + Settings (stacks below the modes on phones) */}
          <aside className="order-2 flex min-w-0 flex-col gap-4 lg:order-1">
            <section className="vc-panel p-4" aria-label="Account">
              <h2 className="font-display text-lg">👤 Account</h2>
              {account ? (
                <div className="mt-2">
                  <p className="text-sm font-semibold">
                    Signed in as <span className="font-display">{account.username}</span>. Your coins, records,
                    creations, worlds, quests, skins and settings are saved to this account.
                  </p>
                  <button type="button" className="vc-btn vc-btn-white mt-3 px-4 py-2 text-sm"
                    disabled={logOutMut.isPending} onClick={() => logOutMut.mutate()}>
                    {logOutMut.isPending ? "Logging out…" : "Log out"}
                  </button>
                </div>
              ) : (
                <div className="mt-2">
                  <p className="text-sm font-semibold text-[#4c6070]">
                    You're playing as a guest. Sign up or log in to keep your own coins, records,
                    creations, worlds, quests, skins and settings.
                  </p>
                  <label className="mt-3 block text-sm font-bold" htmlFor="auth-username">Username</label>
                  <input id="auth-username" type="text" autoComplete="username" {...FIELDS.signUp.username}
                    className="mt-1 w-full rounded border-2 border-[#1d2733] bg-white px-2 py-1.5 text-sm font-semibold"
                    value={authName} onChange={(e) => setAuthName(e.target.value)} placeholder="e.g. blocky_builder" />
                  <label className="mt-2 block text-sm font-bold" htmlFor="auth-password">Password</label>
                  <input id="auth-password" type="password" autoComplete="current-password" {...FIELDS.signUp.password}
                    className="mt-1 w-full rounded border-2 border-[#1d2733] bg-white px-2 py-1.5 text-sm font-semibold"
                    value={authPass} onChange={(e) => setAuthPass(e.target.value)} placeholder="At least 6 characters" />
                  {authError && <p role="alert" className="mt-2 text-sm font-bold text-[#b02a2a]">{authError}</p>}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" className="vc-btn vc-btn-green px-4 py-2 text-sm"
                      disabled={logInMut.isPending || signUpMut.isPending} onClick={() => tryAuth("in")}>
                      {logInMut.isPending ? "Logging in…" : "Log in"}
                    </button>
                    <button type="button" className="vc-btn vc-btn-blue px-4 py-2 text-sm"
                      disabled={logInMut.isPending || signUpMut.isPending} onClick={() => tryAuth("up")}>
                      {signUpMut.isPending ? "Signing up…" : "Sign up"}
                    </button>
                  </div>
                </div>
              )}
            </section>

            <section className="vc-panel p-4" aria-label="News">
              <h2 className="font-display text-lg">📰 News</h2>
              <div className="mt-2 grid gap-3">
                {NEWS.map((n) => (
                  <article key={n.title} className="border-t-2 border-dashed border-[#1d2733]/15 pt-2 first:border-t-0 first:pt-0">
                    <div className="flex items-center gap-2">
                      <span className="font-display rounded bg-[#58b02c] px-1.5 py-0.5 text-[10px] text-white">{n.tag}</span>
                      <span className="text-[11px] font-bold text-[#4c6070]">{n.date}</span>
                    </div>
                    <h3 className="font-display mt-1 text-sm leading-tight">{n.title}</h3>
                    <p className="mt-0.5 text-[13px] font-semibold leading-snug text-[#4c6070]">{n.body}</p>
                  </article>
                ))}
              </div>
            </section>

            <section className="vc-panel p-4" aria-label="Settings">
              <h2 className="font-display text-lg">⚙ Settings</h2>
              <label className="mt-3 block text-sm font-bold" htmlFor="lb-sens2">Look sensitivity: {settings.sensitivity.toFixed(1)}</label>
              <input id="lb-sens2" type="range" min={0.4} max={2.2} step={0.1} className="w-full" value={settings.sensitivity}
                onChange={(e) => updateSettings({ ...settings, sensitivity: Number(e.target.value) })} />
              <label className="mt-2 block text-sm font-bold" htmlFor="lb-fov2">Field of view: {settings.fov}°</label>
              <input id="lb-fov2" type="range" min={60} max={100} step={1} className="w-full" value={settings.fov}
                onChange={(e) => updateSettings({ ...settings, fov: Number(e.target.value) })} />
              <label className="mt-2 block text-sm font-bold" htmlFor="lb-chunks2">Chunk render distance: {settings.renderDistance} chunks</label>
              <input id="lb-chunks2" type="range" min={2} max={5} step={1} className="w-full" value={settings.renderDistance}
                onChange={(e) => updateSettings({ ...settings, renderDistance: Number(e.target.value) })} />
              <label className="mt-2 flex items-center gap-2 text-sm font-bold" htmlFor="lb-sound2">
                <input id="lb-sound2" type="checkbox" className="h-5 w-5" checked={settings.sound}
                  onChange={(e) => updateSettings({ ...settings, sound: e.target.checked })} />
                Sound effects
              </label>
              <label className="mt-2 flex items-center gap-2 text-sm font-bold" htmlFor="lb-chrome2">
                <input id="lb-chrome2" type="checkbox" className="h-5 w-5" checked={settings.chromeShine !== false}
                  onChange={(e) => updateSettings({ ...settings, chromeShine: e.target.checked })} />
                Chrome shine — polished metallic panels
              </label>
              <label className="mt-2 block text-sm font-bold" htmlFor="lb-vol">Sound effects volume: {Math.round((settings.volume ?? 1) * 100)}%</label>
              <input id="lb-vol" type="range" min={0} max={1} step={0.05} className="w-full" value={settings.volume ?? 1}
                onChange={(e) => updateSettings({ ...settings, volume: Number(e.target.value) })} />
              <label className="mt-2 block text-sm font-bold" htmlFor="lb-music">Music volume: {Math.round((settings.musicVolume ?? 0.7) * 100)}%</label>
              <input id="lb-music" type="range" min={0} max={1} step={0.05} className="w-full" value={settings.musicVolume ?? 0.7}
                onChange={(e) => updateSettings({ ...settings, musicVolume: Number(e.target.value) })} />
              <p className="mt-1 text-xs font-semibold text-[#4c6070]">A gentle ambient tune plays while you explore — this slider is just for the music.</p>
              <label className="mt-2 block text-sm font-bold" htmlFor="lb-quality">Graphics quality</label>
              <select id="lb-quality" className="mt-1 w-full rounded-lg border-[3px] border-[#1d2733]/30 bg-white px-2 py-1.5 font-bold"
                value={settings.quality ?? "med"}
                onChange={(e) => updateSettings({ ...settings, quality: e.target.value })}>
                <option value="low">Low — fastest</option>
                <option value="med">Medium</option>
                <option value="high">High — sharpest</option>
              </select>
              <label className="mt-2 block text-sm font-bold" htmlFor="lb-pack">Texture pack</label>
              <select id="lb-pack" className="mt-1 w-full rounded-lg border-[3px] border-[#1d2733]/30 bg-white px-2 py-1.5 font-bold"
                value={settings.texturePack ?? ""}
                onChange={(e) => {
                  const pack = e.target.value || undefined;
                  updateSettings({ ...settings, texturePack: pack });
                  setTextureTints(tintsForMods(pack ? [pack] : []));
                }}>
                <option value="">Classic (no pack)</option>
                {texturePacks.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
              <p className="mt-1 text-xs font-semibold text-[#4c6070]">Packs recolour weapons, blocks, mobs or the UI — they apply in every world.</p>
              <h3 className="font-display mt-4 text-sm">Controls</h3>
              <ul className="mt-1 grid gap-0.5 text-[13px] font-semibold text-[#4c6070]">
                <li><b>WASD</b> move · <b>Mouse</b> look · <b>Space</b> jump</li>
                <li><b>Shift</b> sneak — slower, and you stop at edges</li>
                <li><b>Left-click</b> mine/attack · <b>Right-click</b> place/use</li>
                <li><b>E</b> backpack · <b>M</b> map · <b>R</b> reload · <b>1–9</b> hotbar</li>
                <li><b>T</b> third-person view · <b>Z/X/G/V/B/N</b> emotes (or the Actions button)</li>
                <li>Touch: joystick + Mine / Use / Jump / Crouch buttons</li>
              </ul>
              <h3 className="font-display mt-4 text-sm">Reset</h3>
              <div className="mt-2 grid gap-2">
                <button type="button" className="vc-btn vc-btn-white px-3 py-1.5 text-xs" aria-label="Reset settings to defaults"
                  onClick={() => updateSettings({ sensitivity: 1, fov: 75, sound: true, renderDistance: 3, skin: settings.skin, volume: 1, quality: "med", texturePack: undefined, chromeShine: true })}>
                  Reset settings
                </button>
                <button type="button" className="vc-btn vc-btn-white px-3 py-1.5 text-xs"
                  aria-label={confirmResetWorlds ? "Confirm resetting all saved worlds" : "Reset all saved worlds"}
                  onClick={() => {
                    if (!confirmResetWorlds) { setConfirmResetWorlds(true); return; }
                    setConfirmResetWorlds(false);
                    setSaves({});
                    setPlayerSaves({});
                    setChestStore({});
                    try {
                      localStorage.removeItem(lsKey(LS_SAVES));
                      localStorage.removeItem(lsKey(LS_PLAYER_STATES));
                      localStorage.removeItem(lsKey(LS_CHESTS));
                    } catch { /* ignore */ }
                    pushToast("Saved worlds reset — fresh worlds next time you play.");
                  }}>
                  {confirmResetWorlds ? "Tap again to confirm reset" : "Reset saved worlds"}
                </button>
              </div>
            </section>
          </aside>

          {/* Centre column: modes, quests, studio, mods, coins */}
          <div className="order-1 min-w-0 lg:order-2">

        {/* Mode cards */}
        <h2 className="font-display text-xl text-white" style={{ textShadow: "2px 2px 0 rgba(29,39,51,0.6)" }}>Choose a mode</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {MODE_ORDER.map((mode) => (
            <ModeCard
              key={mode}
              mode={mode}
              chip={recordChip(mode)}
              onPlay={() => { if (mode === "arena") setKitPick(true); else startGame(mode); }}
              onNewWorld={PERSISTED.includes(mode) ? () => newWorld(mode) : undefined}
            />
          ))}
        </div>

        {/* Quest board */}
        <h2 id="quest-board" className="font-display mt-10 scroll-mt-4 text-xl text-white" style={{ textShadow: "2px 2px 0 rgba(29,39,51,0.6)" }}>Quest board</h2>
        <div className="vc-panel mt-3 p-4">
          <p className="text-sm font-semibold text-[#4c6070]">
            Play to make progress — mining, crafting, building, fighting, farming, trading and winning all count. Finished quests pay coins (and sometimes items or XP) when you claim them. Not sure what to do? Tap <b>How to complete</b> on any quest for step-by-step instructions, where to do it, your progress and the reward.
          </p>
          <h3 className="font-display mt-3 text-sm">Today</h3>
          <div className="mt-2 grid gap-2">
            {dailyQuests.map((q) => <QuestRow key={q.id} q={q} progress={questState.progress[q.id] ?? 0} claimed={questState.claimed.includes(q.id)} onClaim={() => claimQuest(q)} />)}
          </div>
          <h3 className="font-display mt-4 text-sm">This week</h3>
          <div className="mt-2 grid gap-2">
            {weeklyQuests.map((q) => <QuestRow key={q.id} q={q} progress={questState.progress[q.id] ?? 0} claimed={questState.claimed.includes(q.id)} onClaim={() => claimQuest(q)} />)}
          </div>
          <h3 className="font-display mt-4 text-sm">Achievements</h3>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {ACHIEVEMENTS.map((a) => (
              <AchievementRow key={a.id} a={a} progress={questState.achProgress[a.id] ?? 0}
                claimed={questState.achClaimed.includes(a.id)} onClaim={() => claimAchievement(a)} />
            ))}
          </div>
        </div>

        {/* Creator Studio */}
        <h2 className="font-display mt-10 text-xl text-white" style={{ textShadow: "2px 2px 0 rgba(29,39,51,0.6)" }}>Creator Studio</h2>
        <div className="vc-panel mt-3 p-4">
          <p className="text-sm font-semibold text-[#4c6070]">
            Make your own games and mods with AI. Describe an idea, tune the settings, then pick
            <b> Public</b> (shows in Discover) or <b>Private</b> (just yours).
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="vc-btn vc-btn-green px-4 py-2" aria-label="Open the AI Game Maker" onClick={() => setStudioTab("game")}>AI Game Maker</button>
            <button type="button" className="vc-btn vc-btn-blue px-4 py-2" aria-label="Open the AI Mod Maker" onClick={() => setStudioTab("mod")}>AI Mod Maker</button>
            <button type="button" className="vc-btn vc-btn-white px-4 py-2" aria-label="Open My Creations" onClick={() => setStudioTab("mine")}>
              My Creations{creations.length ? ` (${creations.length})` : ""}
            </button>
            <button type="button" className="vc-btn vc-btn-sand px-4 py-2" aria-label="Open Discover" onClick={() => setStudioTab("discover")}>Discover</button>
          </div>
          {enabledMods.length > 0 && (
            <p className="mt-2 text-xs font-bold text-[#3e7d24]">
              Active mods: {enabledMods.map((m) => m.creation.name).join(", ")} — they switch on automatically in the games they apply to.
            </p>
          )}
        </div>

        {/* Built-in mods catalogue */}
        <h2 id="mods-catalogue" className="font-display mt-10 scroll-mt-4 text-xl text-white" style={{ textShadow: "2px 2px 0 rgba(29,39,51,0.6)" }}>Mods catalogue</h2>
        <div className="vc-panel mt-3 p-4">
          <p className="text-sm font-semibold text-[#4c6070]">
            <b>{BUILTIN_MODS.length} built-in mods</b> — every one does something real in-game. Toggle them per world; your choices save automatically.
            Currently editing: <b>{modsWorldLabel}</b> · {(builtinMods[modsWorld] ?? []).length} on.
          </p>
          <div className="mt-3 flex flex-wrap gap-2" role="tablist" aria-label="Choose which world to mod">
            {modsWorldOptions.map((o) => (
              <button key={o.key} type="button" role="tab" aria-selected={modsWorld === o.key}
                className={`vc-btn px-3 py-1 text-xs ${modsWorld === o.key ? "vc-btn-green" : "vc-btn-white"}`}
                onClick={() => setModsWorld(o.key)}>{o.label}</button>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="mod-search">Search mods</label>
            <input id="mod-search" type="search" placeholder="Search mods…" value={modSearch}
              onChange={(e) => setModSearch(e.target.value)}
              className="min-w-[180px] flex-1 rounded-lg border-[3px] border-[#1d2733]/30 bg-white px-3 py-1.5 font-bold" />
            <label className="sr-only" htmlFor="mod-cat">Filter mods by category</label>
            <select id="mod-cat" value={modCat} onChange={(e) => setModCat(e.target.value)}
              className="rounded-lg border-[3px] border-[#1d2733]/30 bg-white px-2 py-1.5 font-bold">
              <option value="All">All categories</option>
              {MOD_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <span className="font-display text-xs text-[#4c6070]">Showing {filteredMods.length} of {BUILTIN_MODS.length}</span>
          </div>
          <div className="mt-3 grid max-h-[430px] gap-2 overflow-auto pr-1 sm:grid-cols-2">
            {filteredMods.map((m) => {
              const on = (builtinMods[modsWorld] ?? []).includes(m.id);
              return (
                <div key={m.id} className="flex items-center gap-2.5 rounded-lg border-2 px-3 py-2"
                  style={{ borderColor: on ? "#58b02c" : "rgba(29,39,51,0.15)", background: on ? "#eaf7e0" : "rgba(255,255,255,0.6)" }}>
                  <ItemIcon id={m.icon} size={34} />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold leading-tight">{m.name}</div>
                    <div className="text-[11px] font-semibold leading-snug text-[#4c6070]">{m.desc}</div>
                    <div className="font-display text-[10px] text-[#3d8fe8]">{m.cat}</div>
                  </div>
                  <button type="button" aria-pressed={on} aria-label={`${on ? "Turn off" : "Turn on"} the ${m.name} mod for ${modsWorldLabel}`}
                    className={`vc-btn px-3 py-1 text-xs ${on ? "vc-btn-green" : "vc-btn-white"}`}
                    onClick={() => toggleBuiltinMod(modsWorld, m.id)}>{on ? "On" : "Off"}</button>
                </div>
              );
            })}
            {filteredMods.length === 0 && <p className="text-sm font-bold text-[#4c6070]">No mods match that search.</p>}
          </div>
        </div>

        {/* Coins, daily reward and skins */}
        <h2 className="font-display mt-10 text-xl text-white" style={{ textShadow: "2px 2px 0 rgba(29,39,51,0.6)" }}>Coins &amp; skins</h2>
        <div className="vc-panel mt-3 p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <ItemIcon id="gold_ingot" size={34} />
              <span className="font-display text-xl">{rec["coins"] ?? 0} coins</span>
            </div>
            <p className="flex-1 text-sm font-semibold text-[#4c6070]">
              Earn coins by winning rounds, clearing arena waves, scoring duel goals and mining your One Block.
            </p>
            <button type="button" className="vc-btn vc-btn-sand px-4 py-2" disabled={dailyClaimed}
              style={dailyClaimed ? { opacity: 0.5, boxShadow: "none" } : undefined}
              aria-label={dailyClaimed ? "Daily reward already claimed today" : "Claim daily reward of 50 coins"}
              onClick={claimDaily}>
              {dailyClaimed ? "Daily reward claimed ✓" : "Claim daily reward · +50"}
            </button>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {SKINS.map((s) => {
              const owned = s.cost === 0 || unlockedSkins.includes(s.id);
              const selectedSkin = settings.skin === s.id;
              const afford = (rec["coins"] ?? 0) >= s.cost;
              return (
                <div key={s.id} className="flex flex-col items-center gap-1 rounded-lg border-[3px] px-2 py-3"
                  style={{ borderColor: selectedSkin ? "#58b02c" : "rgba(29,39,51,0.18)", background: selectedSkin ? "#eaf7e0" : "rgba(255,255,255,0.55)" }}>
                  <SkinAvatar skin={s} />
                  <span className="font-display text-sm">{s.name}</span>
                  {selectedSkin ? (
                    <span className="text-xs font-bold text-[#3e7d24]">Wearing it</span>
                  ) : owned ? (
                    <button type="button" className="vc-btn vc-btn-blue px-3 py-1 text-xs" aria-label={`Wear the ${s.name} skin`}
                      onClick={() => updateSettings({ ...settings, skin: s.id })}>Wear</button>
                  ) : (
                    <button type="button" className="vc-btn vc-btn-sand px-3 py-1 text-xs" disabled={!afford}
                      style={!afford ? { opacity: 0.5, boxShadow: "none" } : undefined}
                      aria-label={`Unlock the ${s.name} skin for ${s.cost} coins`}
                      onClick={() => buySkin(s.id, s.cost)}>
                      Unlock · {s.cost} coins
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-xs font-semibold text-[#4c6070]">Your skin colours your in-game arm and this avatar. Skins never change gameplay.</p>

          <h3 className="font-display mt-4 text-sm">Your character</h3>
          <div className="mt-2 flex flex-wrap items-start gap-4 rounded-lg border-2 border-[#1d2733]/15 bg-white/60 px-3 py-3">
            <div className="flex flex-col items-center gap-1 px-2">
              <SkinAvatar skin={skinById(settings.skin)} cape={capeById(settings.cape)} hat={settings.hat ?? "none"}
                hairStyle={settings.hairStyle ?? "classic"} hairColor={settings.hairColor} outfit={settings.outfit ?? ""} />
              <span className="text-[11px] font-bold text-[#4c6070]">Press T in-game for third person</span>
            </div>
            <div className="min-w-[220px] flex-1">
              <div className="text-xs font-bold">Hair style</div>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {HAIR_STYLES.map((h) => (
                  <button key={h.id} type="button" aria-pressed={(settings.hairStyle ?? "classic") === h.id}
                    className={`vc-btn px-2.5 py-1 text-[11px] ${(settings.hairStyle ?? "classic") === h.id ? "vc-btn-green" : "vc-btn-white"}`}
                    onClick={() => updateSettings({ ...settings, hairStyle: h.id })}>{h.name}</button>
                ))}
              </div>
              <div className="mt-2 text-xs font-bold">Hair colour</div>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {HAIR_COLORS.map((c) => (
                  <button key={c} type="button" aria-label={`Hair colour ${c}`} aria-pressed={(settings.hairColor ?? "") === c}
                    className="h-7 w-7 rounded-md border-[3px]"
                    style={{ background: c, borderColor: (settings.hairColor ?? "") === c ? "#1d2733" : "rgba(29,39,51,0.25)" }}
                    onClick={() => updateSettings({ ...settings, hairColor: c })} />
                ))}
              </div>
              <div className="mt-2 text-xs font-bold">Hat</div>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {HATS.map((h) => (
                  <button key={h.id} type="button" aria-pressed={(settings.hat ?? "none") === h.id}
                    className={`vc-btn px-2.5 py-1 text-[11px] ${(settings.hat ?? "none") === h.id ? "vc-btn-green" : "vc-btn-white"}`}
                    onClick={() => updateSettings({ ...settings, hat: h.id })}>{h.name}</button>
                ))}
              </div>
              <div className="mt-2 text-xs font-bold">Outfit colour</div>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                {OUTFITS.map((c) => (
                  <button key={c || "skin"} type="button" aria-label={c ? `Outfit colour ${c}` : "Outfit: skin default"} aria-pressed={(settings.outfit ?? "") === c}
                    className="h-7 w-7 rounded-md border-[3px]"
                    style={{ background: c || skinById(settings.skin).shirt, borderColor: (settings.outfit ?? "") === c ? "#1d2733" : "rgba(29,39,51,0.25)" }}
                    onClick={() => updateSettings({ ...settings, outfit: c })} />
                ))}
                <span className="text-[11px] font-semibold text-[#4c6070]">First swatch = your skin's own shirt</span>
              </div>
            </div>
          </div>

          <h3 className="font-display mt-4 text-sm">Capes — buy with coins, wear everywhere</h3>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {CAPES.map((cape) => {
              const owned = cosmetics.capes.includes(cape.id);
              const worn = (settings.cape ?? "") === cape.id;
              const afford = (rec["coins"] ?? 0) >= cape.cost;
              return (
                <div key={cape.id} className="flex items-center gap-2.5 rounded-lg border-2 px-3 py-2"
                  style={{ borderColor: worn ? "#58b02c" : "rgba(29,39,51,0.15)", background: worn ? "#eaf7e0" : "rgba(255,255,255,0.6)" }}>
                  <span className="h-9 w-7 flex-none rounded-b-md border-2 border-[#1d2733]/40" style={{ background: cape.pattern === "rainbow" ? "linear-gradient(180deg,#e84a4a,#f5a13d,#f5d13d,#37d95f,#3d8fe8,#b04ae8)" : cape.base }} aria-hidden />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold leading-tight">{cape.name}</div>
                    <div className="text-[11px] font-semibold text-[#4c6070]">{owned ? "Owned" : `${cape.cost} coins`}</div>
                  </div>
                  {worn ? (
                    <button type="button" className="vc-btn vc-btn-white px-2.5 py-1 text-xs" aria-label={`Take off the ${cape.name}`}
                      onClick={() => updateSettings({ ...settings, cape: "" })}>Worn ✓</button>
                  ) : (
                    <button type="button" className="vc-btn vc-btn-sand px-2.5 py-1 text-xs" disabled={!owned && !afford}
                      style={!owned && !afford ? { opacity: 0.5, boxShadow: "none" } : undefined}
                      aria-label={owned ? `Wear the ${cape.name}` : `Buy the ${cape.name} for ${cape.cost} coins`}
                      onClick={() => buyCape(cape)}>{owned ? "Wear" : `Buy · ${cape.cost}`}</button>
                  )}
                </div>
              );
            })}
          </div>

          <h3 className="font-display mt-4 text-sm">Movement trails — particles that follow you</h3>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {TRAILS.map((trail) => {
              const owned = cosmetics.trails.includes(trail.id);
              const worn = (settings.trail ?? "") === trail.id;
              const afford = (rec["coins"] ?? 0) >= trail.cost;
              return (
                <div key={trail.id} className="flex items-center gap-2.5 rounded-lg border-2 px-3 py-2"
                  style={{ borderColor: worn ? "#58b02c" : "rgba(29,39,51,0.15)", background: worn ? "#eaf7e0" : "rgba(255,255,255,0.6)" }}>
                  <span className="flex flex-none gap-0.5" aria-hidden>
                    {trail.colors.slice(0, 3).map((c, i) => (
                      <span key={i} className="h-3.5 w-3.5 rounded-sm border border-[#1d2733]/40" style={{ background: `#${c.toString(16).padStart(6, "0")}` }} />
                    ))}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold leading-tight">{trail.name}</div>
                    <div className="text-[11px] font-semibold leading-snug text-[#4c6070]">{owned ? "Owned" : `${trail.cost} coins`}</div>
                  </div>
                  {worn ? (
                    <button type="button" className="vc-btn vc-btn-white px-2.5 py-1 text-xs" aria-label={`Turn off the ${trail.name}`}
                      onClick={() => updateSettings({ ...settings, trail: "" })}>On ✓</button>
                  ) : (
                    <button type="button" className="vc-btn vc-btn-sand px-2.5 py-1 text-xs" disabled={!owned && !afford}
                      style={!owned && !afford ? { opacity: 0.5, boxShadow: "none" } : undefined}
                      aria-label={owned ? `Equip the ${trail.name}` : `Buy the ${trail.name} for ${trail.cost} coins`}
                      onClick={() => buyTrail(trail)}>{owned ? "Equip" : `Buy · ${trail.cost}`}</button>
                  )}
                </div>
              );
            })}
          </div>

          <h3 className="font-display mt-4 text-sm">Coin shop — bundles land in your backpack next game</h3>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {SHOP_BUNDLES.map((b) => {
              const afford = (rec["coins"] ?? 0) >= b.cost;
              return (
                <div key={b.id} className="flex items-center gap-2.5 rounded-lg border-2 border-[#1d2733]/15 bg-white/60 px-3 py-2">
                  <ItemIcon id={b.icon} size={34} />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold leading-tight">{b.name}</div>
                    <div className="text-[11px] font-semibold leading-snug text-[#4c6070]">{b.desc}</div>
                  </div>
                  <button type="button" className="vc-btn vc-btn-sand px-3 py-1 text-xs" disabled={!afford}
                    style={!afford ? { opacity: 0.5, boxShadow: "none" } : undefined}
                    aria-label={`Buy ${b.name} for ${b.cost} coins`}
                    onClick={() => buyBundle(b)}>Buy · {b.cost}</button>
                </div>
              );
            })}
          </div>
          {(Object.keys(pending.items).length > 0 || pending.xp > 0) && (
            <p className="mt-2 text-xs font-bold text-[#3e7d24]">
              Waiting for your next game: {Object.entries(pending.items).map(([id, n]) => `${n}× ${id.replace(/_/g, " ")}`).join(", ")}{pending.xp > 0 ? ` + ${pending.xp} XP` : ""}
            </p>
          )}
        </div>

        {/* Discover preview: public creations */}
        {creations.some((c) => c.isPublic) && (
          <>
            <h2 className="font-display mt-8 text-xl text-white" style={{ textShadow: "2px 2px 0 rgba(29,39,51,0.6)" }}>Discover — public creations</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {creations.filter((c) => c.isPublic).slice(0, 6).map((c) => (
                <div key={c.id} className="vc-panel flex flex-col p-4">
                  <div className="flex items-start gap-3">
                    <ItemIcon id={c.kind === "game" ? (parseGameConfig(c).palette[0] ?? "grass") : (parseModConfig(c).blocks[0]?.id ?? "diamond")} size={46} />
                    <div className="min-w-0">
                      <h3 className="font-display text-base leading-tight">{c.name}</h3>
                      <div className="font-display text-[11px] text-[#3e7d24]">{c.kind === "game" ? "Game" : "Mod"} · Public</div>
                    </div>
                  </div>
                  {c.description && <p className="mt-2 flex-1 text-sm font-semibold text-[#4c6070]">{c.description}</p>}
                  <div className="mt-3">
                    {c.kind === "game" ? (
                      <button type="button" className="vc-btn vc-btn-green px-4 py-1.5 text-sm" aria-label={`Play ${c.name}`} onClick={() => startCustomGame(c)}>Play</button>
                    ) : (
                      <span className="text-xs font-bold text-[#4c6070]">{c.enabled ? "Mod is on" : "Mod is off — switch it on in the Studio"}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* Records + settings strip */}
        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          <div className="vc-panel p-4">
            <h3 className="font-display text-base">Your records</h3>
            {recordsQuery.isPending ? (
              <p className="mt-1 text-sm font-semibold text-[#4c6070]">Loading records…</p>
            ) : (
              <ul className="mt-1 grid gap-1 text-sm font-bold">
                <li>Parkour best time: {rec["parkour_best_ms"] ? `${(rec["parkour_best_ms"]! / 1000).toFixed(1)}s` : "—"}</li>
                <li>Spleef wins: {rec["spleef_wins"] ?? 0}</li>
                <li>Arena best wave: {rec["arena_best_wave"] ?? "—"}</li>
                <li>Sky vaults claimed: {rec["sky_diamonds"] ?? 0}</li>
                <li>Bed Wars match wins: {rec["bedwars_wins"] ?? 0}</li>
                <li>Egg Wars match wins: {rec["eggwars_wins"] ?? 0}</li>
                <li>Bridge Duels won: {rec["bridgeduels_wins"] ?? 0}</li>
              </ul>
            )}
            <p className="mt-2 text-xs font-semibold text-[#4c6070]">Worlds and settings save on this device automatically.</p>
          </div>
          <div className="vc-panel p-4">
            <h3 className="font-display text-base">How to play</h3>
            <ul className="mt-1 grid gap-1 text-sm font-semibold">
              <li><b>Move</b> — WASD or the on-screen joystick</li>
              <li><b>Look</b> — mouse (click to lock) or drag on touch</li>
              <li><b>Mine</b> — hold left-click · <b>Place / use</b> — right-click</li>
              <li><b>Pickaxe tiers</b> — stone, cobblestone &amp; coal need a Wooden Pickaxe or better; iron, copper &amp; lapis need Stone+; gold, diamond, redstone &amp; emerald need Iron+; obsidian needs Diamond. The wrong (or no) pickaxe mines very slowly and the block drops nothing — the game shows you which pickaxe you need.</li>
              <li><b>Survival guide</b> — in Survival, follow the step-by-step guide banner (punch a tree → planks → crafting table → pickaxes → shelter → torches → food → bed → furnace → iron) and tap it or the Guide button to reopen the full guide any time.</li>
              <li><b>Backpack & crafting</b> — E key or the Bag button</li>
              <li><b>Hotbar</b> — keys 1–9, mouse wheel, or tap a slot</li>
              <li><b>Sprint</b> — double-tap W (push the joystick fully forward on touch)</li>
              <li><b>Sneak</b> — hold Shift or the Crouch button: slower and lower, and the sneak edge-guard stops you walking off blocks. Stand up to drop off edges again.</li>
              <li><b>Drops</b> — broken blocks and mob loot pop out into the world: walk over a drop to collect it.</li>
              <li><b>Swim</b> — water really flows: it pours downhill, fills dips and spills off edges. Hold Space to swim up, crouch to dive, and mind the current. A water bucket places a new source; an empty bucket scoops one up.</li>
              <li><b>Day & night</b> — the sun crosses the sky and monsters (zombies, skeletons, spiders, creepers, endermen, slimes, witches and more) come out at night. Kill mobs and mine ores for XP levels.</li>
              <li><b>Sleep</b> — right-click a bed at night to sleep through to morning and set your spawn point.</li>
              <li><b>Farm</b> — hoe dirt into farmland, plant wheat, carrots, potatoes, beetroot, melons, pumpkins, sugar cane and cactus, and harvest when ripe. Feed two animals their favourite food to breed them; bone a wolf to tame it, fish for a cat, saddle a horse to ride.</li>
              <li><b>Village</b> — Survival grows a village near spawn: right-click villagers to trade emeralds. Name tags name your animals; leads walk them home.</li>
              <li><b>Use blocks</b> — right-click chests and barrels to store items, hoppers and dispensers to load them, and ender chests to open your personal stash (every ender chest shows the same one). Right-click furnaces (and blast furnaces / smokers) to smelt, crafting tables for the full recipe list, stonecutters for stone shapes, anvils to repair, grindstones to strip enchantments, and an enchanting table (with lapis + bookshelves) to enchant tools. Tools wear out with use!</li>
              <li><b>Cake</b> — craft a cake (3 wheat, 2 sugar, 1 egg at a crafting table), use it on the ground to set it down, then right-click the cake to eat it a slice at a time.</li>
              <li><b>Redstone</b> — levers, buttons, pressure plates, torches and solar panels power dust trails, repeaters and comparators that light lamps, swing doors, push pistons (sticky ones pull back), fire dispensers and set off TNT. Observers pulse when things change.</li>
              <li><b>Travel</b> — right-click animals and villagers to interact. Place a boat on water, a minecart on rails, or saddle a horse, then right-click to ride; crouch to get off.</li>
              <li><b>Fish</b> — cast a fishing rod toward water and reel in when something bites.</li>
            </ul>
          </div>
        </div>
          </div>
        </div>
      </main>

      {/* Playtime reward progress (in-game only) */}
      {inGame && (
        <div className="vc-panel pointer-events-none fixed bottom-4 left-4 z-40 px-3 py-2" aria-live="polite">
          <div className="font-display text-[11px]">⏱ Playtime {Math.floor(playSecs / 60)}:{String(playSecs % 60).padStart(2, "0")} / 10:00 → +10 coins</div>
          <div className="mt-1 h-[7px] w-[190px] overflow-hidden rounded bg-black/15" role="progressbar" aria-valuenow={Math.round((playSecs / 600) * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Playtime reward progress">
            <div className="h-full" style={{ width: `${(playSecs / 600) * 100}%`, background: "#f2c14e" }} />
          </div>
        </div>
      )}

      {/* Toasts: quest + achievement celebrations */}
      <div className="pointer-events-none fixed bottom-4 right-4 z-40 flex w-[min(88vw,330px)] flex-col gap-2" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="vc-panel vc-toast px-3 py-2 text-sm font-bold">🏆 {t.text}</div>
        ))}
      </div>

      {/* Kit picker */}
      {kitPick && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/50 p-3" role="dialog" aria-label="Choose your kit">
          <div className="vc-panel w-full max-w-lg p-5">
            <h2 className="font-display text-2xl text-center">Kit Arena — choose your kit</h2>
            <div className="mt-4 grid gap-2">
              {KITS.map((k) => (
                <button key={k.id} type="button" aria-pressed={kit === k.id}
                  className="flex items-center gap-3 rounded-lg border-[3px] px-3 py-2 text-left"
                  style={{ borderColor: kit === k.id ? "#58b02c" : "rgba(29,39,51,0.2)", background: kit === k.id ? "#eaf7e0" : "rgba(255,255,255,0.6)" }}
                  onClick={() => setKit(k.id)}>
                  <ItemIcon id={k.icon} size={42} />
                  <span>
                    <span className="font-display block">{k.name}</span>
                    <span className="text-sm font-semibold text-[#4c6070]">{k.desc}</span>
                  </span>
                </button>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button" className="vc-btn vc-btn-white px-4 py-2" onClick={() => setKitPick(false)}>Cancel</button>
              <button type="button" className="vc-btn vc-btn-green px-4 py-2.5" aria-label="Start Kit Arena"
                onClick={() => { setKitPick(false); startGame("arena"); }}>Enter the arena</button>
            </div>
          </div>
        </div>
      )}

      {/* Imported 3D world */}
      <section className="mt-6" aria-label="Tropical island 3D world">
        <div className="vc-panel overflow-hidden">
          <div className="grid sm:grid-cols-[220px_1fr]">
            <img
              src="./assets/tropical-island/photo.png"
              alt="Tropical island 3D world preview"
              className="h-44 w-full object-cover sm:h-full"
            />
            <div className="p-4">
              <h2 className="font-display text-xl text-[#26364a]">Tropical island</h2>
              <p className="mt-1 text-sm font-semibold text-[#4c6070]">
                Explore the complete 32 × 32 3D world, including palm trees, animals, buildings, vehicles and scenery.
              </p>
              <a
                href="./assets/tropical-island/threejs/index.html"
                target="_blank"
                rel="noreferrer"
                className="vc-btn vc-btn-green mt-3 inline-flex px-5 py-2 text-sm"
              >
                Open 3D world
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function LobbyBackdrop({ seed, settings }: { seed: number; settings: Settings }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const noop = () => { /* lobby preview ignores gameplay events */ };
    const engine = new Engine(canvas, "creative", seed, {}, settings, {
      onHud: noop, onEdit: noop, onRecord: noop, onPauseChange: noop, onInventoryRequest: noop,
      onChestRequest: noop, onChestChange: noop, onFurnaceRequest: noop, onEnchantRequest: noop,
      onStationRequest: noop, onTradeRequest: noop, onMapRequest: noop, onNameRequest: noop, onActivity: noop,
    }, true);
    return () => engine.dispose();
    // Preview only needs the seed; settings changes apply when a game starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed]);
  return <canvas ref={ref} className="vc-canvas absolute inset-0" aria-hidden style={{ position: "absolute" }} />;
}

/** Little blocky character preview in a skin's colours, with the equipped
 * cape flowing behind and the chosen hat/hair/outfit applied. */
function SkinAvatar({ skin, cape, hat, hairStyle, hairColor, outfit }: {
  skin: ReturnType<typeof skinById>;
  cape?: CapeDef | null;
  hat?: string;
  hairStyle?: string;
  hairColor?: string;
  outfit?: string;
}) {
  const hair = hairColor ?? skin.hair;
  const shirt = outfit || skin.shirt;
  return (
    <div aria-hidden className="relative flex flex-col items-center" style={{ paddingTop: 6 }}>
      {cape && (
        <div style={{
          position: "absolute", top: 16, left: "50%", transform: "translateX(-50%)",
          width: 40, height: 62, background: cape.base, border: "2px solid rgba(29,39,51,0.4)",
          borderRadius: "0 0 8px 8px", zIndex: 0,
        }}>
          {cape.pattern === "star" && <div style={{ color: cape.accent, textAlign: "center", fontSize: 15, marginTop: 12 }}>★</div>}
          {cape.pattern === "rainbow" && <div style={{ height: "100%", borderRadius: "0 0 6px 6px", background: "linear-gradient(180deg,#e84a4a,#f5a13d,#f5d13d,#37d95f,#3d8fe8,#b04ae8)" }} />}
          {(cape.pattern === "stripes" || cape.pattern === "gem") && <div style={{ background: cape.accent, height: 8, marginTop: 20 }} />}
          {cape.pattern === "checker" && <div style={{ height: "100%", opacity: 0.5, background: "repeating-conic-gradient(#1d2733 0% 25%, transparent 0% 50%) 0 0/14px 14px" }} />}
        </div>
      )}
      <div style={{ width: 26, height: 24, background: skin.skin, border: "2px solid rgba(29,39,51,0.55)", borderRadius: 3, position: "relative", zIndex: 1 }}>
        {hairStyle !== "bald" && hairStyle === "mohawk"
          ? <div style={{ position: "absolute", top: -6, left: 9, width: 6, height: 9, background: hair, borderRadius: "2px 2px 0 0" }} />
          : hairStyle !== "bald" && <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 7, background: hair, borderRadius: "2px 2px 0 0" }} />}
        {hairStyle === "long" && <div style={{ position: "absolute", top: 0, right: -4, width: 4, height: 20, background: hair }} />}
        {hat === "cap" && <div style={{ position: "absolute", top: -5, left: -2, width: 28, height: 6, background: shirt, border: "2px solid rgba(29,39,51,0.55)", borderRadius: 3 }} />}
        {hat === "crown" && <div style={{ position: "absolute", top: -7, left: 2, width: 20, height: 8, background: "#f2c14e", border: "2px solid rgba(29,39,51,0.55)" }} />}
        {hat === "wizard" && <div style={{ position: "absolute", top: -14, left: 5, width: 14, height: 15, background: "#2c3a6e", clipPath: "polygon(50% 0, 100% 100%, 0 100%)" }} />}
        <div style={{ position: "absolute", top: 12, left: 5, width: 4, height: 5, background: "#1d2733" }} />
        <div style={{ position: "absolute", top: 12, right: 5, width: 4, height: 5, background: "#1d2733" }} />
      </div>
      <div style={{ width: 30, height: 26, background: shirt, border: "2px solid rgba(29,39,51,0.55)", borderTop: "none", position: "relative", zIndex: 1 }} />
      <div className="flex" style={{ gap: 3, position: "relative", zIndex: 1 }}>
        <div style={{ width: 12, height: 18, background: skin.pants, border: "2px solid rgba(29,39,51,0.55)", borderTop: "none" }} />
        <div style={{ width: 12, height: 18, background: skin.pants, border: "2px solid rgba(29,39,51,0.55)", borderTop: "none" }} />
      </div>
    </div>
  );
}

function QuestRow({ q, progress, claimed, onClaim }: {
  q: QuestDef;
  progress: number;
  claimed: boolean;
  onClaim: () => void;
}) {
  const [open, setOpen] = useState(false);
  const done = progress >= q.goal;
  const pct = Math.min(100, Math.round((progress / q.goal) * 100));
  const rewardBits = [`${q.rewardCoins} coins`];
  if (q.rewardItem) rewardBits.push(`${q.rewardItem.count}× ${q.rewardItem.id.replace(/_/g, " ")}`);
  if (q.rewardXp) rewardBits.push(`${q.rewardXp} XP`);
  return (
    <div className="rounded-lg border-2 px-3 py-2"
      style={{ borderColor: done && !claimed ? "#f2c14e" : "rgba(29,39,51,0.15)", background: done && !claimed ? "#fdf6dd" : "rgba(255,255,255,0.6)" }}>
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-sm font-bold">{q.title} <span className="font-display text-[11px] text-[#4c6070]">{Math.min(progress, q.goal)}/{q.goal}</span></div>
          <div className="text-xs font-semibold text-[#4c6070]">{q.desc} · Reward: {rewardBits.join(" + ")}</div>
          <div className="mt-1 h-[7px] overflow-hidden rounded bg-black/15" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${q.title} progress`}>
            <div className="h-full" style={{ width: `${pct}%`, background: done ? "#58b02c" : "#3d8fe8" }} />
          </div>
        </div>
        {claimed ? <span className="text-xs font-bold text-[#3e7d24]">Claimed ✓</span>
          : done ? <button type="button" className="vc-btn vc-btn-sand px-3 py-1 text-xs" aria-label={`Claim reward for ${q.title}`} onClick={onClaim}>Claim!</button>
          : <span className="font-display text-xs text-[#4c6070]">{pct}%</span>}
      </div>
      <button type="button" className="vc-btn vc-btn-white mt-2 px-2.5 py-0.5 text-[11px]" aria-expanded={open}
        aria-label={`${open ? "Hide" : "Show"} how to complete the quest ${q.title}`}
        onClick={() => setOpen((v) => !v)}>
        {open ? "▾ Hide steps" : "▸ How to complete"}
      </button>
      {open && (
        <div className="mt-2 rounded-lg border-2 border-dashed border-[#1d2733]/20 bg-white/70 px-3 py-2">
          <div className="text-xs font-bold">📍 Where: <span className="font-semibold text-[#4c6070]">{q.where}</span></div>
          <div className="mt-1 text-xs font-bold">Progress: <span className="font-semibold text-[#4c6070]">{Math.min(progress, q.goal)} of {q.goal} done{done ? " — finished! Tap Claim above to collect your reward." : ""}</span></div>
          <ol className="mt-1.5 grid list-decimal gap-0.5 pl-5 text-[13px] font-semibold text-[#4c6070]">
            {q.howTo.map((line, i) => <li key={i}>{line}</li>)}
          </ol>
          <div className="mt-1.5 text-xs font-bold">🎁 Reward: <span className="font-semibold text-[#4c6070]">{rewardBits.join(" + ")}{q.rewardItem || q.rewardXp ? " (items and XP arrive in your backpack at the start of your next game)" : ""}</span></div>
        </div>
      )}
    </div>
  );
}

function AchievementRow({ a, progress, claimed, onClaim }: {
  a: (typeof ACHIEVEMENTS)[number];
  progress: number;
  claimed: boolean;
  onClaim: () => void;
}) {
  const [open, setOpen] = useState(false);
  const done = progress >= a.goal;
  const how = ACHIEVEMENT_HOWTO[a.id];
  return (
    <div className="rounded-lg border-2 border-[#1d2733]/15 bg-white/60 px-3 py-2">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <div className="text-sm font-bold">{a.title} <span className="font-display text-[11px] text-[#4c6070]">{Math.min(progress, a.goal)}/{a.goal}</span></div>
          <div className="text-xs font-semibold text-[#4c6070]">{a.desc} · {a.rewardCoins} coins</div>
        </div>
        {claimed ? <span className="text-xs font-bold text-[#3e7d24]">Claimed ✓</span>
          : done ? <button type="button" className="vc-btn vc-btn-sand px-2.5 py-1 text-xs" aria-label={`Claim ${a.rewardCoins} coins for ${a.title}`} onClick={onClaim}>Claim {a.rewardCoins}</button>
          : <span className="text-xs font-bold text-[#4c6070]">{Math.round((progress / a.goal) * 100)}%</span>}
      </div>
      {how && (
        <>
          <button type="button" className="vc-btn vc-btn-white mt-1.5 px-2.5 py-0.5 text-[11px]" aria-expanded={open}
            aria-label={`${open ? "Hide" : "Show"} how to earn the achievement ${a.title}`}
            onClick={() => setOpen((v) => !v)}>
            {open ? "▾ Hide steps" : "▸ How to complete"}
          </button>
          {open && (
            <div className="mt-2 rounded-lg border-2 border-dashed border-[#1d2733]/20 bg-white/70 px-3 py-2">
              <div className="text-xs font-bold">📍 Where: <span className="font-semibold text-[#4c6070]">{how.where}</span></div>
              <div className="mt-1 text-xs font-bold">Progress: <span className="font-semibold text-[#4c6070]">{Math.min(progress, a.goal)} of {a.goal} done</span></div>
              <ol className="mt-1.5 grid list-decimal gap-0.5 pl-5 text-[13px] font-semibold text-[#4c6070]">
                {how.howTo.map((line, i) => <li key={i}>{line}</li>)}
              </ol>
              <div className="mt-1.5 text-xs font-bold">🎁 Reward: <span className="font-semibold text-[#4c6070]">{a.rewardCoins} coins</span></div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function ModeCard({ mode, chip, onPlay, onNewWorld }: {
  mode: ModeId;
  chip: string | null;
  onPlay: () => void;
  onNewWorld?: () => void;
}) {
  const [confirmNew, setConfirmNew] = useState(false);
  const info = MODE_INFO[mode];
  return (
    <div className="vc-panel vc-mode-card flex flex-col p-4">
      <div className="flex items-start gap-3">
        <ItemIcon id={MODE_ICONS[mode]} size={52} />
        <div className="min-w-0">
          <h3 className="font-display text-lg leading-tight">{info.name}</h3>
          {mode === "bedwars" && <div className="font-display text-[11px] text-[#3e7d24]">● PUBLIC · 16 PLAYERS · 4 TEAMS OF 4</div>}
          {mode === "eggwars" && <div className="font-display text-[11px] text-[#3e7d24]">● PUBLIC · 8 PLAYERS · 4 TEAMS OF 2</div>}
          {mode === "bridgeduels" && <div className="font-display text-[11px] text-[#3e7d24]">● PUBLIC · 1V1 DUEL</div>}
          {chip && <div className="font-display text-[11px] text-[#3e7d24]">{chip}</div>}
        </div>
      </div>
      <p className="mt-2 flex-1 text-sm font-semibold text-[#4c6070]">{info.tagline}</p>
      <div className="mt-3 flex items-center gap-2">
        <button type="button" className="vc-btn vc-btn-green flex-1 px-4 py-2" aria-label={`Play ${info.name}`} onClick={onPlay}>Play</button>
        {onNewWorld && (
          <button type="button" className="vc-btn vc-btn-white px-3 py-2 text-xs"
            aria-label={confirmNew ? `Confirm new world for ${info.name}` : `New world for ${info.name}`}
            onClick={() => { if (confirmNew) { onNewWorld(); setConfirmNew(false); } else setConfirmNew(true); }}>
            {confirmNew ? "Sure?" : "New world"}
          </button>
        )}
      </div>
    </div>
  );
}
