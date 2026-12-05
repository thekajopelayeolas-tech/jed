// Survival guide: the step-by-step path from punching your first tree to
// iron gear. Each step completes when the player has ever held one of its
// `doneIds` (the engine reports everything the player has ever picked up
// or crafted as `everHad`), so crafting something and then using it up —
// or placing it in the world — still counts.

export interface SurvivalStep {
  id: string;
  title: string;
  /** Short "do this" line shown in the compact step banner. */
  short: string;
  /** Full step-by-step instructions for this step. */
  how: string[];
  /** The step is done once any of these item/block ids has ever been held. */
  doneIds: string[];
}

const LOGS = ["oak_log", "birch_log", "spruce_log", "dark_oak_log", "jungle_log"];
const PLANKS = ["oak_planks", "birch_planks", "spruce_planks", "dark_oak_planks", "jungle_planks"];
const BEDS = ["bed_red", "bed_green", "bed_blue", "bed_yellow", "bed_white"];
const FOODS = ["bread", "cooked_beef", "cooked_pork", "cooked_chicken", "cooked_mutton", "cooked_fish", "baked_potato", "apple", "carrot", "cake", "cookies", "stew", "pumpkin_pie", "golden_carrot", "melon_slice"];

export const SURVIVAL_STEPS: SurvivalStep[] = [
  {
    id: "log", title: "Punch a tree", short: "Punch a tree trunk until you get a log.",
    how: ["Find any tree.", "Aim at its trunk and hold left-click (or hold Mine on touch) — your hand is fine for wood.", "Pick up the log that drops."],
    doneIds: LOGS,
  },
  {
    id: "planks", title: "Make planks", short: "Turn 1 log into 4 planks in the Crafting tab.",
    how: ["Press E (or tap Bag) and open the Crafting tab.", "Find the planks recipe and tap Craft — 1 log makes 4 planks.", "Planks are the base material for almost everything else."],
    doneIds: PLANKS,
  },
  {
    id: "sticks", title: "Make sticks", short: "Craft sticks from 2 planks.",
    how: ["In the Crafting tab, craft sticks: 2 planks make 4 sticks.", "Sticks are the handles for every pickaxe, axe, sword and torch."],
    doneIds: ["stick"],
  },
  {
    id: "table", title: "Build a crafting table", short: "Craft a crafting table from 4 planks.",
    how: ["In the Crafting tab, craft a Crafting Table from 4 planks.", "Place it with right-click (or Use).", "Right-click the table any time to open the full recipe list — tools, furnaces and more live there."],
    doneIds: ["crafting_table"],
  },
  {
    id: "woodpick", title: "Craft a wooden pickaxe", short: "At the table: 3 planks + 2 sticks = Wooden Pickaxe.",
    how: ["Right-click your crafting table.", "Craft a Wooden Pickaxe: 3 planks + 2 sticks.", "Put it in your hotbar and select it — stone and ores will NOT drop anything without the right pickaxe."],
    doneIds: ["wooden_pickaxe"],
  },
  {
    id: "stone", title: "Mine stone", short: "Mine stone with your wooden pickaxe to get cobblestone.",
    how: ["Hold your Wooden Pickaxe and aim at grey stone (hillsides and underground are full of it).", "Hold left-click until it breaks — it drops cobblestone.", "No pickaxe = very slow and NO drop. Wooden Pickaxe is the minimum for stone, cobblestone and coal."],
    doneIds: ["cobblestone"],
  },
  {
    id: "stonepick", title: "Upgrade to stone tools", short: "Craft a Stone Pickaxe: 3 cobblestone + 2 sticks.",
    how: ["Back at the crafting table, craft a Stone Pickaxe from 3 cobblestone + 2 sticks.", "Stone tools are faster and tougher than wooden ones.", "A Stone Pickaxe unlocks iron, copper and lapis ores — a wooden one gets no drop from them."],
    doneIds: ["stone_pickaxe"],
  },
  {
    id: "shelter", title: "Build a shelter before night", short: "Wall yourself a safe room with a door before dark.",
    how: ["Monsters come out at night — you need walls before the sun sets.", "Place blocks (dirt, planks or cobblestone) into a small room with a roof.", "Craft a door (6 planks at the table) and put it in the doorway, or block the entrance with blocks.", "Stay inside at night, or sleep through it once you have a bed (step 11)."],
    doneIds: ["door"],
  },
  {
    id: "torch", title: "Light it up with torches", short: "Craft torches: 1 coal + 1 stick = 4 torches.",
    how: ["Mine coal ore with your pickaxe (black speckles in stone) to get coal.", "Craft torches in the Crafting tab: 1 coal + 1 stick makes 4.", "Place torches in and around your shelter — light keeps the night much safer and helps you see."],
    doneIds: ["torch"],
  },
  {
    id: "food", title: "Find food", short: "Keep food in your hotbar and eat when the hunger bar drops.",
    how: ["Your hunger bar drains as you play; an empty bar stops you healing.", "Easy food: pick apples from leaves, harvest wheat into bread, or cook raw meat in a furnace.", "Hold food in your hand and right-click (or tap Use) to eat."],
    doneIds: FOODS,
  },
  {
    id: "bed", title: "Craft a bed and sleep", short: "Craft a bed (3 wool + 3 planks) and sleep through the night.",
    how: ["Get wool: shear or defeat sheep, or craft it from string.", "At the crafting table, craft a bed from 3 wool + 3 planks and place it in your shelter.", "At night, right-click the bed to sleep straight to morning — it also sets your spawn point."],
    doneIds: BEDS,
  },
  {
    id: "furnace", title: "Build a furnace", short: "Craft a furnace from 8 cobblestone.",
    how: ["At the crafting table, craft a Furnace from 8 cobblestone and place it.", "Right-click it: put raw ore or raw food in the Input slot and coal in the Fuel slot.", "Collect the finished item from the Output slot — collecting smelted items also earns XP."],
    doneIds: ["furnace"],
  },
  {
    id: "iron", title: "Smelt iron", short: "Mine iron ore (Stone Pickaxe+) and smelt it into iron ingots.",
    how: ["Dig underground with a Stone Pickaxe or better and look for pale-pink speckled iron ore — a wooden pickaxe gets NO drop from it.", "Smelt raw iron in your furnace with coal to make iron ingots."],
    doneIds: ["iron_ingot"],
  },
  {
    id: "ironpick", title: "Craft an iron pickaxe — then hunt diamonds", short: "3 iron ingots + 2 sticks = Iron Pickaxe, the key to diamond, gold, redstone and emerald.",
    how: ["At the crafting table, craft an Iron Pickaxe from 3 iron ingots + 2 sticks.", "Iron tier unlocks gold, diamond, redstone and emerald ores — weaker pickaxes break them with NO drop.", "Only a Diamond Pickaxe can mine obsidian. You're geared up — the deep caves are yours!"],
    doneIds: ["iron_pickaxe"],
  },
];

/** Index of the first unfinished step (== SURVIVAL_STEPS.length when done). */
export function currentStepIndex(everHad: ReadonlySet<string>): number {
  const idx = SURVIVAL_STEPS.findIndex((s) => !s.doneIds.some((id) => everHad.has(id)));
  return idx === -1 ? SURVIVAL_STEPS.length : idx;
}
