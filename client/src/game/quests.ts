// Quest board data: daily + weekly quests, achievements, and the coin shop.
// Progress is tracked client-side from engine activity events and persisted
// in localStorage by the shell; coin rewards pay out through the server
// coin record so the balance is shared with skins and the daily reward.

export interface QuestDef {
  id: string;
  title: string;
  desc: string;
  /** Step-by-step: exactly how to complete this quest, in order. */
  howTo: string[];
  /** Where to do it (mode / place). */
  where: string;
  /** Activity kind to count: mine, craft, build, fight, farm, trade, win, smelt, fish. */
  kind: string;
  /** Only count this specific subject id (block/item/mode), if set. */
  targetId?: string;
  goal: number;
  rewardCoins: number;
  rewardItem?: { id: string; count: number };
  rewardXp?: number;
}

export const DAILY_POOL: QuestDef[] = [
  { id: "d-mine-any", title: "Rock breaker", desc: "Mine 25 blocks", kind: "mine", goal: 25, rewardCoins: 20, where: "Survival, Creative, Sky Islands or One Block", howTo: ["Enter Survival (or any world where you can mine).", "Hold a tool or use your hand and aim at any block.", "Hold left-click (or hold Mine on touch) until the block breaks.", "Repeat until you have broken 25 blocks — watch the counter go up.", "Come back here and tap Claim."] },
  { id: "d-mine-ore", title: "Ore hunter", desc: "Mine 6 ore blocks", kind: "mine", targetId: "_ore", goal: 6, rewardCoins: 30, rewardXp: 5, where: "Survival or One Block — dig underground", howTo: ["Craft the right pickaxe first: coal needs Wooden+, iron/copper/lapis need Stone+, gold/diamond/redstone/emerald need Iron+, obsidian needs Diamond.", "Dig down or into a hillside and look for speckled ore blocks in the stone.", "Mine 6 ore blocks with the right pickaxe so they count and drop loot.", "Come back here and tap Claim."] },
  { id: "d-craft", title: "Workshop whiz", desc: "Craft 5 items", kind: "craft", goal: 5, rewardCoins: 20, where: "Survival or Sky Islands", howTo: ["Gather the materials a recipe needs (for example logs for planks).", "Press E (or tap Bag) and open the Crafting tab.", "Tap Craft on any recipe you can afford — planks and sticks are the easiest.", "Craft 5 times in total, then come back and tap Claim."] },
  { id: "d-build", title: "Builder", desc: "Place 30 blocks", kind: "build", goal: 30, rewardCoins: 20, where: "Any world where you can build", howTo: ["Put blocks in your hotbar (mine some dirt, wood or stone first).", "Select a block with keys 1–9 or by tapping its hotbar slot.", "Aim at the ground or a wall and right-click (or tap Use) to place it.", "Place 30 blocks in total — a little house or tower counts fast.", "Come back here and tap Claim."] },
  { id: "d-fight", title: "Monster hunter", desc: "Defeat 4 monsters or bots", kind: "fight", goal: 4, rewardCoins: 30, rewardItem: { id: "arrow", count: 8 }, where: "Survival at night, or Kit Arena", howTo: ["Craft or pick a weapon — a sword hits hardest.", "Find a monster (they come out at night in Survival) or enter Kit Arena.", "Aim at it and click to swing until it falls.", "Defeat 4 in total, then come back and tap Claim."] },
  { id: "d-farm", title: "Green thumb", desc: "Harvest 5 ripe crops", kind: "farm", goal: 5, rewardCoins: 25, rewardItem: { id: "bone_meal", count: 2 }, where: "Survival — your farm", howTo: ["Craft a hoe and right-click dirt to make farmland.", "Plant wheat seeds (break grass to find seeds) or carrots/potatoes on the farmland.", "Wait for the crops to grow tall and golden — bone meal speeds them up.", "Break 5 ripe crops to harvest them, then come back and tap Claim."] },
  { id: "d-trade", title: "Trader", desc: "Make 1 trade with a villager", kind: "trade", goal: 1, rewardCoins: 35, where: "Survival — the village near spawn", howTo: ["Get some emeralds ready (mine emerald ore with an Iron Pickaxe or better, or sell things to villagers).", "Walk to the village near spawn in Survival.", "Right-click a villager to open their trades.", "Complete any one trade, then come back and tap Claim."] },
  { id: "d-smelt", title: "Smelter", desc: "Collect 5 smelted items from a furnace", kind: "smelt", goal: 5, rewardCoins: 20, where: "Survival — a furnace you placed", howTo: ["Craft a furnace (8 cobblestone at a crafting table) and place it.", "Right-click the furnace, load a raw item (raw iron, sand or raw food) and add coal as fuel.", "Wait for smelting to finish, then collect the item from the Output slot.", "Collect 5 smelted items in total, then come back and tap Claim."] },
  { id: "d-fish", title: "Angler", desc: "Catch 2 fish", kind: "fish", goal: 2, rewardCoins: 20, where: "Survival — beside any lake or river", howTo: ["Craft a fishing rod (sticks + string at a crafting table).", "Stand beside water, hold the rod and right-click to cast toward the water.", "Wait for the bite, then right-click again to reel in.", "Catch 2 fish, then come back and tap Claim."] },
  { id: "d-win", title: "Winner", desc: "Win any minigame or round", kind: "win", goal: 1, rewardCoins: 40, where: "Parkour, Spleef, Kit Arena, Bed Wars, Egg Wars, Bridge Duels or Sky Islands", howTo: ["Pick a minigame from the mode cards — Bridge Duels and Spleef are the quickest.", "Play it through to the end: reach the finish, be the last one standing, or win the match.", "When the win screen shows, come back here and tap Claim."] },
  { id: "d-log", title: "Lumberjack", desc: "Chop 10 logs", kind: "mine", targetId: "_log", goal: 10, rewardCoins: 20, where: "Survival, Creative or Sky Islands — anywhere with trees", howTo: ["Find any tree (oak, birch, spruce, dark oak or jungle).", "Aim at its trunk — an axe is fastest, your hand works too.", "Hold left-click (or hold Mine) until each log block breaks.", "Chop 10 log blocks in total, then come back and tap Claim."] },
  { id: "d-diamond", title: "Diamond rush", desc: "Mine a diamond ore", kind: "mine", targetId: "diamond_ore", goal: 1, rewardCoins: 60, rewardXp: 10, where: "Survival — deep underground", howTo: ["First craft an Iron Pickaxe or better — a weaker pickaxe gives NO diamond drop.", "Dig deep underground (follow caves down) and look for light-blue speckled ore.", "Mine the diamond ore with your iron (or diamond) pickaxe.", "Come back here and tap Claim."] },
];

