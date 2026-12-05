import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../api";
import { BLOCKS, ITEMS, itemName } from "./blocks";
import { MODE_INFO, type ModeId } from "./worldgen";
import {
BIOMES, SKY_PRESETS, WIN_CONDITIONS,
defaultGameConfig, defaultModConfig, gameSummary, modSummary,
parseGameConfig, parseModConfig, sanitizeGameConfig, sanitizeModConfig,
type Creation, type GameConfig, type ModConfig,
} from "./creator";
import { ItemIcon } from "./ui";

type Tab = "game" | "mod" | "mine" | "discover";

const FIELDS = new Proxy({}, { get: () => new Proxy({}, { get: () => ({}) }) }) as any;

interface StudioProps {
  creations: Creation[];
  loading: boolean;
  token?: string;
  initialTab: Tab;
  onPlayGame: (c: Creation) => void;
  onBack: () => void;
}

// Bed Wars is a fixed public match mode, not a custom-game template.
const MODE_LIST = (Object.keys(MODE_INFO) as ModeId[]).filter(
  (m) => m !== "bedwars" && m !== "eggwars" && m !== "bridgeduels" && m !== "oneblock",
);
const ALL_ITEM_IDS = [...BLOCKS.map((b) => b.id), ...ITEMS.map((i) => i.id)];

export function Studio({ creations, loading, token, initialTab, onPlayGame, onBack }: StudioProps) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState("");

  const saveMut = useMutation({
    mutationFn: async (args: { id?: number; kind: "game" | "mod"; name: string; description: string; config: string; isPublic: boolean; enabled: boolean }) =>
      await api.saveCreation({ ...args, token }),
    onSuccess: (_r, args) => {
      queryClient.invalidateQueries({ queryKey: ["creations"] });
      setNotice(args.id ? "Saved your changes." : `Saved “${args.name}” to My Creations.`);
      setTab("mine");
    },
    onError: (e) => setNotice(e instanceof Error ? e.message : "Saving failed — try again."),
  });
  const deleteMut = useMutation({
    mutationFn: async (id: number) => await api.deleteCreation({ id, token }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["creations"] }); setNotice("Deleted."); },
    onError: (e) => setNotice(e instanceof Error ? e.message : "Delete failed — try again."),
  });
  const patchMut = useMutation({
    mutationFn: async (c: Creation & { configObj: GameConfig | ModConfig }) =>
      await api.saveCreation({
        id: c.id, kind: c.kind, name: c.name, description: c.description,
        config: JSON.stringify(c.configObj), isPublic: c.isPublic, enabled: c.enabled, token,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["creations"] }),
    onError: (e) => setNotice(e instanceof Error ? e.message : "That change failed — try again."),
  });

  const myGames = creations.filter((c) => c.kind === "game");
  const myMods = creations.filter((c) => c.kind === "mod");
  const publicOnes = creations.filter((c) => c.isPublic);

  return (
    <div className="relative min-h-screen" style={{ background: "linear-gradient(180deg, #5ea9dd 0%, #87c5eb 40%, #a8d8f0 100%)" }}>
      <main className="relative z-10 mx-auto w-full max-w-5xl px-4 pb-14 pt-6">
        <div className="flex items-center gap-3">
          <button type="button" className="vc-btn vc-btn-white px-3 py-1.5 text-sm" aria-label="Back to lobby" onClick={onBack}>← Lobby</button>
          <h1 className="font-display text-3xl text-white" style={{ textShadow: "2px 2px 0 #2c5c1a, 4px 4px 0 rgba(29,39,51,0.5)" }}>
            Creator <span style={{ color: "#f2c14e" }}>Studio</span>
          </h1>
        </div>
        <p className="mt-2 max-w-2xl text-[15px] font-bold text-white" style={{ textShadow: "1px 1px 0 rgba(29,39,51,0.65)" }}>
          Describe an idea and the AI builds a playable game or a mod for you. Tune every setting, then choose who sees it:
          <b> Public</b> creations appear in Discover; <b>Private</b> ones stay in My Creations.
        </p>

        <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Creator Studio sections">
          {([
            ["game", "AI Game Maker"],
            ["mod", "AI Mod Maker"],
            ["mine", `My Creations (${creations.length})`],
            ["discover", `Discover (${publicOnes.length})`],
          ] as [Tab, string][]).map(([t, label]) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t}
              className={`vc-btn px-4 py-2 ${tab === t ? "vc-btn-green" : "vc-btn-white"}`}
              onClick={() => setTab(t)}>{label}</button>
          ))}
        </div>

        {notice && (
          <div className="vc-panel mt-3 px-4 py-2 text-sm font-bold" role="status">{notice}</div>
        )}

        {tab === "game" && (
          <GameMaker
            onSave={(draft) => saveMut.mutate({
              id: draft.id, kind: "game", name: draft.name, description: draft.description,
              config: JSON.stringify(sanitizeGameConfig(draft.config)), isPublic: draft.isPublic, enabled: true,
            })}
            saving={saveMut.isPending}
          />
        )}
        {tab === "mod" && (
          <ModMaker
            onSave={(draft) => saveMut.mutate({
              id: draft.id, kind: "mod", name: draft.name, description: draft.description,
              config: JSON.stringify(sanitizeModConfig(draft.config)), isPublic: draft.isPublic, enabled: draft.enabled,
            })}
            saving={saveMut.isPending}
          />
        )}
        {tab === "mine" && (
          <MyCreations
            games={myGames} mods={myMods} loading={loading}
            onPlayGame={onPlayGame}
            onEditGame={() => setTab("game")}
            onEditMod={() => setTab("mod")}
            editGameRef={editGameBus}
            editModRef={editModBus}
            onTogglePublic={(c) => patchMut.mutate({ ...c, isPublic: !c.isPublic, configObj: c.kind === "game" ? parseGameConfig(c) : parseModConfig(c) })}
            onToggleEnabled={(c) => patchMut.mutate({ ...c, enabled: !c.enabled, configObj: parseModConfig(c) })}
            onDuplicate={(c) => saveMut.mutate({
              kind: c.kind, name: `${c.name} copy`.slice(0, 80), description: c.description,
              config: c.config, isPublic: c.isPublic, enabled: c.enabled,
            })}
            onDelete={(id) => deleteMut.mutate(id)}
          />
        )}
        {tab === "discover" && (
          <Discover
            creations={publicOnes} loading={loading}
            onPlayGame={onPlayGame}
            onToggleEnabled={(c) => patchMut.mutate({ ...c, enabled: !c.enabled, configObj: parseModConfig(c) })}
          />
        )}
      </main>
    </div>
  );
}

