import { useEffect, useMemo, useRef, useState } from "react";
import { Engine, BEDWARS_SHOP, type ArmorSlot, type CustomSpec, type HudState, type PlayerSaveState, type RecordKey, type Settings } from "./engine";
import { MODE_INFO, type ModeId } from "./worldgen";
import { BLOCKS, ITEMS, RECIPES, SMELT_IDS, itemName, BLOCK_MAP, ITEM_MAP } from "./blocks";
import { ItemIcon, InventoryIcon, Hearts, HungerBar } from "./ui";
import type { ModEffects } from "./creator";
import { EMOTES } from "./cosmetics";
import { SURVIVAL_STEPS, currentStepIndex } from "./guide";

export type KitId = "knight" | "archer" | "builder";

interface Props {
  mode: ModeId;
  seed: number;
  edits: Record<string, string>;
  settings: Settings;
  kit: KitId;
  onEdit: (key: string, id: string) => void;
  onRecord: (key: RecordKey, value: number) => void;
  onSettingsChange: (s: Settings) => void;
  onExit: () => void;
  onRestart: () => void;
  /** Creator Studio custom game (mode is then the game's template). */
  custom?: CustomSpec | null;
  customDesc?: string;
  /** Resolved effects of enabled mods for built-in modes. */
  modEffects?: ModEffects;
  /** Saved chest contents for this world, keyed by chest position. */
  chests?: Record<string, Record<string, number>>;
  onChestChange: (key: string, contents: Record<string, number>) => void;
  /** Gameplay activity for quests/achievements. */
  onActivity: (kind: string, id: string, n: number) => void;
  /** Quest/shop rewards to deliver into this game on start. */
  pendingRewards?: { items: Record<string, number>; xp: number } | null;
  /** Saved Survival / Creative player checkpoint. */
  playerSave?: PlayerSaveState;
  onPlayerSave?: (state: PlayerSaveState) => void;
}

const INV_TABS = ["All", "Blocks", "Nature", "Building", "Tools", "Gear", "Food", "Misc"] as const;