export const WEEKLY_POOL: QuestDef[] = [
  { id: "w-mine", title: "Deep delver", desc: "Mine 200 blocks this week", kind: "mine", goal: 200, rewardCoins: 120, where: "Survival or One Block", howTo: ["Enter Survival and start digging — every block you break counts.", "Use the right pickaxe for stone and ores so you also keep the drops.", "Keep mining across the week; the counter saves between visits.", "At 200 blocks, come back here and tap Claim."] },
  { id: "w-fight", title: "Champion of the night", desc: "Defeat 25 monsters or bots", kind: "fight", goal: 25, rewardCoins: 150, rewardItem: { id: "golden_apple", count: 1 }, where: "Survival at night, or Kit Arena", howTo: ["Gear up: a good sword, armour and food that heals.", "Fight monsters at night in Survival or bots in Kit Arena.", "Every defeat adds to the counter — 25 in total across the week.", "Come back here and tap Claim."] },
  { id: "w-craft", title: "Master crafter", desc: "Craft 40 items", kind: "craft", goal: 40, rewardCoins: 120, where: "Survival or Sky Islands", howTo: ["Open the Crafting tab with E / Bag, or right-click a crafting table for the full list.", "Craft anything — planks, sticks, torches and tools all count.", "Reach 40 crafts across the week, then come back and tap Claim."] },
  { id: "w-build", title: "Architect", desc: "Place 250 blocks", kind: "build", goal: 250, rewardCoins: 120, where: "Any world where you can build", howTo: ["Stock up on blocks — mine stone, dirt or wood, or craft planks.", "Select a block in your hotbar and right-click (or tap Use) to place it.", "Build something big: 250 placed blocks across the week finishes it.", "Come back here and tap Claim."] },
  { id: "w-win", title: "Trophy hunter", desc: "Win 5 minigames or rounds", kind: "win", goal: 5, rewardCoins: 180, rewardXp: 25, where: "Any minigame mode", howTo: ["Play any minigames: Parkour, Spleef, Kit Arena, Bed Wars, Egg Wars, Bridge Duels or Sky Islands.", "Win a round or match — each win adds 1 to the counter.", "Win 5 across the week, then come back and tap Claim."] },
  { id: "w-trade", title: "Village friend", desc: "Make 8 villager trades", kind: "trade", goal: 8, rewardCoins: 130, where: "Survival — the village near spawn", howTo: ["Bring emeralds and tradeable goods to the village near spawn.", "Right-click villagers and complete their trades — different villagers want different things.", "Make 8 trades across the week, then come back and tap Claim."] },
  { id: "w-farm", title: "Harvest festival", desc: "Harvest 30 ripe crops", kind: "farm", goal: 30, rewardCoins: 130, rewardItem: { id: "golden_carrot", count: 3 }, where: "Survival — your farm", howTo: ["Make a bigger farm: hoe a field of farmland near water and plant every row.", "Use bone meal to speed crops up, and replant after each harvest.", "Harvest 30 ripe crops across the week, then come back and tap Claim."] },
];

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return Math.abs(h);
}