// Tiny module-level buses so My Creations can hand a creation to the maker
// forms for editing without prop-drilling a dozen callbacks.
const editGameBus: { current: Creation | null; nonce: number } = { current: null, nonce: 0 };
const editModBus: { current: Creation | null; nonce: number } = { current: null, nonce: 0 };

// ---------- shared form bits ----------
function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <div>
      <span className="font-display block text-[13px]">{label}</span>
      <span className="mt-1 block">{children}</span>
      {hint && <span className="mt-0.5 block text-xs font-semibold text-[#4c6070]">{hint}</span>}
    </div>
  );
}
const inputCls = "w-full rounded-lg border-2 border-[#1d2733]/30 bg-white px-2.5 py-1.5 text-sm font-semibold";
const selectCls = inputCls;

function Slider({ label, value, min, max, step, onChange, format }: {
  label: string; value: number; min: number; max: number; step: number;
  onChange: (v: number) => void; format?: (v: number) => string;
}) {
  return (
    <div>
      <label className="font-display block text-[13px]">{label}: {format ? format(value) : value}</label>
      <input type="range" min={min} max={max} step={step} value={value} className="w-full"
        aria-label={label}
        onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

function VisibilityPicker({ isPublic, onChange }: { isPublic: boolean; onChange: (v: boolean) => void }) {
  return (
    <Field label="Who can see it?" hint={isPublic ? "Public: listed in Discover for anyone opening Voxelcraft." : "Private: only in your My Creations."}>
      <span className="flex gap-2">
        <button type="button" aria-pressed={isPublic} className={`vc-btn px-3 py-1.5 text-sm ${isPublic ? "vc-btn-green" : "vc-btn-white"}`} onClick={() => onChange(true)}>Public</button>
        <button type="button" aria-pressed={!isPublic} className={`vc-btn px-3 py-1.5 text-sm ${!isPublic ? "vc-btn-green" : "vc-btn-white"}`} onClick={() => onChange(false)}>Private</button>
      </span>
    </Field>
  );
}

function SkyPicker({ value, onChange, allowNone }: { value: string; onChange: (v: string) => void; allowNone?: boolean }) {
  return (
    <div>
      <span className="font-display block text-[13px]">Sky colour</span>
      <div className="mt-1 flex flex-wrap items-center gap-1.5">
        {SKY_PRESETS.map((c) => (
          <button key={c} type="button" aria-label={`Sky colour ${c}`} aria-pressed={value === c}
            className="h-8 w-8 rounded-lg border-[3px]"
            style={{ background: c, borderColor: value === c ? "#1d2733" : "rgba(29,39,51,0.25)" }}
            onClick={() => onChange(c)} />
        ))}
        <input type="color" value={value || "#87c5eb"} aria-label="Custom sky colour"
          className="h-8 w-10 rounded-lg border-2 border-[#1d2733]/30 bg-white"
          onChange={(e) => onChange(e.target.value)} />
        {allowNone && (
          <button type="button" className={`vc-btn px-2 py-1 text-xs ${value === "" ? "vc-btn-green" : "vc-btn-white"}`}
            aria-pressed={value === ""} onClick={() => onChange("")}>No change</button>
        )}
      </div>
    </div>
  );
}

// ---------- AI Game Maker ----------
interface GameDraft { id?: number; name: string; description: string; isPublic: boolean; config: GameConfig }

function GameMaker({ onSave, saving }: { onSave: (d: GameDraft) => void; saving: boolean }) {
  const [prompt, setPrompt] = useState("");
  const [template, setTemplate] = useState<ModeId>("survival");
  const [biome, setBiome] = useState<GameConfig["biome"]>("meadow");
  const [promptError, setPromptError] = useState("");
  const [draft, setDraft] = useState<GameDraft | null>(null);

  // My Creations hands a game over for editing through the bus before this
  // tab mounts; pick it up once on mount.
  useEffect(() => {
    const c = editGameBus.current;
    if (c) {
      editGameBus.current = null;
      setDraft({ id: c.id, name: c.name, description: c.description, isPublic: c.isPublic, config: parseGameConfig(c) });
    }
  }, []);

  const genMut = useMutation({
    mutationFn: async () => await api.generateGameDraft({
      prompt: prompt.trim(),
      template: (["survival", "creative", "sky", "parkour", "spleef", "arena"] as const).includes(template as "survival")
        ? (template as "survival" | "creative" | "sky" | "parkour" | "spleef" | "arena")
        : "survival",
      biome,
    }),
    onSuccess: (r) => setDraft({ name: r.name, description: r.description, isPublic: false, config: sanitizeGameConfig(r.config) }),
    onError: (e) => setPromptError(e instanceof Error ? e.message : "The AI could not design that — try different words."),
  });

  const cfg = draft?.config;
  const setCfg = (patch: Partial<GameConfig>) => {
    if (!draft) return;
    setDraft({ ...draft, config: { ...draft.config, ...patch } });
  };
  const togglePalette = (id: string) => {
    if (!cfg) return;
    const has = cfg.palette.includes(id);
    const next = has ? cfg.palette.filter((x) => x !== id) : [...cfg.palette, id].slice(0, 8);
    setCfg({ palette: next });
  };

  return (
    <div className="mt-4 grid gap-4">
      <div className="vc-panel p-4">
        <h2 className="font-display text-lg">Describe your game</h2>
        <textarea
          className={`${inputCls} mt-2 min-h-20`}
          {...FIELDS.generateGameDraft.prompt}
          placeholder="Example: a snowy parkour race across floating islands with low gravity and a 3-minute timer"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          aria-label="Describe the game you want the AI to make"
        />
        {promptError && <p className="mt-1 text-sm font-bold text-[#c02727]">{promptError}</p>}
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label="Start from a template">
            <select className={selectCls} value={template} onChange={(e) => setTemplate(e.target.value as ModeId)} aria-label="Game template">
              {MODE_LIST.map((m) => <option key={m} value={m}>{MODE_INFO[m].name} — {MODE_INFO[m].tagline}</option>)}
            </select>
          </Field>
          <Field label="World / biome">
            <select className={selectCls} value={biome} onChange={(e) => setBiome(e.target.value as GameConfig["biome"])} aria-label="World biome">
              {BIOMES.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </Field>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="vc-btn vc-btn-green px-5 py-2.5" disabled={genMut.isPending}
            aria-label="Generate my game with AI"
            onClick={() => {
              if (prompt.trim().length < 3) { setPromptError("Tell the AI a little more — at least a few words about your game."); return; }
              setPromptError("");
              genMut.mutate();
            }}>
            {genMut.isPending ? "The AI is designing…" : "Generate with AI"}
          </button>
          <button type="button" className="vc-btn vc-btn-white px-4 py-2.5 text-sm"
            aria-label="Start from a blank game instead"
            onClick={() => setDraft({ name: "My Game", description: "", isPublic: false, config: { ...defaultGameConfig(), template, biome } })}>
            Start blank instead
          </button>
        </div>
        {genMut.isPending && <p className="mt-2 text-sm font-semibold text-[#4c6070]">Designing your world, rules and goals — this can take a few seconds.</p>}
      </div>

      {draft && cfg && (
        <div className="vc-panel p-4">
          <h2 className="font-display text-lg">{draft.id ? "Edit your game" : "Your game — tune everything"}</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Game name">
              <input className={inputCls} {...FIELDS.saveCreation.name} value={draft.name} aria-label="Game name"
                onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </Field>
            <VisibilityPicker isPublic={draft.isPublic} onChange={(v) => setDraft({ ...draft, isPublic: v })} />
          </div>
          <div className="mt-3">
            <Field label="Description (shown on the game card)">
              <textarea className={`${inputCls} min-h-14`} {...FIELDS.saveCreation.description} value={draft.description} aria-label="Game description"
                onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
            </Field>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Template (base game type)">
              <select className={selectCls} value={cfg.template} aria-label="Template"
                onChange={(e) => setCfg({ template: e.target.value as ModeId })}>
                {MODE_LIST.map((m) => <option key={m} value={m}>{MODE_INFO[m].name}</option>)}
              </select>
            </Field>
            <Field label="Biome">
              <select className={selectCls} value={cfg.biome} aria-label="Biome"
                onChange={(e) => setCfg({ biome: e.target.value as GameConfig["biome"] })}>
                {BIOMES.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </Field>
            <Field label="Win condition">
              <select className={selectCls} value={cfg.winCondition} aria-label="Win condition"
                onChange={(e) => setCfg({ winCondition: e.target.value as GameConfig["winCondition"] })}>
                {WIN_CONDITIONS.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
            </Field>
            {cfg.winCondition === "collect" && (
              <>
                <Field label="Goal item to collect">
                  <select className={selectCls} value={cfg.goalItem} aria-label="Goal item"
                    onChange={(e) => setCfg({ goalItem: e.target.value })}>
                    {ALL_ITEM_IDS.map((id) => <option key={id} value={id}>{itemName(id)}</option>)}
                  </select>
                </Field>
                <Field label="How many to collect">
                  <input type="number" min={1} max={50} className={inputCls} value={cfg.goalCount} aria-label="Goal count"
                    onChange={(e) => setCfg({ goalCount: Number(e.target.value) })} />
                </Field>
              </>
            )}
            {cfg.winCondition === "waves" && (
              <Field label="Waves to survive">
                <input type="number" min={1} max={50} className={inputCls} value={cfg.goalCount} aria-label="Waves to survive"
                  onChange={(e) => setCfg({ goalCount: Number(e.target.value) })} />
              </Field>
            )}
            <Field label="Timer (minutes, 0 = none)">
              <input type="number" min={0} max={60} step={0.5} className={inputCls} value={cfg.timerSec / 60} aria-label="Timer in minutes"
                onChange={(e) => setCfg({ timerSec: Math.round(Number(e.target.value) * 60) })} />
            </Field>
            {(cfg.template === "spleef" || cfg.template === "arena") && (
              <>
                <Field label={cfg.template === "spleef" ? "Bots in the arena" : "Bots in wave 1 (grows each wave)"}>
                  <input type="number" min={0} max={8} className={inputCls} value={cfg.botCount} aria-label="Bot count"
                    onChange={(e) => setCfg({ botCount: Number(e.target.value) })} />
                </Field>
                <Field label="Bot difficulty">
                  <select className={selectCls} value={cfg.botDifficulty} aria-label="Bot difficulty"
                    onChange={(e) => setCfg({ botDifficulty: e.target.value as GameConfig["botDifficulty"] })}>
                    <option value="easy">Easy</option>
                    <option value="normal">Normal</option>
                    <option value="hard">Hard</option>
                  </select>
                </Field>
              </>
            )}
            <Field label="Starting kit (Arena) / gear style">
              <select className={selectCls} value={cfg.kit} aria-label="Starting kit"
                onChange={(e) => setCfg({ kit: e.target.value as GameConfig["kit"] })}>
                <option value="knight">Knight — sword, shield, food</option>
                <option value="archer">Archer — bow and arrows</option>
                <option value="builder">Builder — blocks and tools</option>
                <option value="none">None / default</option>
              </select>
            </Field>
            <Field label="World seed" hint="Same seed = same world. Randomize for a fresh one.">
              <span className="flex gap-2">
                <input type="number" min={1} max={999999999} className={inputCls} value={cfg.seed} aria-label="World seed"
                  onChange={(e) => setCfg({ seed: Number(e.target.value) })} />
                <button type="button" className="vc-btn vc-btn-white px-3 py-1 text-xs" aria-label="Randomize world seed"
                  onClick={() => setCfg({ seed: Math.floor(Math.random() * 900000) + 1000 })}>Random</button>
              </span>
            </Field>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <Slider label="Gravity" value={cfg.gravity} min={0.3} max={1.8} step={0.05} format={(v) => `×${v.toFixed(2)}`} onChange={(v) => setCfg({ gravity: v })} />
            <Slider label="Run speed" value={cfg.speed} min={0.5} max={2} step={0.05} format={(v) => `×${v.toFixed(2)}`} onChange={(v) => setCfg({ speed: v })} />
            <Slider label="Jump height" value={cfg.jump} min={0.5} max={1.8} step={0.05} format={(v) => `×${v.toFixed(2)}`} onChange={(v) => setCfg({ jump: v })} />
          </div>

          <div className="mt-4">
            <SkyPicker value={cfg.skyColor} onChange={(v) => setCfg({ skyColor: v })} />
          </div>

          <div className="mt-4">
            <span className="font-display block text-[13px]">Featured blocks (palette — up to 8)</span>
            <p className="text-xs font-semibold text-[#4c6070]">Parkour courses are built from these, Creative games lead with them, and they flavour the world.</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {BLOCKS.map((b) => {
                const on = cfg.palette.includes(b.id);
                return (
                  <button key={b.id} type="button" aria-pressed={on} aria-label={`Palette block ${b.name}`}
                    className="flex flex-col items-center rounded-lg border-2 px-1.5 py-1"
                    style={{ borderColor: on ? "#58b02c" : "rgba(29,39,51,0.15)", background: on ? "#eaf7e0" : "rgba(255,255,255,0.55)", width: 64 }}
                    onClick={() => togglePalette(b.id)}>
                    <ItemIcon id={b.id} size={28} />
                    <span className="text-[10px] font-bold leading-tight text-center">{b.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-4">
            <span className="font-display block text-[13px]">Starting items (Survival & Sky games)</span>
            <div className="mt-1 grid gap-1.5">
              {cfg.startItems.map((s, i) => (
                <div key={i} className="flex items-center gap-2 text-sm font-bold">
                  <ItemIcon id={s.id} size={26} />
                  <span className="flex-1">{itemName(s.id)}</span>
                  <input type="number" min={1} max={64} className="w-20 rounded-lg border-2 border-[#1d2733]/30 px-2 py-1"
                    value={s.count} aria-label={`Count of ${itemName(s.id)}`}
                    onChange={(e) => {
                      const next = [...cfg.startItems];
                      next[i] = { ...s, count: Number(e.target.value) };
                      setCfg({ startItems: next });
                    }} />
                  <button type="button" className="vc-btn vc-btn-red px-2 py-1 text-xs" aria-label={`Remove ${itemName(s.id)} from starting items`}
                    onClick={() => setCfg({ startItems: cfg.startItems.filter((_, j) => j !== i) })}>Remove</button>
                </div>
              ))}
              {cfg.startItems.length < 6 && (
                <AddItemRow onAdd={(id) => setCfg({ startItems: [...cfg.startItems, { id, count: 1 }] })} />
              )}
            </div>
          </div>

          <div className="mt-4 rounded-lg border-2 border-dashed border-[#1d2733]/25 bg-white/50 p-3">
            <span className="font-display text-[13px]">Preview — what the AI made</span>
            <ul className="mt-1 grid gap-0.5 text-sm font-semibold text-[#33506b]">
              <li>{MODE_INFO[cfg.template].name} in a {BIOMES.find((b) => b.id === cfg.biome)?.name} world, seed {cfg.seed}</li>
              {gameSummary(cfg).map((row) => <li key={row}>{row}</li>)}
              <li>Palette: {cfg.palette.map((id) => itemName(id)).join(", ") || "default blocks"}</li>
              {cfg.startItems.length > 0 && <li>Starts with: {cfg.startItems.map((s) => `${s.count}× ${itemName(s.id)}`).join(", ")}</li>}
              <li>{draft.isPublic ? "Public — will appear in Discover" : "Private — only in My Creations"}</li>
            </ul>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="vc-btn vc-btn-green px-6 py-2.5" disabled={saving || !draft.name.trim()}
              aria-label="Save this game"
              onClick={() => onSave(draft)}>
              {saving ? "Saving…" : draft.id ? "Save changes" : "Save game"}
            </button>
            <span className="self-center text-xs font-semibold text-[#4c6070]">After saving, hit Play in My Creations to test it.</span>
          </div>
        </div>
      )}
    </div>
  );
}

function AddItemRow({ onAdd }: { onAdd: (id: string) => void }) {
  const [pick, setPick] = useState(ALL_ITEM_IDS[0]!);
  return (
    <div className="flex items-center gap-2">
      <select className={`${selectCls} max-w-56`} value={pick} aria-label="Item to add"
        onChange={(e) => setPick(e.target.value)}>
        {ALL_ITEM_IDS.map((id) => <option key={id} value={id}>{itemName(id)}</option>)}
      </select>
      <button type="button" className="vc-btn vc-btn-white px-3 py-1 text-xs" aria-label="Add starting item" onClick={() => onAdd(pick)}>Add item</button>
    </div>
  );
}

// ---------- AI Mod Maker ----------
interface ModDraft { id?: number; name: string; description: string; isPublic: boolean; enabled: boolean; config: ModConfig }

function slugifyModId(name: string): string {
  const s = name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 30);
  return `mod_${s || "thing"}`;
}

function ModMaker({ onSave, saving }: { onSave: (d: ModDraft) => void; saving: boolean }) {
  const [prompt, setPrompt] = useState("");
  const [promptError, setPromptError] = useState("");
  const [draft, setDraft] = useState<ModDraft | null>(null);

  useEffect(() => {
    const c = editModBus.current;
    if (c) {
      editModBus.current = null;
      setDraft({ id: c.id, name: c.name, description: c.description, isPublic: c.isPublic, enabled: c.enabled, config: parseModConfig(c) });
    }
  }, []);

  const genMut = useMutation({
    mutationFn: async () => await api.generateModDraft({ prompt: prompt.trim() }),
    onSuccess: (r) => setDraft({ name: r.name, description: r.description, isPublic: false, enabled: true, config: sanitizeModConfig(r.config) }),
    onError: (e) => setPromptError(e instanceof Error ? e.message : "The AI could not design that mod — try different words."),
  });

  const cfg = draft?.config;
  const setCfg = (patch: Partial<ModConfig>) => {
    if (!draft) return;
    setDraft({ ...draft, config: { ...draft.config, ...patch } });
  };
  const ownIds = useMemo(() => [...(cfg?.blocks.map((b) => b.id) ?? []), ...(cfg?.items.map((i) => i.id) ?? [])], [cfg]);
  const recipeIds = [...ownIds, ...ALL_ITEM_IDS];

  return (
    <div className="mt-4 grid gap-4">
      <div className="vc-panel p-4">
        <h2 className="font-display text-lg">Describe your mod</h2>
        <textarea
          className={`${inputCls} mt-2 min-h-20`}
          {...FIELDS.generateModDraft.prompt}
          placeholder="Example: a crystal mod with glowing purple blocks, a crystal sword, and floaty low-gravity jumps"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          aria-label="Describe the mod you want the AI to make"
        />
        {promptError && <p className="mt-1 text-sm font-bold text-[#c02727]">{promptError}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="vc-btn vc-btn-green px-5 py-2.5" disabled={genMut.isPending}
            aria-label="Generate my mod with AI"
            onClick={() => {
              if (prompt.trim().length < 3) { setPromptError("Tell the AI a little more — at least a few words about your mod."); return; }
              setPromptError("");
              genMut.mutate();
            }}>
            {genMut.isPending ? "The AI is designing…" : "Generate with AI"}
          </button>
          <button type="button" className="vc-btn vc-btn-white px-4 py-2.5 text-sm"
            aria-label="Start from a blank mod instead"
            onClick={() => setDraft({ name: "My Mod", description: "", isPublic: false, enabled: true, config: defaultModConfig() })}>
            Start blank instead
          </button>
        </div>
        {genMut.isPending && <p className="mt-2 text-sm font-semibold text-[#4c6070]">Inventing blocks, items, recipes and rule tweaks — this can take a few seconds.</p>}
      </div>

      {draft && cfg && (
        <div className="vc-panel p-4">
          <h2 className="font-display text-lg">{draft.id ? "Edit your mod" : "Your mod — tune everything"}</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Mod name">
              <input className={inputCls} {...FIELDS.saveCreation.name} value={draft.name} aria-label="Mod name"
                onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </Field>
            <VisibilityPicker isPublic={draft.isPublic} onChange={(v) => setDraft({ ...draft, isPublic: v })} />
          </div>
          <div className="mt-3">
            <Field label="Description">
              <textarea className={`${inputCls} min-h-14`} {...FIELDS.saveCreation.description} value={draft.description} aria-label="Mod description"
                onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
            </Field>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Field label="Applies to">
              <select className={selectCls} value={cfg.appliesTo} aria-label="Mod applies to"
                onChange={(e) => setCfg({ appliesTo: e.target.value as ModConfig["appliesTo"] })}>
                <option value="all">All games</option>
                <option value="custom">Only my custom games</option>
                {MODE_LIST.map((m) => <option key={m} value={m}>Only {MODE_INFO[m].name}</option>)}
              </select>
            </Field>
            <Field label="Mod is on (enabled)">
              <span className="flex gap-2">
                <button type="button" aria-pressed={draft.enabled} className={`vc-btn px-3 py-1.5 text-sm ${draft.enabled ? "vc-btn-green" : "vc-btn-white"}`} onClick={() => setDraft({ ...draft, enabled: true })}>On</button>
                <button type="button" aria-pressed={!draft.enabled} className={`vc-btn px-3 py-1.5 text-sm ${!draft.enabled ? "vc-btn-green" : "vc-btn-white"}`} onClick={() => setDraft({ ...draft, enabled: false })}>Off</button>
              </span>
            </Field>
          </div>

          <div className="mt-4">
            <span className="font-display block text-[13px]">Custom blocks (up to 4)</span>
            <div className="mt-1 grid gap-2">
              {cfg.blocks.map((b, i) => (
                <div key={i} className="flex flex-wrap items-center gap-2 rounded-lg border-2 border-[#1d2733]/15 bg-white/60 px-2 py-2">
                  <span className="h-9 w-9 rounded-md border-2 border-[#1d2733]/40" style={{ background: b.color }} aria-hidden />
                  <input className="w-40 rounded-lg border-2 border-[#1d2733]/30 px-2 py-1 text-sm font-semibold" value={b.name} maxLength={40}
                    aria-label={`Block ${i + 1} name`}
                    onChange={(e) => {
                      const next = [...cfg.blocks];
                      next[i] = { ...b, name: e.target.value, id: slugifyModId(e.target.value) };
                      setCfg({ blocks: next });
                    }} />
                  <input type="color" value={b.color} aria-label={`Block ${i + 1} colour`} className="h-9 w-11 rounded-lg border-2 border-[#1d2733]/30 bg-white"
                    onChange={(e) => { const next = [...cfg.blocks]; next[i] = { ...b, color: e.target.value }; setCfg({ blocks: next }); }} />
                  <label className="text-xs font-bold">Hardness
                    <input type="number" min={0.1} max={10} step={0.1} className="ml-1 w-16 rounded-lg border-2 border-[#1d2733]/30 px-1.5 py-1"
                      value={b.hardness} aria-label={`Block ${i + 1} hardness`}
                      onChange={(e) => { const next = [...cfg.blocks]; next[i] = { ...b, hardness: Number(e.target.value) }; setCfg({ blocks: next }); }} />
                  </label>
                  <button type="button" className="vc-btn vc-btn-red px-2 py-1 text-xs" aria-label={`Remove block ${b.name}`}
                    onClick={() => setCfg({ blocks: cfg.blocks.filter((_, j) => j !== i) })}>Remove</button>
                </div>
              ))}
              {cfg.blocks.length < 4 && (
                <button type="button" className="vc-btn vc-btn-white px-3 py-1.5 text-xs self-start" aria-label="Add a custom block"
                  onClick={() => setCfg({ blocks: [...cfg.blocks, { id: slugifyModId(`Block ${cfg.blocks.length + 1}`), name: `Block ${cfg.blocks.length + 1}`, color: "#b04ae8", hardness: 1 }] })}>
                  Add a block
                </button>
              )}
            </div>
          </div>

          <div className="mt-4">
            <span className="font-display block text-[13px]">Custom items (up to 4)</span>
            <div className="mt-1 grid gap-2">
              {cfg.items.map((it, i) => (
                <div key={i} className="flex flex-wrap items-center gap-2 rounded-lg border-2 border-[#1d2733]/15 bg-white/60 px-2 py-2">
                  <span className="h-9 w-9 rounded-md border-2 border-[#1d2733]/40" style={{ background: it.color }} aria-hidden />
                  <input className="w-40 rounded-lg border-2 border-[#1d2733]/30 px-2 py-1 text-sm font-semibold" value={it.name} maxLength={40}
                    aria-label={`Item ${i + 1} name`}
                    onChange={(e) => {
                      const next = [...cfg.items];
                      next[i] = { ...it, name: e.target.value, id: slugifyModId(e.target.value) };
                      setCfg({ items: next });
                    }} />
                  <input type="color" value={it.color} aria-label={`Item ${i + 1} colour`} className="h-9 w-11 rounded-lg border-2 border-[#1d2733]/30 bg-white"
                    onChange={(e) => { const next = [...cfg.items]; next[i] = { ...it, color: e.target.value }; setCfg({ items: next }); }} />
                  <select className="rounded-lg border-2 border-[#1d2733]/30 px-2 py-1 text-sm font-semibold" value={it.kind} aria-label={`Item ${i + 1} kind`}
                    onChange={(e) => { const next = [...cfg.items]; next[i] = { ...it, kind: e.target.value as ModConfig["items"][number]["kind"] }; setCfg({ items: next }); }}>
                    <option value="gem">Gem / treasure</option>
                    <option value="food">Food</option>
                    <option value="sword">Sword</option>
                  </select>
                  {it.kind === "food" && (
                    <label className="text-xs font-bold">Food value
                      <input type="number" min={1} max={20} className="ml-1 w-16 rounded-lg border-2 border-[#1d2733]/30 px-1.5 py-1" value={it.food}
                        aria-label={`Item ${i + 1} food value`}
                        onChange={(e) => { const next = [...cfg.items]; next[i] = { ...it, food: Number(e.target.value) }; setCfg({ items: next }); }} />
                    </label>
                  )}
                  {it.kind === "sword" && (
                    <label className="text-xs font-bold">Damage
                      <input type="number" min={1} max={20} className="ml-1 w-16 rounded-lg border-2 border-[#1d2733]/30 px-1.5 py-1" value={it.damage}
                        aria-label={`Item ${i + 1} damage`}
                        onChange={(e) => { const next = [...cfg.items]; next[i] = { ...it, damage: Number(e.target.value) }; setCfg({ items: next }); }} />
                    </label>
                  )}
                  <button type="button" className="vc-btn vc-btn-red px-2 py-1 text-xs" aria-label={`Remove item ${it.name}`}
                    onClick={() => setCfg({ items: cfg.items.filter((_, j) => j !== i) })}>Remove</button>
                </div>
              ))}
              {cfg.items.length < 4 && (
                <button type="button" className="vc-btn vc-btn-white px-3 py-1.5 text-xs self-start" aria-label="Add a custom item"
                  onClick={() => setCfg({ items: [...cfg.items, { id: slugifyModId(`Item ${cfg.items.length + 1}`), name: `Item ${cfg.items.length + 1}`, color: "#f2c14e", kind: "gem", food: 0, damage: 0 }] })}>
                  Add an item
                </button>
              )}
            </div>
          </div>

          <div className="mt-4">
            <span className="font-display block text-[13px]">Crafting recipes (up to 4)</span>
            <div className="mt-1 grid gap-2">
              {cfg.recipes.map((r, i) => (
                <div key={i} className="rounded-lg border-2 border-[#1d2733]/15 bg-white/60 px-2 py-2">
                  <div className="flex flex-wrap items-center gap-2 text-sm font-bold">
                    <span>Makes</span>
                    <select className="rounded-lg border-2 border-[#1d2733]/30 px-2 py-1" value={r.out} aria-label={`Recipe ${i + 1} result`}
                      onChange={(e) => { const next = [...cfg.recipes]; next[i] = { ...r, out: e.target.value }; setCfg({ recipes: next }); }}>
                      {recipeIds.map((id) => <option key={id} value={id}>{itemName(id)}</option>)}
                    </select>
                    <span>×</span>
                    <input type="number" min={1} max={64} className="w-16 rounded-lg border-2 border-[#1d2733]/30 px-1.5 py-1" value={r.outCount}
                      aria-label={`Recipe ${i + 1} result count`}
                      onChange={(e) => { const next = [...cfg.recipes]; next[i] = { ...r, outCount: Number(e.target.value) }; setCfg({ recipes: next }); }} />
                    <button type="button" className="vc-btn vc-btn-red px-2 py-1 text-xs" aria-label={`Remove recipe ${i + 1}`}
                      onClick={() => setCfg({ recipes: cfg.recipes.filter((_, j) => j !== i) })}>Remove recipe</button>
                  </div>
                  <div className="mt-1.5 grid gap-1">
                    {Object.entries(r.needs).map(([nid, n]) => (
                      <div key={nid} className="flex items-center gap-2 text-sm font-semibold">
                        <ItemIcon id={nid} size={22} />
                        <span className="flex-1">{itemName(nid)}</span>
                        <input type="number" min={1} max={64} className="w-16 rounded-lg border-2 border-[#1d2733]/30 px-1.5 py-0.5" value={n}
                          aria-label={`Recipe ${i + 1} needs count of ${itemName(nid)}`}
                          onChange={(e) => {
                            const next = [...cfg.recipes];
                            next[i] = { ...r, needs: { ...r.needs, [nid]: Number(e.target.value) } };
                            setCfg({ recipes: next });
                          }} />
                        <button type="button" className="vc-btn vc-btn-white px-2 py-0.5 text-xs" aria-label={`Remove ${itemName(nid)} from recipe ${i + 1}`}
                          onClick={() => {
                            const next = [...cfg.recipes];
                            const needs = { ...r.needs };
                            delete needs[nid];
                            next[i] = { ...r, needs };
                            setCfg({ recipes: next });
                          }}>Remove</button>
                      </div>
                    ))}
                    {Object.keys(r.needs).length < 4 && (
                      <AddItemRow onAdd={(id) => {
                        if (r.needs[id]) return;
                        const next = [...cfg.recipes];
                        next[i] = { ...r, needs: { ...r.needs, [id]: 1 } };
                        setCfg({ recipes: next });
                      }} />
                    )}
                  </div>
                </div>
              ))}
              {cfg.recipes.length < 4 && (
                <button type="button" className="vc-btn vc-btn-white px-3 py-1.5 text-xs self-start" aria-label="Add a crafting recipe"
                  onClick={() => setCfg({ recipes: [...cfg.recipes, { out: ownIds[0] ?? "stick", outCount: 1, needs: { oak_planks: 2 } }] })}>
                  Add a recipe
                </button>
              )}
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Slider label="Gravity" value={cfg.gravity} min={0.3} max={1.8} step={0.05} format={(v) => `×${v.toFixed(2)}`} onChange={(v) => setCfg({ gravity: v })} />
            <Slider label="Run speed" value={cfg.speed} min={0.5} max={2} step={0.05} format={(v) => `×${v.toFixed(2)}`} onChange={(v) => setCfg({ speed: v })} />
            <Slider label="Jump height" value={cfg.jump} min={0.5} max={1.8} step={0.05} format={(v) => `×${v.toFixed(2)}`} onChange={(v) => setCfg({ jump: v })} />
            <Slider label="Bot speed" value={cfg.botSpeed} min={0.4} max={2} step={0.05} format={(v) => `×${v.toFixed(2)}`} onChange={(v) => setCfg({ botSpeed: v })} />
            <Slider label="Bot damage" value={cfg.botDamage} min={0.4} max={2.5} step={0.05} format={(v) => `×${v.toFixed(2)}`} onChange={(v) => setCfg({ botDamage: v })} />
          </div>

          <div className="mt-4">
            <SkyPicker value={cfg.skyColor} onChange={(v) => setCfg({ skyColor: v })} allowNone />
          </div>

          <div className="mt-4 rounded-lg border-2 border-dashed border-[#1d2733]/25 bg-white/50 p-3">
            <span className="font-display text-[13px]">Preview — what this mod does</span>
            <ul className="mt-1 grid gap-0.5 text-sm font-semibold text-[#33506b]">
              {modSummary(cfg).map((row) => <li key={row}>{row}</li>)}
              <li>Applies to: {cfg.appliesTo === "all" ? "all games" : cfg.appliesTo === "custom" ? "custom games only" : MODE_INFO[cfg.appliesTo].name}</li>
              <li>{draft.enabled ? "Enabled" : "Disabled"} · {draft.isPublic ? "Public — listed in Discover" : "Private — only in My Creations"}</li>
            </ul>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="vc-btn vc-btn-green px-6 py-2.5" disabled={saving || !draft.name.trim()}
              aria-label="Save this mod"
              onClick={() => onSave(draft)}>
              {saving ? "Saving…" : draft.id ? "Save changes" : "Save mod"}
            </button>
            <span className="self-center text-xs font-semibold text-[#4c6070]">Enabled mods switch on automatically when you start a game they apply to.</span>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- My Creations + Discover ----------
function CreationCard({ c, children }: { c: Creation; children: ReactNode }) {
  const isGame = c.kind === "game";
  const gameCfg = isGame ? parseGameConfig(c) : null;
  const modCfg = !isGame ? parseModConfig(c) : null;
  const summary = gameCfg ? gameSummary(gameCfg) : modSummary(modCfg!);
  const icon = gameCfg ? (gameCfg.palette[0] ?? "grass") : (modCfg!.blocks[0]?.id ?? modCfg!.items[0]?.id ?? "diamond");
  return (
    <div className="vc-panel flex flex-col p-4">
      <div className="flex items-start gap-3">
        <ItemIcon id={icon} size={46} />
        <div className="min-w-0">
          <h3 className="font-display text-base leading-tight">{c.name}</h3>
          <div className="font-display text-[11px] text-[#3e7d24]">
            {gameCfg ? `${MODE_INFO[gameCfg.template].name} game` : "Mod"} · {c.isPublic ? "Public" : "Private"}{!isGame ? (c.enabled ? " · On" : " · Off") : ""}
          </div>
        </div>
      </div>
      {c.description && <p className="mt-2 text-sm font-semibold text-[#4c6070]">{c.description}</p>}
      <ul className="mt-1 grid gap-0.5 text-xs font-semibold text-[#33506b]">
        {summary.slice(0, 3).map((row) => <li key={row}>{row}</li>)}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function MyCreations(p: {
  games: Creation[]; mods: Creation[]; loading: boolean;
  onPlayGame: (c: Creation) => void;
  onEditGame: (c: Creation) => void; onEditMod: (c: Creation) => void;
  editGameRef: typeof editGameBus; editModRef: typeof editModBus;
  onTogglePublic: (c: Creation) => void; onToggleEnabled: (c: Creation) => void;
  onDuplicate: (c: Creation) => void; onDelete: (id: number) => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  if (p.loading) return <p className="mt-4 text-sm font-bold text-white" style={{ textShadow: "1px 1px 0 rgba(29,39,51,0.6)" }}>Loading your creations…</p>;
  if (!p.games.length && !p.mods.length) {
    return (
      <div className="vc-panel mt-4 p-5 text-center">
        <p className="font-display text-lg">Nothing here yet</p>
        <p className="mt-1 text-sm font-semibold text-[#4c6070]">Use the AI Game Maker or AI Mod Maker tabs to create your first game or mod.</p>
      </div>
    );
  }
  const cardButtons = (c: Creation) => (
    <>
      {c.kind === "game" && (
        <button type="button" className="vc-btn vc-btn-green px-4 py-1.5 text-sm" aria-label={`Play ${c.name}`} onClick={() => p.onPlayGame(c)}>Play</button>
      )}
      {c.kind === "mod" && (
        <button type="button" className={`vc-btn px-3 py-1.5 text-sm ${c.enabled ? "vc-btn-sand" : "vc-btn-white"}`}
          aria-label={`${c.enabled ? "Disable" : "Enable"} mod ${c.name}`} aria-pressed={c.enabled}
          onClick={() => p.onToggleEnabled(c)}>{c.enabled ? "On" : "Off"}</button>
      )}
      <button type="button" className="vc-btn vc-btn-white px-3 py-1.5 text-sm" aria-label={`Edit ${c.name}`}
        onClick={() => {
          if (c.kind === "game") { p.editGameRef.current = c; p.editGameRef.nonce++; p.onEditGame(c); }
          else { p.editModRef.current = c; p.editModRef.nonce++; p.onEditMod(c); }
        }}>Edit</button>
      <button type="button" className="vc-btn vc-btn-white px-3 py-1.5 text-sm" aria-label={`Duplicate ${c.name}`} onClick={() => p.onDuplicate(c)}>Duplicate</button>
      <button type="button" className="vc-btn vc-btn-white px-3 py-1.5 text-sm" aria-label={`Make ${c.name} ${c.isPublic ? "private" : "public"}`} aria-pressed={c.isPublic}
        onClick={() => p.onTogglePublic(c)}>{c.isPublic ? "Public" : "Private"}</button>
      <button type="button" className="vc-btn vc-btn-red px-3 py-1.5 text-sm"
        aria-label={confirmDelete === c.id ? `Confirm delete ${c.name}` : `Delete ${c.name}`}
        onClick={() => { if (confirmDelete === c.id) { p.onDelete(c.id); setConfirmDelete(null); } else setConfirmDelete(c.id); }}>
        {confirmDelete === c.id ? "Sure?" : "Delete"}
      </button>
    </>
  );
  return (
    <div className="mt-4 grid gap-4">
      {p.games.length > 0 && (
        <section>
          <h2 className="font-display text-xl text-white" style={{ textShadow: "2px 2px 0 rgba(29,39,51,0.6)" }}>My games</h2>
          <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {p.games.map((c) => <CreationCard key={c.id} c={c}>{cardButtons(c)}</CreationCard>)}
          </div>
        </section>
      )}
      {p.mods.length > 0 && (
        <section>
          <h2 className="font-display text-xl text-white" style={{ textShadow: "2px 2px 0 rgba(29,39,51,0.6)" }}>My mods</h2>
          <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {p.mods.map((c) => <CreationCard key={c.id} c={c}>{cardButtons(c)}</CreationCard>)}
          </div>
        </section>
      )}
    </div>
  );
}

function Discover(p: {
  creations: Creation[]; loading: boolean;
  onPlayGame: (c: Creation) => void;
  onToggleEnabled: (c: Creation) => void;
}) {
  if (p.loading) return <p className="mt-4 text-sm font-bold text-white" style={{ textShadow: "1px 1px 0 rgba(29,39,51,0.6)" }}>Loading Discover…</p>;
  if (!p.creations.length) {
    return (
      <div className="vc-panel mt-4 p-5 text-center">
        <p className="font-display text-lg">Discover is empty</p>
        <p className="mt-1 text-sm font-semibold text-[#4c6070]">Creations set to Public show up here. Make a game or mod and flip it to Public to see it listed.</p>
      </div>
    );
  }
  return (
    <div className="mt-4">
      <p className="text-sm font-bold text-white" style={{ textShadow: "1px 1px 0 rgba(29,39,51,0.6)" }}>
        Every Public creation, ready to play or switch on. Private creations never appear here.
      </p>
      <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {p.creations.map((c) => (
          <CreationCard key={c.id} c={c}>
            {c.kind === "game" ? (
              <button type="button" className="vc-btn vc-btn-green px-4 py-1.5 text-sm" aria-label={`Play ${c.name}`} onClick={() => p.onPlayGame(c)}>Play</button>
            ) : (
              <button type="button" className={`vc-btn px-3 py-1.5 text-sm ${c.enabled ? "vc-btn-sand" : "vc-btn-white"}`}
                aria-label={`${c.enabled ? "Disable" : "Use"} mod ${c.name}`} aria-pressed={c.enabled}
                onClick={() => p.onToggleEnabled(c)}>{c.enabled ? "Mod on" : "Use this mod"}</button>
            )}
          </CreationCard>
        ))}
      </div>
    </div>
  );
}