export function GameScreen(p: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const [hud, setHud] = useState<HudState | null>(null);
  const [invOpen, setInvOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [chestKey, setChestKey] = useState<string | null>(null);
  const [furnaceKey, setFurnaceKey] = useState<string | null>(null);
  const [enchantOpen, setEnchantOpen] = useState(false);
  const [station, setStation] = useState<{ kind: "craft" | "cutter" | "anvil" | "grindstone"; key: string } | null>(null);
  const [tradeUid, setTradeUid] = useState<number | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [nameUid, setNameUid] = useState<number | null>(null);
  const [nameText, setNameText] = useState("");
  const [minimapTick, setMinimapTick] = useState(0);
  const [emoteOpen, setEmoteOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [panelTick, setPanelTick] = useState(0);
  const [invTab, setInvTab] = useState<string>("All");
  const [paused, setPaused] = useState(false);
  const [isTouch] = useState(() => window.matchMedia("(pointer: coarse)").matches || "ontouchstart" in window);
  const [smallScreen] = useState(() => window.innerWidth < 560);
  const slotSize = smallScreen ? 40 : 52;
  const cbRef = useRef(p);
  cbRef.current = p;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new Engine(canvas, p.mode, p.seed, p.edits, p.settings, {
      onHud: (h) => setHud(h),
      onEdit: (k, id) => cbRef.current.onEdit(k, id),
      onRecord: (k, v) => cbRef.current.onRecord(k, v),
      onPauseChange: (pausedNow) => { if (pausedNow) setPaused(true); else setPaused(false); },
      onInventoryRequest: () => {
        engine.setUiOpen(true);
        setInvOpen(true);
        if (document.pointerLockElement) document.exitPointerLock();
      },
      onChestRequest: (key) => {
        engine.setUiOpen(true);
        setChestKey(key);
        if (document.pointerLockElement) document.exitPointerLock();
      },
      onChestChange: (key, contents) => cbRef.current.onChestChange(key, contents),
      onFurnaceRequest: (key) => {
        engine.setUiOpen(true);
        setFurnaceKey(key);
        if (document.pointerLockElement) document.exitPointerLock();
      },
      onEnchantRequest: () => {
        engine.setUiOpen(true);
        setEnchantOpen(true);
        if (document.pointerLockElement) document.exitPointerLock();
      },
      onStationRequest: (kind, key) => {
        engine.setUiOpen(true);
        setStation({ kind, key });
        if (document.pointerLockElement) document.exitPointerLock();
      },
      onTradeRequest: (uid) => {
        engine.setUiOpen(true);
        setTradeUid(uid);
        if (document.pointerLockElement) document.exitPointerLock();
      },
      onMapRequest: () => {
        engine.setUiOpen(true);
        setMapOpen(true);
        if (document.pointerLockElement) document.exitPointerLock();
      },
      onNameRequest: (uid) => {
        engine.setUiOpen(true);
        setNameText("");
        setNameUid(uid);
        if (document.pointerLockElement) document.exitPointerLock();
      },
      onActivity: (kind, id, n) => cbRef.current.onActivity(kind, id, n),
    }, false, p.custom ?? null, p.modEffects, p.chests ?? {}, p.playerSave);
    engineRef.current = engine;
    if (p.pendingRewards && (Object.keys(p.pendingRewards.items).length > 0 || p.pendingRewards.xp > 0)) {
      engine.grantBonus(p.pendingRewards.items, p.pendingRewards.xp);
    }
    if (p.mode === "arena") engine.setKit(p.custom?.config.kit && p.custom.config.kit !== "none" ? p.custom.config.kit : p.kit);
    if (engine.isTouch()) engine.startTouch();
    return () => {
      const state = engine.getPlayerSaveState();
      if (state) cbRef.current.onPlayerSave?.(state);
      engine.dispose();
      engineRef.current = null;
    };
    // Engine is created once per mount; the parent remounts for a new session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!p.onPlayerSave || (p.mode !== "survival" && p.mode !== "creative")) return;
    const save = () => {
      const state = engineRef.current?.getPlayerSaveState();
      if (state) cbRef.current.onPlayerSave?.(state);
    };
    const timer = window.setInterval(save, 2000);
    window.addEventListener("pagehide", save);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("pagehide", save);
    };
  }, [p.mode]);

  useEffect(() => { engineRef.current?.setSettings(p.settings); }, [p.settings]);

  useEffect(() => {
    const openTeamShop = () => {
      if (p.mode !== "bedwars" && p.mode !== "eggwars") return;
      eng()?.setUiOpen(true);
      setShopOpen(true);
      if (document.pointerLockElement) document.exitPointerLock();
    };
    window.addEventListener("voxelcraft-open-shop", openTeamShop);
    return () => window.removeEventListener("voxelcraft-open-shop", openTeamShop);
  }, [p.mode]);

  // While the furnace panel is open, re-render a few times a second so
  // the smelting progress and fuel burn-down visibly advance.
  useEffect(() => {
    if (!furnaceKey) return;
    const t = setInterval(() => setPanelTick((v) => v + 1), 300);
    return () => clearInterval(t);
  }, [furnaceKey]);

  const effects = p.custom?.effects ?? p.modEffects;
  // Minimap (mod): refresh the little map a few times a second.
  useEffect(() => {
    if (!effects?.minimap) return;
    const t = setInterval(() => setMinimapTick((v) => v + 1), 600);
    return () => clearInterval(t);
  }, [effects?.minimap]);

  const eng = () => engineRef.current;
  const closeInventory = () => { setInvOpen(false); eng()?.resume(); };
  const openPause = () => { eng()?.setUiOpen(true); setPaused(true); if (document.pointerLockElement) document.exitPointerLock(); };
  const resumeGame = () => { setPaused(false); eng()?.resume(); };
  const canCraft = p.mode === "survival" || p.mode === "sky" || p.mode === "oneblock";

  const catalogue = useMemo(() => {
    const rows: { id: string; cat: string }[] = [
      ...BLOCKS.map((b) => ({ id: b.id, cat: b.category })),
      ...ITEMS.map((i) => ({ id: i.id, cat: i.category })),
    ];
    return rows;
  }, []);

  const visibleItems = useMemo(() => {
    if (!hud) return [];
    return catalogue.filter((r) => {
      if (invTab !== "All" && r.cat !== invTab) return false;
      if (hud.creative) return true;
      return (hud.counts[r.id] ?? 0) > 0;
    });
  }, [catalogue, invTab, hud]);

  const heldId = hud?.hotbar[hud.selected] ?? "";
  const heldDef = heldId ? ITEM_MAP.get(heldId) : undefined;

  return (
    <div className={`fixed inset-0 overflow-hidden bg-[#87c5eb] select-none${p.settings.chromeShine !== false ? " vc-chrome" : ""}`} style={effects?.uiHue ? { filter: `hue-rotate(${effects.uiHue}deg)` } : undefined}>
      <canvas ref={canvasRef} className="vc-canvas" aria-label={`${p.custom?.name ?? MODE_INFO[p.mode].name} game view`} />

      {/* Objective plate */}
      {hud && !invOpen && (
        <div className="absolute left-2 top-2 max-w-[46vw] sm:max-w-xs pointer-events-none">
          <div className="vc-panel-dark px-3 py-2">
            <div className="font-display text-[11px] tracking-wide text-[#f2c14e]">{p.custom?.name ?? MODE_INFO[p.mode].name} · {hud.timeLabel}</div>
            <div className="text-[12px] leading-snug font-semibold">{hud.objective}</div>
            {hud.stat && <div className="text-[12px] font-bold text-[#9fd67a] mt-0.5">{hud.stat}</div>}
            {hud.compass && <div className="font-display text-[11px] text-[#9fd4f2] mt-0.5">🧭 {hud.compass}</div>}
          </div>
        </div>
      )}

      {/* Survival guide: current step banner (Survival only) */}
      {p.mode === "survival" && hud && !invOpen && (() => {
        const ever = new Set(hud.everHad);
        const idx = currentStepIndex(ever);
        const step = SURVIVAL_STEPS[idx];
        return (
          <div className="absolute left-2 top-[118px] max-w-[46vw] sm:max-w-xs">
            <button type="button" className="vc-panel px-3 py-2 text-left" style={{ background: "#fdf6dd" }}
              aria-label={step ? `Survival guide, step ${idx + 1} of ${SURVIVAL_STEPS.length}: ${step.title}. Open the full guide` : "Survival guide complete. Open the full guide"}
              onClick={() => { eng()?.setUiOpen(true); setGuideOpen(true); if (document.pointerLockElement) document.exitPointerLock(); }}>
              <span className="font-display block text-[11px] tracking-wide text-[#b8860b]">📖 Survival guide · {step ? `Step ${idx + 1}/${SURVIVAL_STEPS.length}` : "Complete!"}</span>
              {step ? (
                <>
                  <span className="block text-[12px] font-bold leading-snug">{step.title}</span>
                  <span className="block text-[11px] font-semibold leading-snug text-[#4c6070]">{step.short}</span>
                </>
              ) : (
                <span className="block text-[12px] font-bold leading-snug">You finished the survival path — nice work! Tap to review it.</span>
              )}
            </button>
          </div>
        );
      })()}

      {/* Pickaxe warning: aiming at a block the held pickaxe can't harvest */}
      {hud?.mineHint && !invOpen && !paused && (
        <div className="pointer-events-none absolute left-1/2 top-[58%] w-[min(92vw,520px)] -translate-x-1/2" role="alert">
          <div className="vc-panel px-4 py-2 text-center" style={{ background: "#fde8e8", borderColor: "#c02727" }}>
            <span className="text-[13px] font-bold leading-snug text-[#8f1d1d]">{hud.mineHint}</span>
          </div>
        </div>
      )}

      {/* Minimap (mod) */}
      {effects?.minimap && hud && !invOpen && (
        <div className="absolute right-2 top-[64px] pointer-events-none" aria-hidden>
          <div className="vc-panel-dark p-1.5">
            <div style={{ display: "grid", gridTemplateColumns: "repeat(15, 7px)", gap: 0 }}>
              {(eng()?.mapGrid(15) ?? []).flatMap((row, ri) => row.map((cell, ci) => (
                <div key={`${minimapTick}-${ri}-${ci}`} style={{ width: 7, height: 7, background: ri === 7 && ci === 7 ? "#ffffff" : cell.water ? "#3d8fe8" : cell.color, outline: ri === 7 && ci === 7 ? "1px solid #1d2733" : undefined }} />
              )))}
            </div>
            <div className="font-display text-center text-[9px] mt-0.5">MINIMAP</div>
          </div>
        </div>
      )}

      {/* Top-right buttons (touch + mouse) */}
      <div className="absolute right-2 top-2 z-30 flex gap-2">
        {(p.mode === "bedwars" || p.mode === "eggwars") && hud?.bedwars?.phase === "playing" && (
          <button type="button" aria-label={`Open the ${p.mode === "eggwars" ? "Egg Wars" : "Bed Wars"} shop`} className="vc-touchbtn" style={{ width: 46, height: 46, background: "rgba(88,176,44,0.75)" }}
            onClick={() => { eng()?.setUiOpen(true); setShopOpen(true); if (document.pointerLockElement) document.exitPointerLock(); }}>
            Shop
          </button>
        )}
        {p.mode === "survival" && (
          <button type="button" aria-label="Open the step-by-step survival guide" className="vc-touchbtn" style={{ width: 46, height: 46, background: "rgba(242,193,78,0.8)", color: "#1d2733" }}
            onClick={() => { eng()?.setUiOpen(true); setGuideOpen(true); if (document.pointerLockElement) document.exitPointerLock(); }}>
            Guide
          </button>
        )}
        <button type="button" aria-label="Open inventory" className="vc-touchbtn" style={{ width: 46, height: 46 }}
          onClick={() => { if (hud?.crouching) return; eng()?.setUiOpen(true); setInvOpen(true); if (document.pointerLockElement) document.exitPointerLock(); }}>
          Bag
        </button>
        <button type="button" aria-label="Pause game" className="vc-touchbtn" style={{ width: 46, height: 46 }} onClick={openPause}>
          ❚❚
        </button>
      </div>

      {/* Toast message */}
      {hud?.message && (
        <div className="absolute left-1/2 top-[16%] -translate-x-1/2 pointer-events-none">
          <div className="vc-panel-dark px-4 py-1.5 font-display text-sm text-[#f2c14e] whitespace-nowrap">{hud.message}</div>
        </div>
      )}

      {/* Bed Wars public queue: fills to 16 players, then the match drops */}
      {p.mode === "bedwars" && hud?.bedwars && hud.bedwars.phase !== "playing" && !hud.finished && (
        <div className="absolute left-1/2 top-[24%] -translate-x-1/2 w-[min(92vw,430px)] pointer-events-none">
          <div className="vc-panel p-4 text-center">
            <div className="font-display text-lg">Bed Wars — Public Match</div>
            <div className="font-display mt-1 text-3xl" style={{ color: "#3e7d24" }}>
              {hud.bedwars.phase === "countdown" ? `Starting in ${hud.bedwars.countdown}…` : `${hud.bedwars.joined} / ${hud.bedwars.needed} players`}
            </div>
            <p className="mt-1 text-sm font-semibold text-[#4c6070]">
              4 teams of 4. When the lobby reaches 16 players, everyone drops into the Bed Wars arena.
            </p>
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              {hud.bedwars.names.map((n, i) => (
                <span key={`${n}-${i}`} className="rounded-md border-2 border-[#1d2733]/20 bg-white/70 px-2 py-0.5 text-xs font-bold">
                  <span style={{ color: ["#d84a4a", "#3d8fe8", "#37b95f", "#b8860b"][[0, 0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3, 1, 2, 3][i] ?? 0] }}>●</span> {n}
                </span>
              ))}
              {Array.from({ length: hud.bedwars.needed - hud.bedwars.joined }, (_, i) => (
                <span key={`wait-${i}`} className="rounded-md border-2 border-dashed border-[#1d2733]/15 px-2 py-0.5 text-xs font-bold text-[#4c6070]/60">waiting…</span>
              ))}
            </div>
            <p className="mt-3 text-xs font-bold text-[#4c6070]">You are on the Red team. No chat, no friends — just the game.</p>
          </div>
        </div>
      )}

      {/* Bed Wars in-match team plate + respawn banner */}
      {hud?.bedwars?.phase === "playing" && !hud.finished && (
        <div className="absolute left-2 top-[104px] pointer-events-none hidden sm:block">
          <div className="vc-panel-dark px-3 py-2">
            {hud.bedwars.teams.map((t) => (
              <div key={t.name} className="flex items-center gap-2 text-[12px] font-bold leading-5">
                <span style={{ color: t.color }}>●</span>
                <span>{t.name}{t.you ? " (you)" : ""}</span>
                <span className="text-white/75">{t.eliminated ? "Eliminated" : t.bedAlive ? `${p.mode === "eggwars" ? "Egg" : "Bed"} safe · ${t.standing} standing` : `${p.mode === "eggwars" ? "Egg" : "Bed"} gone · ${t.standing} standing`}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      {hud?.bedwars && hud.bedwars.respawnIn > 0 && !hud.finished && (
        <div className="absolute left-1/2 top-[30%] -translate-x-1/2 pointer-events-none">
          <div className="vc-panel px-5 py-3 text-center">
            <div className="font-display text-xl text-[#c02727]">Knocked out!</div>
            <div className="text-sm font-bold text-[#4c6070]">Your {p.mode === "eggwars" ? "egg" : "bed"} is safe — respawning in {hud.bedwars.respawnIn}…</div>
          </div>
        </div>
      )}

      {/* Crosshair + mine progress */}
      {!invOpen && !paused && !hud?.finished && !hud?.dead && (
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
          <svg width="26" height="26" viewBox="0 0 26 26">
            <path d="M13 3 V10 M13 16 V23 M3 13 H10 M16 13 H23" stroke="#fff" strokeWidth="2.6" style={{ filter: "drop-shadow(1px 1px 0 rgba(0,0,0,0.7))" }} />
          </svg>
          {hud && hud.mineProgress > 0 && (
            <div className="mt-1 h-2 w-16 rounded bg-black/50 overflow-hidden">
              <div className="h-full bg-[#f2c14e]" style={{ width: `${Math.round(hud.mineProgress * 100)}%` }} />
            </div>
          )}
        </div>
      )}

      {/* Click to play (desktop) — a real button: one click always starts the
          game, even where pointer lock is refused (drag to look instead). */}
      {!isTouch && hud && !hud.locked && !hud.dragLook && !invOpen && !paused && !hud.finished && !hud.dead && (
        <button
          type="button"
          aria-label="Click to play"
          className="absolute inset-0 flex items-center justify-center"
          onClick={() => eng()?.beginPlay()}
        >
          <span className="vc-panel px-6 py-4 text-center">
            <span className="font-display block text-2xl">Click to play</span>
            <span className="mt-1 block text-sm font-semibold text-[#4c6070]">WASD move · Double-tap W sprint · Hold Shift to sneak (you stop at edges) · Mouse look · Left-click mine · Right-click place/use · E inventory · M map</span>
          </span>
        </button>
      )}

      {/* Mouse-lock retry chip: shown while the drag-look fallback is active
          on desktop, so there is always a visible way to grab a real lock. */}
      {!isTouch && hud?.dragLook && !hud.locked && !invOpen && !paused && !hud.finished && !hud.dead && (
        <div className="absolute left-1/2 top-14 -translate-x-1/2">
          <button type="button" aria-label="Lock the mouse" className="vc-btn vc-btn-blue px-3 py-1.5 text-xs whitespace-nowrap"
            onClick={() => eng()?.beginPlay()}>
            Mouse not locked — click to lock it, or drag to look
          </button>
        </div>
      )}

      {/* Bottom HUD: hearts/hunger + hotbar */}
      {hud && (
        <div className="absolute inset-x-0 bottom-0 pb-safe">
          <div className="flex flex-col items-center gap-1 px-2 pb-2">
            {!hud.creative && (
              <div className="flex w-full max-w-[520px] items-end justify-between px-1">
                <Hearts health={hud.health} />
                {(p.mode === "survival" || p.mode === "sky") && <HungerBar hunger={hud.hunger} />}
              </div>
            )}
            {hud.crouching && (
              <div className="font-display rounded-md bg-black/45 px-2 py-0.5 text-[11px] text-white" aria-live="polite">▼ Sneaking — edge-stop ON</div>
            )}
            {/* View + emote actions */}
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5">
              <button type="button" className="vc-btn vc-btn-white px-2.5 py-0.5 text-[11px]" aria-label="Toggle third-person view"
                onClick={() => eng()?.toggleThirdPerson()}>👀 View (T)</button>
              <button type="button" className="vc-btn vc-btn-white px-2.5 py-0.5 text-[11px]" aria-label="Toggle player actions menu"
                aria-expanded={emoteOpen} onClick={() => setEmoteOpen((v) => !v)}>😀 Actions</button>
              {emoteOpen && EMOTES.map((em) => (
                <button key={em.id} type="button" className="vc-btn vc-btn-sand px-2.5 py-0.5 text-[11px]"
                  aria-label={`${em.name} emote`} title={em.hint}
                  onClick={() => { eng()?.playEmote(em.id); setEmoteOpen(false); }}>
                  {em.name} ({em.key})
                </button>
              ))}
            </div>
            {hud.riding && (
              <div className="flex items-center gap-2">
                <div className="font-display rounded-md bg-black/45 px-2 py-0.5 text-[11px] text-white">Riding: {hud.riding}</div>
                <button type="button" className="vc-btn vc-btn-white px-2 py-0.5 text-[11px]" aria-label="Get off"
                  onClick={() => eng()?.dismount()}>Get off</button>
              </div>
            )}
            {hud.gun && (
              <div className="flex items-center gap-2 rounded-md bg-black/45 px-2.5 py-1" aria-label={`${hud.gun.name} ammo`}>
                <span className="font-display text-[12px] text-white">{hud.gun.name}</span>
                <span className="font-display text-[14px]" style={{ color: hud.gun.mag === 0 ? "#ff8080" : "#f2c14e" }}>
                  {hud.gun.reloading ? "RELOADING…" : `${hud.gun.mag} / ${hud.gun.magSize}`}
                </span>
                <span className="text-[11px] font-bold text-white/80">reserve {hud.gun.reserve}</span>
                <button type="button" className="vc-btn vc-btn-sand px-2 py-0.5 text-[11px]" aria-label="Reload gun"
                  onClick={() => eng()?.reloadGun()}>Reload (R)</button>
              </div>
            )}
            <div className="flex gap-1" role="toolbar" aria-label="Hotbar">
              {hud.hotbar.map((id, i) => (
                <button
                  key={i}
                  type="button"
                  className="vc-slot"
                  style={{ width: slotSize, height: slotSize }}
                  data-selected={hud.selected === i}
                  aria-label={`Hotbar slot ${i + 1}${id ? `: ${itemName(id)}` : ": empty"}`}
                  onClick={() => eng()?.select(i)}
                >
                  <span className="vc-num">{i + 1}</span>
                  {id && <InventoryIcon id={id} size={32} />}
                  {id && !hud.creative && (hud.counts[id] ?? 0) > 0 && <span className="vc-count">{hud.counts[id]}</span>}
                  {id && hud.creative && <span className="vc-count">∞</span>}
                </button>
              ))}
            </div>
            {heldDef && (
              <div className="rounded-sm bg-black/55 px-2 py-0.5 text-center text-[12px] font-bold text-white" style={{ textShadow: "1px 1px 0 #000", minWidth: 80 }}>
                {heldDef.name}
              </div>
            )}
            {/* Air bubbles while holding your breath underwater */}
            {!hud.creative && hud.air < 10 && (
              <div className="flex gap-[3px]" aria-label={`Air: ${hud.air} of 10`}>
                {Array.from({ length: 10 }, (_, i) => (
                  <span key={i} className="inline-block h-[9px] w-[9px] rounded-full border border-white/80"
                    style={{ background: i < hud.air ? "#7ec8f7" : "rgba(20,40,60,0.5)" }} />
                ))}
              </div>
            )}
            {/* XP bar + level */}
            {!hud.creative && (
              <div className="flex w-full max-w-[520px] items-center gap-2 px-1">
                <div className="h-[7px] flex-1 overflow-hidden rounded bg-black/50">
                  <div className="h-full bg-[#7ee83c]" style={{ width: `${Math.round(hud.xpProgress * 100)}%` }} />
                </div>
                <span className="font-display text-[12px] text-[#aef28a]" style={{ textShadow: "1px 1px 0 #000" }}>Lv {hud.xpLevel}</span>
              </div>
            )}
            {/* Held tool durability */}
            {hud.tool && (
              <div className="flex items-center gap-2" aria-label={`${hud.tool.name} durability ${hud.tool.left} of ${hud.tool.max}`}>
                <span className="text-[11px] font-bold text-white" style={{ textShadow: "1px 1px 0 #000" }}>{hud.tool.name}</span>
                <div className="h-[6px] w-28 overflow-hidden rounded bg-black/50">
                  <div className="h-full" style={{ width: `${Math.round((hud.tool.left / hud.tool.max) * 100)}%`, background: hud.tool.left / hud.tool.max > 0.25 ? "#58b02c" : "#d84a4a" }} />
                </div>
                <span className="font-display text-[11px] text-white" style={{ textShadow: "1px 1px 0 #000" }}>{hud.tool.left}/{hud.tool.max}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Touch controls */}
      {isTouch && !invOpen && !paused && !hud?.finished && !hud?.dead && (
        <>
          <Joystick onMove={(x, z) => eng()?.setTouchMove(x, z)} />
          <div className="absolute bottom-24 right-3 flex flex-col items-end gap-2">
            {hud?.creative && (
              <div className="flex gap-2">
                <button type="button" aria-label="Fly up" className="vc-touchbtn"
                  onPointerDown={() => eng()?.setTouchButton("flyUp", true)}
                  onPointerUp={() => eng()?.setTouchButton("flyUp", false)}
                  onPointerLeave={() => eng()?.setTouchButton("flyUp", false)}>Up</button>
                <button type="button" aria-label="Fly down" className="vc-touchbtn"
                  onPointerDown={() => eng()?.setTouchButton("flyDown", true)}
                  onPointerUp={() => eng()?.setTouchButton("flyDown", false)}
                  onPointerLeave={() => eng()?.setTouchButton("flyDown", false)}>Down</button>
                <button type="button" aria-label="Toggle flight" className="vc-touchbtn"
                  onClick={() => { const e = eng(); if (e) { e.flying = !e.flying; } }}>Fly</button>
              </div>
            )}
            <div className="flex items-end gap-2">
              <button type="button" aria-label="Crouch" aria-pressed={!!hud?.crouching} className="vc-touchbtn"
                style={hud?.crouching ? { background: "rgba(88,176,44,0.8)" } : undefined}
                onClick={() => eng()?.setTouchCrouch(!hud?.crouching)}>Crouch</button>
              <button type="button" aria-label="Mine or attack (hold)" className="vc-touchbtn" style={{ width: 68, height: 68 }}
                onPointerDown={() => eng()?.setTouchButton("mine", true)}
                onPointerUp={() => eng()?.setTouchButton("mine", false)}
                onPointerLeave={() => eng()?.setTouchButton("mine", false)}
                onPointerCancel={() => eng()?.setTouchButton("mine", false)}>Mine</button>
              <button type="button" aria-label="Place block or use item" className="vc-touchbtn" style={{ width: 68, height: 68 }}
                onClick={() => eng()?.pressPlace()}>Use</button>
              <button type="button" aria-label="Jump" className="vc-touchbtn" style={{ width: 76, height: 76 }}
                onPointerDown={() => eng()?.setTouchButton("jump", true)}
                onPointerUp={() => eng()?.setTouchButton("jump", false)}
                onPointerLeave={() => eng()?.setTouchButton("jump", false)}
                onPointerCancel={() => eng()?.setTouchButton("jump", false)}>Jump</button>
            </div>
          </div>
        </>
      )}

      {/* Desktop controls hint */}
      {!isTouch && (
        <div className="absolute bottom-2 left-2 hidden lg:block text-[11px] font-bold text-white/85 pointer-events-none" style={{ textShadow: "1px 1px 0 rgba(0,0,0,0.6)" }}>
          {hud?.dragLook
            ? "WASD move · Double-tap W sprint · Shift sneak (stops at edges) · Drag mouse to look · Hold left-click to mine · Right-click place/use · 1–9 hotbar · E bag · M map"
            : "WASD move · Double-tap W sprint · Shift sneak (stops at edges) · Space jump · 1–9 hotbar · E bag · M map · R reload · F fly (Creative) · C fly down · Esc pause"}
        </div>
      )}

      {/* Survival guide overlay: every step, current one highlighted */}
      {guideOpen && hud && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/45 p-3" role="dialog" aria-label="Survival guide">
          <div className="vc-panel w-full max-w-lg max-h-full overflow-auto p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl">📖 Survival Guide</h2>
              <button type="button" className="vc-btn vc-btn-red px-3 py-1 text-sm" aria-label="Close survival guide"
                onClick={() => { setGuideOpen(false); eng()?.resume(); }}>Close</button>
            </div>
            {(() => {
              const ever = new Set(hud.everHad);
              const idx = currentStepIndex(ever);
              return (
                <>
                  <p className="mt-1 text-sm font-semibold text-[#4c6070]">
                    Your step-by-step path from first tree to iron gear. Steps tick off by themselves as you do them — you are on step {Math.min(idx + 1, SURVIVAL_STEPS.length)} of {SURVIVAL_STEPS.length}. Reopen this guide any time with the Guide button.
                  </p>
                  <div className="mt-1 h-[8px] overflow-hidden rounded bg-black/15" role="progressbar" aria-valuenow={Math.round((idx / SURVIVAL_STEPS.length) * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Survival guide progress">
                    <div className="h-full bg-[#58b02c]" style={{ width: `${(idx / SURVIVAL_STEPS.length) * 100}%` }} />
                  </div>
                  <div className="mt-3 grid gap-2">
                    {SURVIVAL_STEPS.map((s, i) => {
                      const done = s.doneIds.some((id) => ever.has(id));
                      const current = i === idx;
                      return (
                        <div key={s.id} className="rounded-lg border-2 px-3 py-2"
                          style={{ borderColor: current ? "#f2c14e" : done ? "#58b02c" : "rgba(29,39,51,0.15)", background: current ? "#fdf6dd" : done ? "#eaf7e0" : "rgba(255,255,255,0.6)" }}
                          aria-current={current ? "step" : undefined}>
                          <div className="flex items-center gap-2">
                            <span className="font-display text-sm" aria-hidden>{done ? "✅" : current ? "👉" : `${i + 1}.`}</span>
                            <span className="flex-1 text-sm font-bold">{s.title}</span>
                            <span className="font-display text-[11px] text-[#4c6070]">{done ? "Done" : current ? "You are here" : `Step ${i + 1}`}</span>
                          </div>
                          {current ? (
                            <ol className="mt-1.5 grid list-decimal gap-0.5 pl-5 text-[13px] font-semibold text-[#4c6070]">
                              {s.how.map((line, li) => <li key={li}>{line}</li>)}
                            </ol>
                          ) : (
                            <p className="mt-0.5 text-[12px] font-semibold text-[#4c6070]">{s.short}</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  {idx >= SURVIVAL_STEPS.length && (
                    <p className="mt-3 text-sm font-bold text-[#3e7d24]">🎉 Guide complete! Next adventures: enchant at an enchanting table, trade with the village, and explore deep caves for diamonds and emeralds.</p>
                  )}
                  <div className="mt-3 rounded-lg border-2 border-[#1d2733]/15 bg-white/60 px-3 py-2">
                    <div className="font-display text-xs">⛏ Pickaxe rules — the right pickaxe or NO drop</div>
                    <ul className="mt-1 grid gap-0.5 text-[12px] font-semibold text-[#4c6070]">
                      <li>Stone, cobblestone &amp; coal → <b>Wooden Pickaxe</b> or better</li>
                      <li>Iron, copper &amp; lapis → <b>Stone Pickaxe</b> or better</li>
                      <li>Gold, diamond, redstone &amp; emerald → <b>Iron Pickaxe</b> or better</li>
                      <li>Obsidian → <b>Diamond Pickaxe</b> only</li>
                      <li>Wrong or no pickaxe: mining is very slow and the block drops nothing.</li>
                    </ul>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* Bed Wars shop overlay */}
      {shopOpen && hud && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/45 p-3" role="dialog" aria-label={p.mode === "eggwars" ? "Egg Wars shop" : "Bed Wars shop"}>
          <div className="vc-panel w-full max-w-lg max-h-full overflow-auto p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl">{p.mode === "eggwars" ? "Egg Wars Shop" : "Bed Wars Shop"}</h2>
              <button type="button" className="vc-btn vc-btn-red px-3 py-1 text-sm" aria-label="Close shop"
                onClick={() => { setShopOpen(false); eng()?.resume(); }}>Close</button>
            </div>
            <p className="mt-1 text-sm font-semibold text-[#4c6070]">
              You have: {hud.counts["iron_ingot"] ?? 0} iron · {hud.counts["gold_ingot"] ?? 0} gold · {hud.counts["diamond"] ?? 0} diamond · {hud.counts["emerald"] ?? 0} emerald.
              Stand on the pads at your base to collect iron and gold; mid islands give diamonds and emeralds.
            </p>
            <div className="mt-3 grid gap-2">
              {BEDWARS_SHOP.map((s) => {
                const afford = (hud.counts[s.costId] ?? 0) >= s.cost;
                return (
                  <div key={s.id} className="flex items-center gap-3 rounded-lg border-2 border-[#1d2733]/15 bg-white/60 px-3 py-2">
                    <ItemIcon id={s.id === "bw_wool" ? "wool_red" : s.give} size={36} />
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-sm">{s.label}</div>
                      <div className="text-xs text-[#4c6070] font-semibold">Costs {s.cost} × {itemName(s.costId)} (you have {hud.counts[s.costId] ?? 0})</div>
                    </div>
                    <button type="button" className="vc-btn vc-btn-green px-3 py-1 text-xs" disabled={!afford}
                      style={!afford ? { opacity: 0.45, boxShadow: "none" } : undefined}
                      aria-label={`Buy ${s.label} for ${s.cost} ${itemName(s.costId)}`}
                      onClick={() => eng()?.buyBedwarsItem(s.id)}>Buy</button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Chest storage overlay */}
      {chestKey && hud && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/45 p-3" role="dialog" aria-label="Chest">
          <div className="vc-panel w-full max-w-lg max-h-full overflow-auto p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl">{chestKey === "linked" ? "Linked Chest" : chestKey === "ender" ? "Ender Chest" : chestKey === "backpack" ? "Backpack" : chestKey === "backpack-big" ? "Big Backpack" : ({ hopper: "Hopper", dispenser: "Dispenser", dropper: "Dropper", barrel: "Barrel" } as Record<string, string>)[eng()?.blockIdAt(chestKey) ?? ""] ?? "Chest"}</h2>
              <div className="flex gap-2">
                {effects?.sorter && (
                  <button type="button" className="vc-btn vc-btn-blue px-3 py-1 text-sm" aria-label="Sort the contents"
                    onClick={() => { eng()?.sortChest(chestKey); setPanelTick((t) => t + 1); }}>Sort</button>
                )}
                <button type="button" className="vc-btn vc-btn-red px-3 py-1 text-sm" aria-label="Close chest"
                  onClick={() => { setChestKey(null); eng()?.resume(); }}>Close</button>
              </div>
            </div>
            <p className="mt-1 text-sm font-semibold text-[#4c6070]">{chestKey === "linked"
              ? "Every linked chest shares this one storage, wherever you open it."
              : chestKey === "ender"
                ? "Your personal ender storage — every ender chest you open shows this same stash, anywhere in the world."
                : chestKey.startsWith("backpack")
                  ? "Your portable storage — it travels with you."
                  : eng()?.blockIdAt(chestKey) === "hopper"
                    ? "Load the hopper here — it feeds what it holds into the container below it."
                    : "Stored here — it stays saved with this world. Tap to move one at a time."}</p>
            <h3 className="font-display mt-3 text-sm">In the chest</h3>
            {Object.entries(eng()?.chestContents(chestKey) ?? {}).filter(([, n]) => n > 0).length === 0 ? (
              <p className="mt-1 text-sm font-bold text-[#4c6070]">Empty — deposit something from your backpack below.</p>
            ) : (
              <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
                {Object.entries(eng()?.chestContents(chestKey) ?? {}).filter(([, n]) => n > 0).map(([id, n]) => (
                  <button key={id} type="button" className="flex flex-col items-center gap-1 rounded-lg border-2 border-[#1d2733]/15 bg-white/60 px-1 py-2"
                    aria-label={`Take one ${itemName(id)} from the chest`}
                    onClick={() => { eng()?.withdrawChest(chestKey, id); setPanelTick((t) => t + 1); }}>
                    <ItemIcon id={id} size={36} />
                    <span className="text-[11px] font-bold leading-tight text-center">{itemName(id)}</span>
                    <span className="font-display text-[11px] text-[#4c6070]">× {n}</span>
                  </button>
                ))}
              </div>
            )}
            <h3 className="font-display mt-4 text-sm">Your backpack — tap to deposit</h3>
            <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
              {Object.entries(hud.counts).filter(([, n]) => n > 0).map(([id, n]) => (
                <button key={id} type="button" className="flex flex-col items-center gap-1 rounded-lg border-2 border-[#1d2733]/15 bg-white/60 px-1 py-2"
                  aria-label={`Deposit one ${itemName(id)} in the chest`}
                  onClick={() => { eng()?.depositChest(chestKey, id); setPanelTick((t) => t + 1); }}>
                  <ItemIcon id={id} size={36} />
                  <span className="text-[11px] font-bold leading-tight text-center">{itemName(id)}</span>
                  <span className="font-display text-[11px] text-[#4c6070]">× {n}</span>
                </button>
              ))}
            </div>
            <span className="hidden">{panelTick}</span>
          </div>
        </div>
      )}

      {/* Furnace overlay: real smelting — input slot, coal fuel that
          burns down over time, progress, and an output slot. */}
      {furnaceKey && hud && (() => {
        const f = eng()?.furnaceState(furnaceKey);
        if (!f) return null;
        const burning = f.burnLeft > 0;
        const fkind = eng()?.furnaceKind(furnaceKey) ?? "furnace";
        const fname = fkind === "blast" ? "Blast Furnace" : fkind === "smoker" ? "Smoker" : "Furnace";
        const slot = "flex flex-col items-center justify-center gap-1 rounded-lg border-[3px] border-[#1d2733]/25 bg-white/60 px-2 py-3 min-h-[104px]";
        return (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/45 p-3" role="dialog" aria-label={fname}>
            <div className="vc-panel w-full max-w-lg max-h-full overflow-auto p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-xl">{fname}</h2>
                <button type="button" className="vc-btn vc-btn-red px-3 py-1 text-sm" aria-label="Close furnace"
                  onClick={() => { setFurnaceKey(null); eng()?.resume(); }}>Close</button>
              </div>
              <p className="mt-1 text-sm font-semibold text-[#4c6070]">
                Load something to smelt, add coal, and wait — one coal burns long enough for 8 items. Collecting the output earns XP. It keeps smelting while you play.
                {fkind === "blast" && " Blast furnaces smelt ores only, twice as fast."}
                {fkind === "smoker" && " Smokers cook food only, twice as fast."}
              </p>
              <div className="mt-3 grid grid-cols-3 items-start gap-2">
                <div>
                  <div className="font-display text-center text-xs">Input</div>
                  <button type="button" className={`${slot} w-full`} disabled={f.inputCount <= 0}
                    aria-label={f.inputCount > 0 ? `Take back ${f.inputCount} ${itemName(f.inputId)}` : "Input slot is empty"}
                    onClick={() => { eng()?.furnaceTakeInput(furnaceKey); setPanelTick((t) => t + 1); }}>
                    {f.inputCount > 0 ? (<><ItemIcon id={f.inputId} size={40} /><span className="font-display text-[11px]">× {f.inputCount}</span></>) : <span className="text-xs font-bold text-[#4c6070]">Empty</span>}
                  </button>
                </div>
                <div className="flex flex-col items-center gap-1 pt-6">
                  <div className="font-display text-[11px]" style={{ color: burning ? "#d84a4a" : "#4c6070" }} aria-hidden>{burning ? "BURNING" : "COLD"}</div>
                  <div className="h-[10px] w-full overflow-hidden rounded bg-black/40" role="progressbar" aria-label="Smelting progress" aria-valuenow={Math.round(f.progress * 100)} aria-valuemin={0} aria-valuemax={100}>
                    <div className="h-full bg-[#f2c14e]" style={{ width: `${Math.round(f.progress * 100)}%` }} />
                  </div>
                  <div className="text-[11px] font-bold text-[#4c6070]">{f.inputCount > 0 ? (burning ? "Smelting…" : f.fuel > 0 || (hud.counts["coal"] ?? 0) > 0 ? "Needs fuel burning" : "Out of fuel!") : "Add an input"}</div>
                  <div className="font-display text-center text-xs mt-2">Fuel</div>
                  <button type="button" className={`${slot} w-full`} style={{ minHeight: 64 }}
                    aria-label={`Add one coal to the furnace (fuel loaded: ${f.fuel}, burning: ${Math.ceil(f.burnLeft)} seconds left)`}
                    onClick={() => { eng()?.furnaceAddFuel(furnaceKey); setPanelTick((t) => t + 1); }}>
                    <ItemIcon id="coal" size={30} />
                    <span className="font-display text-[11px]">{f.fuel} loaded{f.burnLeft > 0 ? ` · ${Math.ceil(f.burnLeft)}s burn` : ""}</span>
                  </button>
                </div>
                <div>
                  <div className="font-display text-center text-xs">Output</div>
                  <button type="button" className={`${slot} w-full`} disabled={f.outputCount <= 0}
                    aria-label={f.outputCount > 0 ? `Collect ${f.outputCount} ${itemName(f.outputId)}` : "Output slot is empty"}
                    onClick={() => { eng()?.furnaceTakeOutput(furnaceKey); setPanelTick((t) => t + 1); }}>
                    {f.outputCount > 0 ? (<><ItemIcon id={f.outputId} size={40} /><span className="font-display text-[11px]">× {f.outputCount}</span></>) : <span className="text-xs font-bold text-[#4c6070]">Empty</span>}
                  </button>
                </div>
              </div>
              <h3 className="font-display mt-4 text-sm">Smeltable in your backpack — tap to load</h3>
              {(eng()?.smeltableInputs(furnaceKey) ?? []).length === 0 ? (
                <p className="mt-1 text-sm font-bold text-[#4c6070]">Nothing smeltable yet — raw iron, raw gold, sand and raw food all smelt. You also need coal for fuel (you have {hud.counts["coal"] ?? 0}).</p>
              ) : (
                <div className="mt-2 flex flex-wrap gap-2">
                  {(eng()?.smeltableInputs(furnaceKey) ?? []).map((id) => (
                    <button key={id} type="button" className="flex items-center gap-2 rounded-lg border-2 border-[#1d2733]/15 bg-white/60 px-2 py-1.5"
                      aria-label={`Load one ${itemName(id)} into the furnace`}
                      onClick={() => { eng()?.furnaceAddInput(furnaceKey, id); setPanelTick((t) => t + 1); }}>
                      <ItemIcon id={id} size={28} />
                      <span className="text-xs font-bold">{itemName(id)} × {hud.counts[id] ?? 0}</span>
                    </button>
                  ))}
                </div>
              )}
              <div className="mt-4 rounded-lg border-2 border-[#1d2733]/15 bg-white/55 p-2">
                <div className="font-display text-xs mb-2 text-[#4c6070]">Backpack · hotbar</div>
                <div className="flex flex-wrap gap-1.5" role="toolbar" aria-label="Furnace backpack hotbar">
                  {hud.hotbar.map((id, i) => (
                    <button key={i} type="button" className="vc-slot" data-selected={hud.selected === i}
                      style={{ width: 44, height: 44 }}
                      aria-label={`Hotbar slot ${i + 1}${id ? `: ${itemName(id)}` : ": empty"}`}
                      onClick={() => eng()?.select(i)}>
                      {id && <InventoryIcon id={id} size={32} />}
                      {id && !hud.creative && (hud.counts[id] ?? 0) > 0 && <span className="vc-count">{hud.counts[id]}</span>}
                    </button>
                  ))}
                </div>
              </div>

              {(eng()?.smeltableInputs(furnaceKey) ?? []).length === 0 ? (
                <p className="mt-1 text-sm font-bold text-[#4c6070]">Nothing smeltable yet — raw iron, raw gold, sand and raw food all smelt. You also need coal for fuel (you have {hud.counts["coal"] ?? 0}).</p>
              ) : (
                <div className="mt-2 flex flex-wrap gap-2">
                  {(eng()?.smeltableInputs(furnaceKey) ?? []).map((id) => (
                    <button key={id} type="button" className="flex items-center gap-2 rounded-lg border-2 border-[#1d2733]/15 bg-white/60 px-2 py-1.5"
                      aria-label={`Load one ${itemName(id)} into the furnace`}
                      onClick={() => { eng()?.furnaceAddInput(furnaceKey, id); setPanelTick((t) => t + 1); }}>
                      <ItemIcon id={id} size={28} />
                      <span className="text-xs font-bold">{itemName(id)} × {hud.counts[id] ?? 0}</span>
                    </button>
                  ))}
                </div>
              )}
              <span className="hidden">{panelTick}</span>
            </div>
          </div>
        );
      })()}

      {/* Enchanting overlay */}
      {enchantOpen && hud && (() => {
        const info = eng()?.enchantInfo();
        if (!info) return null;
        const kinds = [
          { id: "efficiency" as const, label: "Efficiency", desc: "Mine faster" },
          { id: "sharpness" as const, label: "Sharpness", desc: "+1 damage per level" },
          { id: "unbreaking" as const, label: "Unbreaking", desc: "Tools last longer" },
          { id: "fortune" as const, label: "Fortune", desc: "Ores drop more" },
        ];
        return (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/45 p-3" role="dialog" aria-label="Enchanting table">
            <div className="vc-panel w-full max-w-lg max-h-full overflow-auto p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-xl">Enchanting Table</h2>
                <button type="button" className="vc-btn vc-btn-red px-3 py-1 text-sm" aria-label="Close enchanting"
                  onClick={() => { setEnchantOpen(false); eng()?.resume(); }}>Close</button>
              </div>
              <p className="mt-1 text-sm font-semibold text-[#4c6070]">
                {info.held ? <>Enchanting your <b>{info.heldName}</b>. </> : <>Hold a tool or weapon, then reopen the table. </>}
                You have {info.lapis} lapis lazuli and XP level {info.level}.
                {info.bookshelves > 0 ? ` ${info.bookshelves} bookshelves nearby${info.bookshelves >= 5 ? " — max enchant level 5!" : " (5+ raise the cap to 5)"}.` : " Build bookshelves nearby to raise the enchant cap from 3 to 5."}
              </p>
              <div className="mt-3 grid gap-2">
                {kinds.map((k) => {
                  const cur = info.enchants[k.id] ?? 0;
                  const cap = info.bookshelves >= 5 ? 5 : 3;
                  const maxed = cur >= cap;
                  const cost = cur + 1;
                  const can = !!info.held && !maxed && info.lapis >= cost && info.level >= cost;
                  return (
                    <div key={k.id} className="flex items-center gap-3 rounded-lg border-2 border-[#1d2733]/15 bg-white/60 px-3 py-2">
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-sm">{k.label} {cur > 0 ? `· level ${cur}` : ""}</div>
                        <div className="text-xs text-[#4c6070] font-semibold">
                          {maxed ? `At the max level (${cap}) for this table setup.` : `${k.desc}. Next level costs ${cost} lapis + ${cost} XP level${cost > 1 ? "s" : ""}.`}
                        </div>
                      </div>
                      <button type="button" className="vc-btn vc-btn-blue px-3 py-1 text-xs" disabled={!can}
                        style={!can ? { opacity: 0.45, boxShadow: "none" } : undefined}
                        aria-label={maxed ? `${k.label} is at max level` : `Enchant ${k.label} level ${cost}`}
                        onClick={() => { eng()?.enchantHeld(k.id); setPanelTick((t) => t + 1); }}>{maxed ? "Max" : "Enchant"}</button>
                    </div>
                  );
                })}
              </div>
              <span className="hidden">{panelTick}</span>
            </div>
          </div>
        );
      })()}

      {/* Inventory overlay */}
      {invOpen && hud && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/45 p-3" role="dialog" aria-label="Inventory">
          <div className="vc-panel w-full max-w-2xl max-h-full overflow-auto p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl">Backpack</h2>
              <button type="button" className="vc-btn vc-btn-red px-3 py-1 text-sm" aria-label="Close inventory" onClick={closeInventory}>Close</button>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5" role="tablist" aria-label="Inventory categories">
              {INV_TABS.map((t) => (
                <button key={t} type="button" role="tab" aria-selected={invTab === t}
                  className={`vc-btn px-2.5 py-1 text-xs ${invTab === t ? "vc-btn-green" : "vc-btn-white"}`}
                  onClick={() => setInvTab(t)}>{t}</button>
              ))}
              {canCraft && (
                <button type="button" role="tab" aria-selected={invTab === "Crafting"}
                  className={`vc-btn px-2.5 py-1 text-xs ${invTab === "Crafting" ? "vc-btn-sand" : "vc-btn-white"}`}
                  onClick={() => setInvTab("Crafting")}>Crafting</button>
              )}
            </div>

            <section className="mt-3 rounded-lg border-2 border-[#1d2733]/15 bg-white/55 p-2" aria-label="Equipped armor">
              <h3 className="font-display mb-2 text-sm">Armor slots</h3>
              <div className="grid grid-cols-5 gap-1.5">
                {([
                  ["helmet", "Head"], ["chest", "Chest"], ["legs", "Legs"], ["boots", "Boots"], ["shield", "Off-hand"],
                ] as [ArmorSlot, string][]).map(([slot, label]) => {
                  const id = hud.armorSlots[slot];
                  return (
                    <button key={slot} type="button" className="flex min-w-0 flex-col items-center justify-center rounded-md border-2 border-[#1d2733]/20 bg-white/70 p-1 text-center disabled:opacity-70"
                      style={{ minHeight: 66 }} disabled={!id}
                      aria-label={id ? `Unequip ${itemName(id)} from ${label}` : `${label} armor slot empty`}
                      onClick={() => eng()?.unequipArmor(slot)}>
                      {id ? <InventoryIcon id={id} size={34} /> : <span className="font-display text-xl text-[#4c6070]/50">＋</span>}
                      <span className="text-[10px] font-bold leading-tight">{id ? itemName(id) : label}</span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-1 text-[10px] font-semibold text-[#4c6070]">Tap an armor item below to equip it; tap an occupied slot to unequip.</p>
            </section>

            {invTab === "Crafting" && canCraft ? (
              <div className="mt-3 grid gap-2">
                <p className="text-xs font-semibold text-[#4c6070]">Hand crafting — the quick recipes. Bigger builds (tables, furnaces, machines, mod gear) need a crafting table: right-click one to open the full list.</p>
                {RECIPES.filter((r) => !SMELT_IDS.has(r.id) && !r.cutter && (!r.mod || (effects?.mods ?? []).includes(r.mod))).map((r) => {
                  const can = hud.creative || Object.entries(r.needs).every(([id, n]) => (hud.counts[id] ?? 0) >= n);
                  return (
                    <div key={r.id} className="flex items-center gap-3 rounded-lg border-2 border-[#1d2733]/15 bg-white/60 px-3 py-2">
                      <ItemIcon id={r.out} size={36} />
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-sm">{itemName(r.out)} {r.outCount > 1 ? `× ${r.outCount}` : ""}</div>
                        <div className="text-xs text-[#4c6070] font-semibold">
                          Needs: {Object.entries(r.needs).map(([id, n]) => `${itemName(id)} ${hud.creative ? "" : `${Math.min(hud.counts[id] ?? 0, n)}/`}${n}`).join(" · ")}
                        </div>
                      </div>
                      <button type="button" className="vc-btn vc-btn-green px-3 py-1 text-xs" disabled={!can}
                        style={!can ? { opacity: 0.45, boxShadow: "none" } : undefined}
                        aria-label={`Craft ${itemName(r.out)}`}
                        onClick={() => eng()?.craft(r.id)}>Craft</button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <>
                <p className="mt-2 text-xs font-semibold text-[#4c6070]">
                  Tap armor to equip it; tap other items to put them in hotbar slot {hud.selected + 1}. {hud.creative ? "Creative: everything is unlimited." : "Only items you own are shown."}
                </p>
                {visibleItems.length === 0 && (
                  <p className="mt-4 text-sm font-bold text-[#4c6070]">Nothing here yet — go mine or chop something!</p>
                )}
                <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
                  {visibleItems.map((r) => {
                    const count = hud.counts[r.id] ?? 0;
                    const armor = ITEM_MAP.get(r.id)?.kind === "armour";
                    return (
                      <button key={r.id} type="button"
                        className="flex flex-col items-center gap-1 rounded-lg border-2 border-[#1d2733]/15 bg-white/60 px-1 py-2"
                        aria-label={armor ? `Equip ${itemName(r.id)}` : `Put ${itemName(r.id)} in hotbar slot ${hud.selected + 1}`}
                        onClick={() => {
                          const engine = eng();
                          if (!engine?.equipArmor(r.id)) engine?.setHotbarSlot(hud.selected, r.id);
                        }}>
                        <InventoryIcon id={r.id} size={40} />
                        <span className="text-[11px] font-bold leading-tight text-center">{itemName(r.id)}</span>
                        <span className="font-display text-[11px] text-[#4c6070]">{hud.creative ? "∞" : `× ${count}`}</span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
            {/* Hotbar strip inside inventory for slot picking */}
            <div className="mt-4 flex items-center gap-2">
              <span className="text-xs font-bold text-[#4c6070]">Hotbar:</span>
              <div className="flex gap-1">
                {hud.hotbar.map((id, i) => (
                  <button key={i} type="button" className="vc-slot" data-selected={hud.selected === i}
                    style={{ width: 44, height: 44 }}
                    aria-label={`Select hotbar slot ${i + 1}`}
                    onClick={() => eng()?.select(i)}>
                    {id && <InventoryIcon id={id} size={32} />}
                  </button>
                ))}
              </div>
            </div>
            <p className="mt-2 text-[11px] font-semibold text-[#4c6070]">
              {BLOCK_MAP.size + ITEM_MAP.size} blocks & items in the catalogue — every one of them from the overworld.
            </p>
          </div>
        </div>
      )}

      {/* Station overlay: crafting table / stonecutter / anvil / grindstone */}
      {station && hud && (() => {
        const close = () => { setStation(null); eng()?.resume(); };
        const recipeRow = (r: (typeof RECIPES)[number]) => {
          const can = hud.creative || Object.entries(r.needs).every(([id, n]) => (hud.counts[id] ?? 0) >= n);
          return (
            <div key={r.id} className="flex items-center gap-3 rounded-lg border-2 border-[#1d2733]/15 bg-white/60 px-3 py-2">
              <ItemIcon id={r.out} size={36} />
              <div className="min-w-0 flex-1">
                <div className="font-bold text-sm">{itemName(r.out)} {r.outCount > 1 ? `× ${r.outCount}` : ""}</div>
                <div className="text-xs text-[#4c6070] font-semibold">
                  Needs: {Object.entries(r.needs).map(([id, n]) => `${itemName(id)} ${hud.creative ? "" : `${Math.min(hud.counts[id] ?? 0, n)}/`}${n}`).join(" · ")}
                </div>
              </div>
              <button type="button" className="vc-btn vc-btn-green px-3 py-1 text-xs" disabled={!can}
                style={!can ? { opacity: 0.45, boxShadow: "none" } : undefined}
                aria-label={`Craft ${itemName(r.out)}`}
                onClick={() => { eng()?.craft(r.id); setPanelTick((t) => t + 1); }}>Craft</button>
            </div>
          );
        };
        return (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/45 p-3" role="dialog"
            aria-label={station.kind === "craft" ? "Crafting table" : station.kind === "cutter" ? "Stonecutter" : station.kind === "anvil" ? "Anvil" : "Grindstone"}>
            <div className="vc-panel w-full max-w-lg max-h-full overflow-auto p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-xl">{station.kind === "craft" ? "Crafting Table" : station.kind === "cutter" ? "Stonecutter" : station.kind === "anvil" ? "Anvil" : "Grindstone"}</h2>
                <button type="button" className="vc-btn vc-btn-red px-3 py-1 text-sm" aria-label="Close station" onClick={close}>Close</button>
              </div>
              {station.kind === "craft" && (
                <>
                  <p className="mt-1 text-sm font-semibold text-[#4c6070]">The full workbench list — every recipe that needs a table (plus anything your active mods add).</p>
                  <div className="mt-3 grid gap-2">
                    {RECIPES.filter((r) => !SMELT_IDS.has(r.id) && !r.cutter && (!r.mod || (effects?.mods ?? []).includes(r.mod))).map(recipeRow)}
                  </div>
                </>
              )}
              {station.kind === "cutter" && (
                <>
                  <p className="mt-1 text-sm font-semibold text-[#4c6070]">The stonecutter shapes stone into slabs and stairs, one block at a time.</p>
                  <div className="mt-3 grid gap-2">
                    {RECIPES.filter((r) => r.cutter).map(recipeRow)}
                  </div>
                </>
              )}
              {station.kind === "anvil" && (() => {
                const info = eng()?.anvilInfo();
                return info ? (
                  <div className="mt-2">
                    <p className="text-sm font-semibold text-[#4c6070]">
                      Repair your held <b>{info.name}</b>: {info.missing === 0 ? "it's already at full durability." : `${info.missing} durability missing. Costs ${info.ironCost} iron ingot${info.ironCost > 1 ? "s" : ""} (you have ${hud.counts["iron_ingot"] ?? 0}) and ${info.xpCost} XP level${info.xpCost > 1 ? "s" : ""} (you are level ${hud.xpLevel}).`}
                    </p>
                    <button type="button" className="vc-btn vc-btn-green mt-3 px-4 py-2" disabled={!info.can}
                      style={!info.can ? { opacity: 0.45, boxShadow: "none" } : undefined}
                      aria-label={`Repair ${info.name} on the anvil`}
                      onClick={() => { eng()?.anvilRepair(); setPanelTick((t) => t + 1); }}>Repair it</button>
                  </div>
                ) : <p className="mt-2 text-sm font-semibold text-[#4c6070]">Hold a tool or weapon that wears out, then use the anvil to repair it with iron + XP.</p>;
              })()}
              {station.kind === "grindstone" && (
                <div className="mt-2">
                  <p className="text-sm font-semibold text-[#4c6070]">The grindstone strips every enchantment off your held item and gives some XP back.</p>
                  <button type="button" className="vc-btn vc-btn-blue mt-3 px-4 py-2" aria-label="Strip enchantments on the grindstone"
                    onClick={() => { eng()?.grindstoneUse(); setPanelTick((t) => t + 1); }}>Strip held item's enchantments</button>
                </div>
              )}
              <span className="hidden">{panelTick}</span>
            </div>
          </div>
        );
      })()}

      {/* Villager trading overlay */}
      {tradeUid !== null && hud && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/45 p-3" role="dialog" aria-label="Villager trading">
          <div className="vc-panel w-full max-w-lg max-h-full overflow-auto p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl capitalize">{eng()?.villagerProfession(tradeUid) ?? "Villager"}</h2>
              <button type="button" className="vc-btn vc-btn-red px-3 py-1 text-sm" aria-label="Close trading"
                onClick={() => { setTradeUid(null); eng()?.resume(); }}>Close</button>
            </div>
            <p className="mt-1 text-sm font-semibold text-[#4c6070]">Trade goods for emeralds, and emeralds for goods. Emeralds are the village currency.</p>
            <div className="mt-3 grid gap-2">
              {(eng()?.tradeList(tradeUid) ?? []).map((tr, i) => (
                <div key={i} className="flex items-center gap-2 rounded-lg border-2 border-[#1d2733]/15 bg-white/60 px-3 py-2">
                  <ItemIcon id={tr.give} size={32} />
                  <span className="text-sm font-bold">{tr.giveCount} × {itemName(tr.give)}</span>
                  <span className="font-display text-[#3e7d24]">→</span>
                  <ItemIcon id={tr.get} size={32} />
                  <span className="flex-1 text-sm font-bold">{tr.getCount} × {itemName(tr.get)}</span>
                  <button type="button" className="vc-btn vc-btn-green px-3 py-1 text-xs" disabled={!tr.can}
                    style={!tr.can ? { opacity: 0.45, boxShadow: "none" } : undefined}
                    aria-label={`Trade ${tr.giveCount} ${itemName(tr.give)} for ${tr.getCount} ${itemName(tr.get)}`}
                    onClick={() => { eng()?.executeTrade(tradeUid, i); setPanelTick((t) => t + 1); }}>Trade</button>
                </div>
              ))}
            </div>
            <p className="mt-2 text-xs font-semibold text-[#4c6070]">You have {hud.counts["emerald"] ?? 0} emeralds.</p>
            <span className="hidden">{panelTick}</span>
          </div>
        </div>
      )}

      {/* Map overlay (M key / map item) */}
      {mapOpen && hud && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/45 p-3" role="dialog" aria-label="Map">
          <div className="vc-panel w-full max-w-md p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl">Map</h2>
              <button type="button" className="vc-btn vc-btn-red px-3 py-1 text-sm" aria-label="Close map"
                onClick={() => { setMapOpen(false); eng()?.resume(); }}>Close</button>
            </div>
            <p className="mt-1 text-sm font-semibold text-[#4c6070]">The land around you, from above. The white square is you.</p>
            <div className="mt-3 flex justify-center">
              <div style={{ display: "grid", gridTemplateColumns: "repeat(31, 9px)", gap: 0, border: "3px solid #1d2733", borderRadius: 6, overflow: "hidden" }}>
                {(eng()?.mapGrid(31) ?? []).flatMap((row, ri) => row.map((cell, ci) => (
                  <div key={`${ri}-${ci}`} style={{ width: 9, height: 9, background: ri === 15 && ci === 15 ? "#ffffff" : cell.water ? "#3d8fe8" : cell.color, outline: ri === 15 && ci === 15 ? "1px solid #1d2733" : undefined }} />
                )))}
              </div>
            </div>
            {hud.compass && <p className="font-display mt-2 text-center text-xs">{hud.compass}</p>}
          </div>
        </div>
      )}

      {/* Name tag overlay */}
      {nameUid !== null && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/45 p-3" role="dialog" aria-label="Name your animal">
          <div className="vc-panel w-full max-w-sm p-4">
            <h2 className="font-display text-xl">Name tag</h2>
            <p className="mt-1 text-sm font-semibold text-[#4c6070]">Give this animal a name — it floats above their head.</p>
            <label className="mt-3 block text-sm font-bold" htmlFor="vc-name-input">Name</label>
            <input id="vc-name-input" type="text" maxLength={18} className="mt-1 w-full rounded-lg border-[3px] border-[#1d2733]/30 bg-white px-3 py-2 font-bold"
              value={nameText} onChange={(e) => setNameText(e.target.value)} placeholder="e.g. Biscuit" />
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button" className="vc-btn vc-btn-white px-4 py-2" onClick={() => { setNameUid(null); eng()?.resume(); }}>Cancel</button>
              <button type="button" className="vc-btn vc-btn-green px-4 py-2" aria-label="Apply the name tag"
                onClick={() => { if (nameText.trim()) { eng()?.setBotName(nameUid, nameText.trim()); } setNameUid(null); eng()?.resume(); }}>Apply name</button>
            </div>
          </div>
        </div>
      )}

      {/* Pause overlay */}
      {paused && !invOpen && hud && !hud.finished && !hud.dead && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/45 p-3" role="dialog" aria-label="Paused">
          <div className="vc-panel w-full max-w-md p-5">
            <h2 className="font-display text-2xl text-center">Paused</h2>
            <p className="mt-1 text-center text-sm font-semibold text-[#4c6070]">{p.custom ? (p.customDesc || MODE_INFO[p.mode].how) : MODE_INFO[p.mode].how}</p>
            <div className="mt-4 grid gap-2">
              <button type="button" className="vc-btn vc-btn-green px-4 py-2.5" onClick={resumeGame}>Back to game</button>
              <button type="button" className="vc-btn vc-btn-white px-4 py-2" onClick={() => { setInvOpen(true); setPaused(false); }}>Open backpack</button>
              <button type="button" className="vc-btn vc-btn-red px-4 py-2" onClick={p.onExit}>Save & exit to lobby</button>
            </div>
            <div className="mt-5 border-t-2 border-dashed border-[#1d2733]/20 pt-4">
              <h3 className="font-display text-sm">Settings</h3>
              <label className="mt-3 block text-sm font-bold" htmlFor="vc-sens">Mouse / look sensitivity: {p.settings.sensitivity.toFixed(1)}</label>
              <input id="vc-sens" type="range" min={0.4} max={2.2} step={0.1} className="w-full"
                value={p.settings.sensitivity}
                onChange={(e) => p.onSettingsChange({ ...p.settings, sensitivity: Number(e.target.value) })} />
              <label className="mt-3 block text-sm font-bold" htmlFor="vc-fov">Field of view: {p.settings.fov}°</label>
              <input id="vc-fov" type="range" min={60} max={100} step={1} className="w-full"
                value={p.settings.fov}
                onChange={(e) => p.onSettingsChange({ ...p.settings, fov: Number(e.target.value) })} />
              <label className="mt-3 block text-sm font-bold" htmlFor="vc-chunks">Chunk render distance: {p.settings.renderDistance} chunks</label>
              <input id="vc-chunks" type="range" min={2} max={5} step={1} className="w-full"
                value={p.settings.renderDistance}
                onChange={(e) => p.onSettingsChange({ ...p.settings, renderDistance: Number(e.target.value) })} />
              <p className="text-xs font-semibold text-[#4c6070]">How far Survival and Creative load chunks around you. Higher shows more world; lower runs faster.</p>
              <label className="mt-3 flex items-center gap-2 text-sm font-bold" htmlFor="vc-sound">
                <input id="vc-sound" type="checkbox" className="h-5 w-5"
                  checked={p.settings.sound}
                  onChange={(e) => p.onSettingsChange({ ...p.settings, sound: e.target.checked })} />
                Sound effects
              </label>
              <label className="mt-3 flex items-center gap-2 text-sm font-bold" htmlFor="vc-chrome">
                <input id="vc-chrome" type="checkbox" className="h-5 w-5"
                  checked={p.settings.chromeShine !== false}
                  onChange={(e) => p.onSettingsChange({ ...p.settings, chromeShine: e.target.checked })} />
                Chrome shine — polished metallic panels
              </label>
              <label className="mt-3 block text-sm font-bold" htmlFor="vc-vol">Sound effects volume: {Math.round((p.settings.volume ?? 1) * 100)}%</label>
              <input id="vc-vol" type="range" min={0} max={1} step={0.05} className="w-full"
                value={p.settings.volume ?? 1}
                onChange={(e) => p.onSettingsChange({ ...p.settings, volume: Number(e.target.value) })} />
              <label className="mt-3 block text-sm font-bold" htmlFor="vc-music">Music volume: {Math.round((p.settings.musicVolume ?? 0.7) * 100)}%</label>
              <input id="vc-music" type="range" min={0} max={1} step={0.05} className="w-full"
                value={p.settings.musicVolume ?? 0.7}
                onChange={(e) => p.onSettingsChange({ ...p.settings, musicVolume: Number(e.target.value) })} />
              <label className="mt-3 block text-sm font-bold" htmlFor="vc-quality">Graphics quality</label>
              <select id="vc-quality" className="mt-1 w-full rounded-lg border-[3px] border-[#1d2733]/30 bg-white px-2 py-1.5 font-bold"
                value={p.settings.quality ?? "med"}
                onChange={(e) => p.onSettingsChange({ ...p.settings, quality: e.target.value })}>
                <option value="low">Low — fastest</option>
                <option value="med">Medium</option>
                <option value="high">High — sharpest</option>
              </select>
              <p className="mt-1 text-xs font-semibold text-[#4c6070]">Quality applies fully next time you start a game.</p>
              {(effects?.modNames?.length ?? 0) > 0 && (
                <p className="mt-3 text-xs font-bold text-[#3e7d24]">Active mods: {effects!.modNames!.join(", ")}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Death overlay */}
      {hud?.dead && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#5c1010]/60 p-3" role="dialog" aria-label="You died">
          <div className="vc-panel w-full max-w-sm p-5 text-center">
            <h2 className="font-display text-3xl text-[#c02727]">You died!</h2>
            <p className="mt-2 text-sm font-semibold text-[#4c6070]">Your world and backpack are right where you left them.</p>
            <div className="mt-4 grid gap-2">
              <button type="button" className="vc-btn vc-btn-green px-4 py-2.5" onClick={() => eng()?.respawn()}>Respawn</button>
              <button type="button" className="vc-btn vc-btn-white px-4 py-2" onClick={p.onExit}>Back to lobby</button>
            </div>
          </div>
        </div>
      )}

      {/* Finish overlay */}
      {hud?.finished && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/45 p-3" role="dialog" aria-label="Round over">
          <div className="vc-panel w-full max-w-sm p-5 text-center">
            <h2 className="font-display text-2xl">{hud.finishTitle}</h2>
            <p className="mt-2 text-sm font-semibold text-[#4c6070]">{hud.finishDetail}</p>
            <div className="mt-4 grid gap-2">
              <button type="button" className="vc-btn vc-btn-green px-4 py-2.5" onClick={p.onRestart}>Play again</button>
              <button type="button" className="vc-btn vc-btn-white px-4 py-2" onClick={p.onExit}>Back to lobby</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Joystick({ onMove }: { onMove: (x: number, z: number) => void }) {
  const baseRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const activeId = useRef<number | null>(null);

  const update = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    let dx = clientX - (r.left + r.width / 2);
    let dy = clientY - (r.top + r.height / 2);
    const max = r.width / 2 - 8;
    const len = Math.hypot(dx, dy);
    if (len > max) { dx = (dx / len) * max; dy = (dy / len) * max; }
    setKnob({ x: dx, y: dy });
    onMove(dx / max, dy / max);
  };
  const end = () => { activeId.current = null; setKnob({ x: 0, y: 0 }); onMove(0, 0); };

  return (
    <div
      ref={baseRef}
      className="absolute bottom-24 left-3"
      style={{ width: 128, height: 128, borderRadius: 9999, background: "rgba(23,32,43,0.4)", border: "2px solid rgba(255,255,255,0.55)", touchAction: "none" }}
      role="application"
      aria-label="Move joystick"
      onPointerDown={(e) => { activeId.current = e.pointerId; (e.target as HTMLElement).setPointerCapture(e.pointerId); update(e.clientX, e.clientY); }}
      onPointerMove={(e) => { if (activeId.current === e.pointerId) update(e.clientX, e.clientY); }}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <div
        className="absolute rounded-full"
        style={{
          width: 56, height: 56, left: `calc(50% - 28px + ${knob.x}px)`, top: `calc(50% - 28px + ${knob.y}px)`,
          background: "rgba(255,253,245,0.85)", border: "2px solid rgba(29,39,51,0.7)",
        }}
      />
    </div>
  );
}