/** Deterministic pick of `count` quests from a pool for a period key. */
function pickFor(pool: QuestDef[], key: string, count: number): QuestDef[] {
  const scored = pool.map((q) => ({ q, s: hashStr(key + ":" + q.id) }));
  scored.sort((a, b) => a.s - b.s);
  return scored.slice(0, count).map((x) => x.q);
}

export function dailyQuestsFor(dateStr: string): QuestDef[] {
  return pickFor(DAILY_POOL, "daily:" + dateStr, 3);
}
export function weeklyQuestsFor(weekKey: string): QuestDef[] {
  return pickFor(WEEKLY_POOL, "weekly:" + weekKey, 2);
}
export function weekKeyOf(d: Date): string {
  // ISO-ish week key: year + week number (Monday start).
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - dayNum + 3);
  const firstThursday = new Date(Date.UTC(date.getUTCFullYear(), 0, 4));
  const fday = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - fday + 3);
  const week = 1 + Math.round((date.getTime() - firstThursday.getTime()) / (7 * 24 * 3600 * 1000));
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  kind: string;
  targetId?: string;
  goal: number;
  rewardCoins: number;
}
export const ACHIEVEMENTS: AchievementDef[] = [
  { id: "a-first-mine", title: "Getting started", desc: "Mine your first block", kind: "mine", goal: 1, rewardCoins: 5 },
  { id: "a-mine-100", title: "Serious digger", desc: "Mine 100 blocks (all time)", kind: "mine", goal: 100, rewardCoins: 40 },
  { id: "a-mine-1000", title: "Quarry master", desc: "Mine 1,000 blocks (all time)", kind: "mine", goal: 1000, rewardCoins: 150 },
  { id: "a-diamond", title: "Shiny!", desc: "Mine a diamond ore", kind: "mine", targetId: "diamond_ore", goal: 1, rewardCoins: 50 },
  { id: "a-fight-10", title: "Brawler", desc: "Defeat 10 monsters or bots", kind: "fight", goal: 10, rewardCoins: 40 },
  { id: "a-fight-50", title: "Monster bane", desc: "Defeat 50 monsters or bots", kind: "fight", goal: 50, rewardCoins: 120 },
  { id: "a-craft-25", title: "Crafty", desc: "Craft 25 items", kind: "craft", goal: 25, rewardCoins: 40 },
  { id: "a-build-100", title: "Construction crew", desc: "Place 100 blocks", kind: "build", goal: 100, rewardCoins: 40 },
  { id: "a-trade-1", title: "First deal", desc: "Trade with a villager", kind: "trade", goal: 1, rewardCoins: 25 },
  { id: "a-farm-10", title: "Farmer", desc: "Harvest 10 ripe crops", kind: "farm", goal: 10, rewardCoins: 30 },
  { id: "a-win-3", title: "Winner's circle", desc: "Win 3 minigames or rounds", kind: "win", goal: 3, rewardCoins: 60 },
  { id: "a-fish-5", title: "Old angler", desc: "Catch 5 fish", kind: "fish", goal: 5, rewardCoins: 30 },
];

/** Coin shop bundles: bought with coins, delivered as items next game start. */
export interface ShopBundle {
  id: string;
  name: string;
  desc: string;
  cost: number;
  items: Record<string, number>;
  icon: string;
}
export const SHOP_BUNDLES: ShopBundle[] = [
  { id: "shop-snack", name: "Traveller's snack pack", desc: "6 bread + 4 cooked beef for the road.", cost: 30, items: { bread: 6, cooked_beef: 4 }, icon: "bread" },
  { id: "shop-tools", name: "Iron tool kit", desc: "Iron pickaxe, axe and sword — ready to work.", cost: 90, items: { iron_pickaxe: 1, iron_axe: 1, iron_sword: 1 }, icon: "iron_pickaxe" },
  { id: "shop-farm", name: "Farm starter", desc: "Seeds for every crop plus bone meal.", cost: 45, items: { wheat_seeds: 8, carrot: 4, potato: 4, beetroot_seeds: 4, melon_seeds: 2, pumpkin_seeds: 2, bone_meal: 4 }, icon: "wheat" },
  { id: "shop-explorer", name: "Explorer kit", desc: "Compass, clock, map paper, spyglass and torches.", cost: 70, items: { compass: 1, clock: 1, paper: 3, spyglass: 1, torch: 16 }, icon: "compass" },
  { id: "shop-rancher", name: "Rancher kit", desc: "Saddle, 2 leads and 2 name tags for your animals.", cost: 80, items: { saddle: 1, lead: 2, name_tag: 2 }, icon: "saddle" },
  { id: "shop-rich", name: "Treasure pouch", desc: "2 diamonds, 3 emeralds and a golden apple.", cost: 220, items: { diamond: 2, emerald: 3, golden_apple: 1 }, icon: "diamond" },
];

/** How to earn each achievement, shown on the quest board. */
export const ACHIEVEMENT_HOWTO: Record<string, { where: string; howTo: string[] }> = {
  "a-first-mine": { where: "Any world", howTo: ["Aim at any block and hold left-click (or hold Mine) until it breaks."] },
  "a-mine-100": { where: "Survival or One Block", howTo: ["Keep mining — every block you break in any world adds up, across all your visits."] },
  "a-mine-1000": { where: "Survival or One Block", howTo: ["Keep mining — every block you break in any world adds up, across all your visits. One Block rounds add up fast."] },
  "a-diamond": { where: "Survival — deep underground", howTo: ["Craft an Iron Pickaxe or better first (weaker pickaxes give no drop).", "Dig deep, find light-blue speckled diamond ore, and mine it."] },
  "a-fight-10": { where: "Survival at night, or Kit Arena", howTo: ["Swing a sword at monsters or arena bots until 10 have fallen — it adds up across visits."] },
  "a-fight-50": { where: "Survival at night, or Kit Arena", howTo: ["Swing a sword at monsters or arena bots until 50 have fallen — it adds up across visits. Better swords and armour help."] },
  "a-craft-25": { where: "Survival or Sky Islands", howTo: ["Craft any 25 items from the Crafting tab (E / Bag) or at a crafting table."] },
  "a-build-100": { where: "Any world", howTo: ["Place any 100 blocks with right-click / Use — it adds up across visits."] },
  "a-trade-1": { where: "Survival — the village near spawn", howTo: ["Right-click a villager in the village and complete any one trade."] },
  "a-farm-10": { where: "Survival — your farm", howTo: ["Hoe dirt, plant seeds, wait for crops to ripen, then break 10 ripe crops."] },
  "a-win-3": { where: "Any minigame mode", howTo: ["Win any 3 minigame rounds or matches — Parkour, Spleef, Arena, Bed Wars, Egg Wars, Bridge Duels or Sky Islands."] },
  "a-fish-5": { where: "Survival — beside water", howTo: ["Craft a fishing rod, cast toward water with right-click, and reel in when it bites. Catch 5 in total."] },
};

/** Does an activity event count toward a quest/achievement definition? */
export function activityMatches(def: { kind: string; targetId?: string }, kind: string, id: string): boolean {
  if (def.kind !== kind) return false;
  if (!def.targetId) return true;
  if (def.targetId.startsWith("_")) return id.endsWith(def.targetId);
  return id === def.targetId;
}
