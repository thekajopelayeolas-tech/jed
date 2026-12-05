// Voxelcraft block + item catalogue.
// Built from the project's items.txt / all_items.txt lists, with every
// Nether-linked entry excluded by design: no portal, no obsidian portal
// frame, no glowstone, soul sand, netherrack/brick, blaze, wither, magma,
// quartz, crimson or warped content exists anywhere in this file.

export interface BlockDef {
  id: string;
  name: string;
  /** tile keys: [top, side, bottom] — bottom defaults to side */
  tiles: [string, string, string?];
  hardness: number; // seconds to mine by hand; Infinity = unbreakable
  drop?: string; // item id dropped when mined (defaults to the block id)
  tool?: "pickaxe" | "axe" | "shovel" | "shears";
  minTier?: number; // tool tier needed for the drop (0 wood,1 stone,2 iron,3 diamond)
  solid: boolean;
  liquid?: boolean;
  iconColor: string;
  category: "Blocks" | "Nature" | "Building";
}

export interface ItemDef {
  id: string;
  name: string;
  tile: string; // icon tile drawn in the atlas
  iconColor: string;
  category: "Tools" | "Gear" | "Food" | "Misc";
  kind?: "sword" | "pickaxe" | "axe" | "shovel" | "hoe" | "bow" | "crossbow" | "trident" | "gun" | "food" | "armour" | "shears";
  tier?: number;
  damage?: number;
  armour?: number; // damage reduction points when worn (auto-applied while in inventory kit)
  food?: number; // hunger restored
  heal?: number; // health restored
}

const B = (
  id: string,
  name: string,
  tiles: [string, string, string?],
  opts: Partial<BlockDef> & { iconColor: string },
): BlockDef => ({
  id,
  name,
  tiles,
  hardness: opts.hardness ?? 0.6,
  drop: opts.drop,
  tool: opts.tool,
  minTier: opts.minTier,
  solid: opts.solid ?? true,
  liquid: opts.liquid,
  iconColor: opts.iconColor,
  category: opts.category ?? "Blocks",
});

export const BLOCKS: BlockDef[] = [
  B("grass", "Grass Block", ["grass_top", "grass_side", "dirt"], { hardness: 0.45, tool: "shovel", iconColor: "#58b02c", category: "Nature" }),
  B("dirt", "Dirt", ["dirt", "dirt"], { hardness: 0.4, tool: "shovel", iconColor: "#8a5a2b", category: "Nature" }),
  B("stone", "Stone", ["stone", "stone"], { hardness: 1.4, tool: "pickaxe", minTier: 0, drop: "cobblestone", iconColor: "#7d7d7d" }),
  B("cobblestone", "Cobblestone", ["cobble", "cobble"], { hardness: 1.6, tool: "pickaxe", minTier: 0, iconColor: "#6f6f6f" }),
  B("obsidian", "Obsidian", ["bedrock", "bedrock"], { hardness: 8.0, tool: "pickaxe", minTier: 3, iconColor: "#2b1b3d" }),
  B("stone_bricks", "Stone Bricks", ["stone_bricks", "stone_bricks"], { hardness: 1.6, tool: "pickaxe", iconColor: "#757575", category: "Building" }),
  B("polished_stone", "Polished Stone", ["polished", "polished"], { hardness: 1.5, tool: "pickaxe", iconColor: "#9a9a9a", category: "Building" }),
  B("bricks", "Bricks", ["bricks", "bricks"], { hardness: 1.6, tool: "pickaxe", iconColor: "#96543f", category: "Building" }),
  B("concrete", "Concrete", ["concrete", "concrete"], { hardness: 1.4, tool: "pickaxe", iconColor: "#c9c9c9", category: "Building" }),
  B("sand", "Sand", ["sand", "sand"], { hardness: 0.4, tool: "shovel", iconColor: "#e3d9a3", category: "Nature" }),
  B("bedrock", "Bedrock", ["bedrock", "bedrock"], { hardness: Infinity, iconColor: "#3a3a3a" }),
  B("glass", "Glass", ["glass", "glass"], { hardness: 0.25, drop: "", iconColor: "#cfeef5", category: "Building" }),
  B("water", "Water", ["water", "water"], { hardness: Infinity, solid: false, liquid: true, iconColor: "#3f76e4", category: "Nature" }),
  B("snow", "Snow Block", ["snow", "snow"], { hardness: 0.3, tool: "shovel", iconColor: "#f4fbfb", category: "Nature" }),
  // Wood families
  B("oak_log", "Oak Log", ["log_top", "oak_log", "log_top"], { hardness: 1.1, tool: "axe", iconColor: "#6b4f2a", category: "Nature" }),
  B("oak_planks", "Oak Planks", ["oak_planks", "oak_planks"], { hardness: 1.1, tool: "axe", iconColor: "#a07c48", category: "Building" }),
  B("oak_leaves", "Oak Leaves", ["leaves", "leaves"], { hardness: 0.15, tool: "shears", drop: "", iconColor: "#3e7d24", category: "Nature" }),
  B("birch_log", "Birch Log", ["log_top", "birch_log", "log_top"], { hardness: 1.1, tool: "axe", iconColor: "#d8d3bd", category: "Nature" }),
  B("birch_planks", "Birch Planks", ["birch_planks", "birch_planks"], { hardness: 1.1, tool: "axe", iconColor: "#c8b98a", category: "Building" }),
  B("birch_leaves", "Birch Leaves", ["birch_leaves", "birch_leaves"], { hardness: 0.15, tool: "shears", drop: "", iconColor: "#5d9440", category: "Nature" }),
  B("spruce_log", "Spruce Log", ["log_top", "spruce_log", "log_top"], { hardness: 1.1, tool: "axe", iconColor: "#4a3820", category: "Nature" }),
  B("spruce_planks", "Spruce Planks", ["spruce_planks", "spruce_planks"], { hardness: 1.1, tool: "axe", iconColor: "#6e5133", category: "Building" }),
  B("spruce_leaves", "Spruce Leaves", ["spruce_leaves", "spruce_leaves"], { hardness: 0.15, tool: "shears", drop: "", iconColor: "#2c5c2e", category: "Nature" }),
  B("dark_oak_log", "Dark Oak Log", ["log_top", "dark_oak_log", "log_top"], { hardness: 1.1, tool: "axe", iconColor: "#3d2c17", category: "Nature" }),
  B("dark_oak_planks", "Dark Oak Planks", ["dark_oak_planks", "dark_oak_planks"], { hardness: 1.1, tool: "axe", iconColor: "#4f3a20", category: "Building" }),
  B("dark_oak_leaves", "Dark Oak Leaves", ["dark_oak_leaves", "dark_oak_leaves"], { hardness: 0.15, tool: "shears", drop: "", iconColor: "#2f6423", category: "Nature" }),
  B("jungle_log", "Jungle Log", ["log_top", "jungle_log", "log_top"], { hardness: 1.1, tool: "axe", iconColor: "#5c4a26", category: "Nature" }),
  B("jungle_planks", "Jungle Planks", ["jungle_planks", "jungle_planks"], { hardness: 1.1, tool: "axe", iconColor: "#9c7a4a", category: "Building" }),
  B("jungle_leaves", "Jungle Leaves", ["jungle_leaves", "jungle_leaves"], { hardness: 0.15, tool: "shears", drop: "", iconColor: "#3f8f2f", category: "Nature" }),
  // Ores
  B("coal_ore", "Coal Ore", ["coal_ore", "coal_ore"], { hardness: 2.2, tool: "pickaxe", minTier: 0, drop: "coal", iconColor: "#4c4c4c" }),
  B("iron_ore", "Iron Ore", ["iron_ore", "iron_ore"], { hardness: 2.6, tool: "pickaxe", minTier: 1, drop: "raw_iron", iconColor: "#d8a58c" }),
  B("gold_ore", "Gold Ore", ["gold_ore", "gold_ore"], { hardness: 2.6, tool: "pickaxe", minTier: 2, drop: "raw_gold", iconColor: "#f5d13d" }),
  B("diamond_ore", "Diamond Ore", ["diamond_ore", "diamond_ore"], { hardness: 3.0, tool: "pickaxe", minTier: 2, drop: "diamond", iconColor: "#5fe8dd" }),
  B("emerald_ore", "Emerald Ore", ["emerald_ore", "emerald_ore"], { hardness: 3.0, tool: "pickaxe", minTier: 2, drop: "emerald", iconColor: "#37d95f" }),
  B("rainbow_ore", "Rainbow Ore", ["rainbow_ore", "rainbow_ore"], { hardness: 3.2, tool: "pickaxe", minTier: 3, drop: "rainbow_gem", iconColor: "#e86fd0" }),
  B("lapis_ore", "Lapis Lazuli Ore", ["lapis_ore", "lapis_ore"], { hardness: 2.6, tool: "pickaxe", minTier: 1, drop: "lapis", iconColor: "#2b4fc0" }),
  B("redstone_ore", "Redstone Ore", ["redstone_ore", "redstone_ore"], { hardness: 2.6, tool: "pickaxe", minTier: 2, drop: "redstone_dust", iconColor: "#e03232" }),
  B("lapis_block", "Block of Lapis Lazuli", ["lapis_block", "lapis_block"], { hardness: 2.6, tool: "pickaxe", minTier: 1, iconColor: "#2b4fc0", category: "Building" }),
  // Functional + decor
  B("crafting_table", "Crafting Table", ["craft_top", "craft_side", "oak_planks"], { hardness: 1.1, tool: "axe", iconColor: "#a07c48", category: "Building" }),
  B("furnace", "Furnace", ["furnace_top", "furnace_side", "stone"], { hardness: 2.4, tool: "pickaxe", iconColor: "#6a6a6a", category: "Building" }),
  B("chest", "Chest", ["chest_top", "chest_side", "chest_side"], { hardness: 1.1, tool: "axe", iconColor: "#9a742f", category: "Building" }),
  B("door", "Wooden Door", ["door", "door"], { hardness: 0.9, tool: "axe", iconColor: "#7d5c30", category: "Building" }),
  B("torch", "Torch Block", ["torch", "torch"], { hardness: 0.1, iconColor: "#ffb63d", category: "Building" }),
  B("wool_white", "White Wool", ["wool_white", "wool_white"], { hardness: 0.5, tool: "shears", iconColor: "#f2f2f2", category: "Building" }),
  B("wool_red", "Red Wool", ["wool_red", "wool_red"], { hardness: 0.5, tool: "shears", iconColor: "#c02727", category: "Building" }),
  B("wool_yellow", "Yellow Wool", ["wool_yellow", "wool_yellow"], { hardness: 0.5, tool: "shears", iconColor: "#f2c230", category: "Building" }),
  B("wool_blue", "Blue Wool", ["wool_blue", "wool_blue"], { hardness: 0.5, tool: "shears", iconColor: "#2b4fc0", category: "Building" }),
  B("wool_green", "Green Wool", ["wool_green", "wool_green"], { hardness: 0.5, tool: "shears", iconColor: "#37b95f", category: "Building" }),
  B("bed_red", "Red Bed", ["bed_red", "bed_red"], { hardness: 0.4, iconColor: "#c02727", category: "Building" }),
  B("bed_green", "Green Bed", ["bed_green", "bed_green"], { hardness: 0.4, iconColor: "#37b95f", category: "Building" }),
  B("bed_blue", "Blue Bed", ["bed_blue", "bed_blue"], { hardness: 0.4, iconColor: "#2b4fc0", category: "Building" }),
  B("bed_yellow", "Yellow Bed", ["bed_yellow", "bed_yellow"], { hardness: 0.4, iconColor: "#f2c230", category: "Building" }),
  B("bed_white", "White Bed", ["bed_white", "bed_white"], { hardness: 0.4, iconColor: "#f2f2f2", category: "Building" }),
  B("wood_slab", "Wood Slab", ["oak_planks", "slab_side", "oak_planks"], { hardness: 1.0, tool: "axe", iconColor: "#a07c48", category: "Building" }),
  B("stone_slab", "Stone Slab", ["polished", "slab_stone", "polished"], { hardness: 1.4, tool: "pickaxe", iconColor: "#9a9a9a", category: "Building" }),
  B("brick_slab", "Brick Slab", ["bricks", "slab_brick", "bricks"], { hardness: 1.4, tool: "pickaxe", iconColor: "#96543f", category: "Building" }),
  B("wood_stairs", "Wood Stairs", ["oak_planks", "stairs_wood", "oak_planks"], { hardness: 1.0, tool: "axe", iconColor: "#a07c48", category: "Building" }),
  B("stone_stairs", "Stone Stairs", ["stone", "stairs_stone", "stone"], { hardness: 1.4, tool: "pickaxe", iconColor: "#7d7d7d", category: "Building" }),
  B("brick_stairs", "Brick Stairs", ["bricks", "stairs_brick", "bricks"], { hardness: 1.4, tool: "pickaxe", iconColor: "#96543f", category: "Building" }),
  B("flower_red", "Red Flower", ["flower_red", "flower_red"], { hardness: 0.05, iconColor: "#d42b2b", category: "Nature" }),
  B("flower_yellow", "Yellow Flower", ["flower_yellow", "flower_yellow"], { hardness: 0.05, iconColor: "#f2d13d", category: "Nature" }),
  B("flower_blue", "Blue Flower", ["flower_blue", "flower_blue"], { hardness: 0.05, iconColor: "#3d6fd4", category: "Nature" }),
  B("flower_white", "White Flower", ["flower_white", "flower_white"], { hardness: 0.05, iconColor: "#f5f5f5", category: "Nature" }),
  B("bamboo", "Bamboo", ["bamboo", "bamboo"], { hardness: 0.3, iconColor: "#7fae3f", category: "Nature" }),
  B("farmland", "Farmland", ["farmland", "dirt", "dirt"], { hardness: 0.4, tool: "shovel", drop: "dirt", iconColor: "#5e4020", category: "Nature" }),
  B("wheat_crop", "Wheat Crop", ["wheat_crop", "wheat_crop"], { hardness: 0.05, drop: "wheat", iconColor: "#d9b23d", category: "Nature" }),
  B("hay_bale", "Hay Bale", ["hay_top", "hay_side", "hay_top"], { hardness: 0.5, iconColor: "#c9a227", category: "Nature" }),
  B("diamond_block", "Block of Diamond", ["diamond_block", "diamond_block"], { hardness: 3.0, tool: "pickaxe", minTier: 2, iconColor: "#5fe8dd", category: "Building" }),
  B("gold_block", "Block of Gold", ["gold_block", "gold_block"], { hardness: 2.6, tool: "pickaxe", minTier: 2, iconColor: "#f5d13d", category: "Building" }),
  B("gravel", "Gravel", ["gravel", "gravel"], { hardness: 0.4, tool: "shovel", iconColor: "#8a8378", category: "Nature" }),
  B("emerald_block", "Block of Emerald", ["emerald_block", "emerald_block"], { hardness: 3.0, tool: "pickaxe", minTier: 2, iconColor: "#37d95f", category: "Building" }),
  B("dragon_egg", "Dragon Egg", ["egg", "egg"], { hardness: 1.2, iconColor: "#2b1b3d", category: "Blocks" }),
  // Farming, building shapes and redstone (all overworld, all functional)
  B("bookshelf", "Bookshelf", ["oak_planks", "bookshelf", "oak_planks"], { hardness: 1.1, tool: "axe", iconColor: "#7d5c30", category: "Building" }),
  B("enchanting_table", "Enchanting Table", ["enchant_top", "enchant_side", "enchant_side"], { hardness: 2.6, tool: "pickaxe", iconColor: "#5b2d8e", category: "Building" }),
  B("oak_sapling", "Oak Sapling", ["sprite_sapling", "sprite_sapling"], { hardness: 0.05, iconColor: "#4c8a2e", category: "Nature" }),
  B("crop_0", "Wheat Crop (sprouts)", ["sprite_wheat_0", "sprite_wheat_0"], { hardness: 0.05, drop: "wheat_seeds", iconColor: "#7fae3f", category: "Nature" }),
  B("crop_1", "Wheat Crop (growing)", ["sprite_wheat_1", "sprite_wheat_1"], { hardness: 0.05, drop: "wheat_seeds", iconColor: "#9ab84a", category: "Nature" }),
  B("crop_2", "Wheat Crop (tall)", ["sprite_wheat_2", "sprite_wheat_2"], { hardness: 0.05, drop: "wheat_seeds", iconColor: "#c2b04a", category: "Nature" }),
  B("crop_3", "Wheat Crop (ripe)", ["sprite_wheat_3", "sprite_wheat_3"], { hardness: 0.05, drop: "wheat", iconColor: "#d9b23d", category: "Nature" }),
  B("oak_fence", "Oak Fence", ["oak_planks", "oak_planks"], { hardness: 1.1, tool: "axe", iconColor: "#a07c48", category: "Building" }),
  B("fence_gate", "Fence Gate", ["oak_planks", "oak_planks"], { hardness: 1.1, tool: "axe", iconColor: "#a07c48", category: "Building" }),
  B("trapdoor", "Wooden Trapdoor", ["trapdoor", "trapdoor"], { hardness: 0.9, tool: "axe", iconColor: "#7d5c30", category: "Building" }),
  B("ladder", "Ladder", ["ladder", "ladder"], { hardness: 0.4, tool: "axe", iconColor: "#8a5a2b", category: "Building" }),
  B("redstone_dust", "Redstone Dust", ["dust", "dust"], { hardness: 0.1, solid: false, iconColor: "#e03232", category: "Building" }),
  B("redstone_torch", "Redstone Torch", ["rs_torch", "rs_torch"], { hardness: 0.1, solid: false, iconColor: "#e03232", category: "Building" }),
  B("lever", "Lever", ["lever", "lever"], { hardness: 0.3, solid: false, iconColor: "#8a8a8a", category: "Building" }),
  B("lever_on", "Lever (on)", ["lever_on", "lever_on"], { hardness: 0.3, solid: false, drop: "lever", iconColor: "#e03232", category: "Building" }),
  B("redstone_lamp", "Redstone Lamp", ["lamp", "lamp"], { hardness: 0.6, iconColor: "#a05a2a", category: "Building" }),
  B("redstone_lamp_on", "Redstone Lamp (lit)", ["lamp_on", "lamp_on"], { hardness: 0.6, drop: "redstone_lamp", iconColor: "#ffd76a", category: "Building" }),
  B("piston", "Piston", ["piston_top", "piston_side", "piston_side"], { hardness: 1.2, tool: "pickaxe", iconColor: "#8a8a8a", category: "Building" }),
  B("piston_head", "Piston Head", ["piston_top", "piston_side", "piston_side"], { hardness: 1.2, drop: "", iconColor: "#a07c48", category: "Building" }),
  B("tnt", "TNT", ["tnt_top", "tnt_side", "tnt_top"], { hardness: 0.3, iconColor: "#d84a4a", category: "Building" }),
  // Workstations, storage and copper (all overworld)
  B("barrel", "Barrel", ["barrel_top", "barrel_side", "barrel_top"], { hardness: 1.1, tool: "axe", iconColor: "#7d5c30", category: "Building" }),
  B("blast_furnace", "Blast Furnace", ["blast_top", "blast_side", "stone"], { hardness: 2.4, tool: "pickaxe", iconColor: "#5a5a5a", category: "Building" }),
  B("smoker", "Smoker", ["smoker_top", "smoker_side", "oak_log"], { hardness: 1.4, tool: "axe", iconColor: "#6e5133", category: "Building" }),
  B("stonecutter", "Stonecutter", ["cutter_top", "cutter_side", "stone"], { hardness: 2.0, tool: "pickaxe", iconColor: "#8a8a8a", category: "Building" }),
  B("anvil", "Anvil", ["anvil_top", "anvil_side", "anvil_side"], { hardness: 3.0, tool: "pickaxe", minTier: 1, iconColor: "#4a4a4a", category: "Building" }),
  B("grindstone", "Grindstone", ["grind_top", "grind_side", "grind_side"], { hardness: 1.6, tool: "pickaxe", iconColor: "#9a9a9a", category: "Building" }),
  B("composter", "Composter", ["compost_top", "compost_side", "compost_side"], { hardness: 0.8, tool: "axe", iconColor: "#6e5133", category: "Building" }),
  B("copper_ore", "Copper Ore", ["copper_ore", "copper_ore"], { hardness: 2.4, tool: "pickaxe", minTier: 1, drop: "raw_copper", iconColor: "#e07a4a" }),
  B("copper_block", "Block of Copper", ["copper_block", "copper_block"], { hardness: 2.4, tool: "pickaxe", minTier: 1, iconColor: "#e07a4a", category: "Building" }),
  B("iron_bars", "Iron Bars", ["iron_bars", "iron_bars"], { hardness: 3.0, tool: "pickaxe", minTier: 1, iconColor: "#c9c9c9", category: "Building" }),
  // Redstone expansion: sources, repeaters, machines
  B("stone_button", "Stone Button", ["button", "button"], { hardness: 0.3, solid: false, iconColor: "#8a8a8a", category: "Building" }),
  B("stone_button_on", "Stone Button (pressed)", ["button_on", "button_on"], { hardness: 0.3, solid: false, drop: "stone_button", iconColor: "#e03232", category: "Building" }),
  B("pressure_plate", "Stone Pressure Plate", ["plate", "plate"], { hardness: 0.3, solid: false, iconColor: "#9a9a9a", category: "Building" }),
  B("pressure_plate_on", "Stone Pressure Plate (pressed)", ["plate_on", "plate_on"], { hardness: 0.3, solid: false, drop: "pressure_plate", iconColor: "#e03232", category: "Building" }),
  B("repeater", "Redstone Repeater", ["repeater", "repeater"], { hardness: 0.2, solid: false, iconColor: "#b04a4a", category: "Building" }),
  B("repeater_on", "Redstone Repeater (on)", ["repeater_on", "repeater_on"], { hardness: 0.2, solid: false, drop: "repeater", iconColor: "#ff5a4a", category: "Building" }),
  B("comparator", "Redstone Comparator", ["comparator", "comparator"], { hardness: 0.2, solid: false, iconColor: "#c9c9c9", category: "Building" }),
  B("observer", "Observer", ["observer_side", "observer_side", "observer_side"], { hardness: 2.0, tool: "pickaxe", iconColor: "#6a6a6a", category: "Building" }),
  B("observer_on", "Observer (firing)", ["observer_on", "observer_on", "observer_on"], { hardness: 2.0, tool: "pickaxe", drop: "observer", iconColor: "#ff5a4a", category: "Building" }),
  B("sticky_piston", "Sticky Piston", ["sticky_top", "sticky_side", "sticky_side"], { hardness: 1.2, tool: "pickaxe", iconColor: "#6a9a4a", category: "Building" }),
  B("dispenser", "Dispenser", ["dispenser_top", "dispenser_side", "dispenser_side"], { hardness: 2.0, tool: "pickaxe", iconColor: "#6a6a6a", category: "Building" }),
  B("dropper", "Dropper", ["dropper_top", "dropper_side", "dropper_side"], { hardness: 2.0, tool: "pickaxe", iconColor: "#7a7a7a", category: "Building" }),
  B("hopper", "Hopper", ["hopper_top", "hopper_side", "hopper_side"], { hardness: 2.0, tool: "pickaxe", minTier: 1, iconColor: "#5a5a5a", category: "Building" }),
  B("note_block", "Note Block", ["note_top", "note_side", "note_side"], { hardness: 1.0, tool: "axe", iconColor: "#6e4520", category: "Building" }),
  // Rails (minecarts run on these)
  B("rail", "Rail", ["rail", "rail"], { hardness: 0.5, solid: false, iconColor: "#8a8a8a", category: "Building" }),
  B("powered_rail", "Powered Rail", ["praill", "praill"], { hardness: 0.5, solid: false, iconColor: "#d8a028", category: "Building" }),
  // Farming expansion: crops, stems, fruit, cane and cactus
  B("carrot_crop_0", "Carrots (sprouts)", ["sprite_carrot_0", "sprite_carrot_0"], { hardness: 0.05, drop: "carrot", iconColor: "#e07a2a", category: "Nature" }),
  B("carrot_crop_1", "Carrots (growing)", ["sprite_carrot_1", "sprite_carrot_1"], { hardness: 0.05, drop: "carrot", iconColor: "#e07a2a", category: "Nature" }),
  B("carrot_crop_2", "Carrots (leafy)", ["sprite_carrot_2", "sprite_carrot_2"], { hardness: 0.05, drop: "carrot", iconColor: "#e07a2a", category: "Nature" }),
  B("carrot_crop_3", "Carrots (ripe)", ["sprite_carrot_3", "sprite_carrot_3"], { hardness: 0.05, drop: "carrot", iconColor: "#e07a2a", category: "Nature" }),
  B("potato_crop_0", "Potatoes (sprouts)", ["sprite_potato_0", "sprite_potato_0"], { hardness: 0.05, drop: "potato", iconColor: "#c9a86a", category: "Nature" }),
  B("potato_crop_1", "Potatoes (growing)", ["sprite_potato_1", "sprite_potato_1"], { hardness: 0.05, drop: "potato", iconColor: "#c9a86a", category: "Nature" }),
  B("potato_crop_2", "Potatoes (leafy)", ["sprite_potato_2", "sprite_potato_2"], { hardness: 0.05, drop: "potato", iconColor: "#c9a86a", category: "Nature" }),
  B("potato_crop_3", "Potatoes (ripe)", ["sprite_potato_3", "sprite_potato_3"], { hardness: 0.05, drop: "potato", iconColor: "#c9a86a", category: "Nature" }),
  B("beet_crop_0", "Beetroots (sprouts)", ["sprite_beet_0", "sprite_beet_0"], { hardness: 0.05, drop: "beetroot_seeds", iconColor: "#a02848", category: "Nature" }),
  B("beet_crop_1", "Beetroots (growing)", ["sprite_beet_1", "sprite_beet_1"], { hardness: 0.05, drop: "beetroot_seeds", iconColor: "#a02848", category: "Nature" }),
  B("beet_crop_2", "Beetroots (leafy)", ["sprite_beet_2", "sprite_beet_2"], { hardness: 0.05, drop: "beetroot_seeds", iconColor: "#a02848", category: "Nature" }),
  B("beet_crop_3", "Beetroots (ripe)", ["sprite_beet_3", "sprite_beet_3"], { hardness: 0.05, drop: "beetroot", iconColor: "#a02848", category: "Nature" }),
  B("melon_stem_0", "Melon Stem (sprout)", ["sprite_stem_0", "sprite_stem_0"], { hardness: 0.05, drop: "melon_seeds", iconColor: "#7fae3f", category: "Nature" }),
  B("melon_stem_1", "Melon Stem (growing)", ["sprite_stem_1", "sprite_stem_1"], { hardness: 0.05, drop: "melon_seeds", iconColor: "#7fae3f", category: "Nature" }),
  B("melon_stem_2", "Melon Stem (fruiting)", ["sprite_stem_2", "sprite_stem_2"], { hardness: 0.05, drop: "melon_seeds", iconColor: "#7fae3f", category: "Nature" }),
  B("pumpkin_stem_0", "Pumpkin Stem (sprout)", ["sprite_stem_0", "sprite_stem_0"], { hardness: 0.05, drop: "pumpkin_seeds", iconColor: "#c97a2e", category: "Nature" }),
  B("pumpkin_stem_1", "Pumpkin Stem (growing)", ["sprite_stem_1", "sprite_stem_1"], { hardness: 0.05, drop: "pumpkin_seeds", iconColor: "#c97a2e", category: "Nature" }),
  B("pumpkin_stem_2", "Pumpkin Stem (fruiting)", ["sprite_stem_2", "sprite_stem_2"], { hardness: 0.05, drop: "pumpkin_seeds", iconColor: "#c97a2e", category: "Nature" }),
  B("melon_block", "Melon", ["melon_top", "melon_side", "melon_top"], { hardness: 0.7, tool: "axe", drop: "melon_slice", iconColor: "#7ab648", category: "Nature" }),
  B("pumpkin", "Pumpkin", ["pumpkin_top", "pumpkin_side", "pumpkin_top"], { hardness: 0.7, tool: "axe", iconColor: "#d88a1e", category: "Nature" }),
  B("carved_pumpkin", "Carved Pumpkin", ["pumpkin_top", "pumpkin_face", "pumpkin_top"], { hardness: 0.7, tool: "axe", iconColor: "#d88a1e", category: "Building" }),
  B("jack_o_lantern", "Jack o'Lantern", ["pumpkin_top", "jack_face", "pumpkin_top"], { hardness: 0.7, tool: "axe", iconColor: "#ffb63d", category: "Building" }),
  B("sugar_cane", "Sugar Cane", ["sugar_cane", "sugar_cane"], { hardness: 0.1, iconColor: "#8ac96a", category: "Nature" }),
  B("cactus", "Cactus", ["cactus_top", "cactus_side", "cactus_top"], { hardness: 0.3, iconColor: "#2e7d32", category: "Nature" }),
  // ---- Built-in mod content blocks (usable when their mod is on) ----
  B("tin_ore", "Tin Ore", ["tin_ore", "tin_ore"], { hardness: 2.2, tool: "pickaxe", drop: "raw_tin", iconColor: "#c9d4d8" }),
  B("silver_ore", "Silver Ore", ["silver_ore", "silver_ore"], { hardness: 2.6, tool: "pickaxe", minTier: 1, drop: "raw_silver", iconColor: "#e8ecef" }),
  B("ruby_ore", "Ruby Ore", ["ruby_ore", "ruby_ore"], { hardness: 3.0, tool: "pickaxe", minTier: 2, drop: "ruby", iconColor: "#e02a4a" }),
  B("sapphire_ore", "Sapphire Ore", ["sapphire_ore", "sapphire_ore"], { hardness: 3.0, tool: "pickaxe", minTier: 2, drop: "sapphire", iconColor: "#2a5ae0" }),
  B("amethyst_ore", "Amethyst Ore", ["amethyst_ore", "amethyst_ore"], { hardness: 2.8, tool: "pickaxe", minTier: 1, drop: "amethyst", iconColor: "#a06ae0" }),
  B("titanium_ore", "Titanium Ore", ["titanium_ore", "titanium_ore"], { hardness: 3.4, tool: "pickaxe", minTier: 2, drop: "raw_titanium", iconColor: "#8a94a8" }),
  B("titanium_block", "Block of Titanium", ["titanium_block", "titanium_block"], { hardness: 3.4, tool: "pickaxe", minTier: 2, iconColor: "#8a94a8", category: "Building" }),
  B("tnt_big", "Big TNT", ["tntbig_top", "tntbig_side", "tntbig_top"], { hardness: 0.3, iconColor: "#b03030", category: "Building" }),
  B("tnt_fire", "Fire TNT", ["tntfire_top", "tntfire_side", "tntfire_top"], { hardness: 0.3, iconColor: "#e06a1e", category: "Building" }),
  B("tnt_water", "Water TNT", ["tntwater_top", "tntwater_side", "tntwater_top"], { hardness: 0.3, iconColor: "#2a7ae0", category: "Building" }),
  B("tnt_cluster", "Cluster TNT", ["tntcluster_top", "tntcluster_side", "tntcluster_top"], { hardness: 0.3, iconColor: "#7a4ae0", category: "Building" }),
  B("tnt_arrow", "Arrow TNT", ["tntarrow_top", "tntarrow_side", "tntarrow_top"], { hardness: 0.3, iconColor: "#4a7a2a", category: "Building" }),
  B("lucky_block", "Lucky Block", ["lucky", "lucky", "lucky"], { hardness: 0.4, iconColor: "#f5d13d", category: "Blocks" }),
  B("solar_panel", "Solar Panel", ["solar_top", "solar_side", "solar_side"], { hardness: 0.8, tool: "pickaxe", iconColor: "#2a4a8a", category: "Building" }),
  B("linked_chest", "Linked Chest", ["linked_top", "linked_side", "linked_side"], { hardness: 1.1, tool: "axe", iconColor: "#5a2d8e", category: "Building" }),
  B("ender_chest", "Ender Chest", ["ender_top", "ender_side", "ender_side"], { hardness: 2.2, tool: "pickaxe", minTier: 1, iconColor: "#1d1430", category: "Building" }),
  // Placeable cake: set a cake item down and eat it a slice at a time.
  // cake_block is the whole cake (6 slices); cake_block_N has N slices left.
  B("cake_block", "Cake", ["cake_top", "cake_side", "cake_top"], { hardness: 0.4, drop: "cake", iconColor: "#f2e3c8", category: "Building" }),
  B("cake_block_5", "Cake (5 slices)", ["cake_top", "cake_side", "cake_top"], { hardness: 0.4, drop: "", iconColor: "#f2e3c8", category: "Building" }),
  B("cake_block_4", "Cake (4 slices)", ["cake_top", "cake_side", "cake_top"], { hardness: 0.4, drop: "", iconColor: "#f2e3c8", category: "Building" }),
  B("cake_block_3", "Cake (3 slices)", ["cake_top", "cake_side", "cake_top"], { hardness: 0.4, drop: "", iconColor: "#f2e3c8", category: "Building" }),
  B("cake_block_2", "Cake (2 slices)", ["cake_top", "cake_side", "cake_top"], { hardness: 0.4, drop: "", iconColor: "#f2e3c8", category: "Building" }),
  B("cake_block_1", "Cake (1 slice)", ["cake_top", "cake_side", "cake_top"], { hardness: 0.4, drop: "", iconColor: "#f2e3c8", category: "Building" }),
  B("corn_crop_0", "Corn (sprouts)", ["sprite_corn_0", "sprite_corn_0"], { hardness: 0.05, drop: "corn", iconColor: "#f2c230", category: "Nature" }),
  B("corn_crop_1", "Corn (growing)", ["sprite_corn_1", "sprite_corn_1"], { hardness: 0.05, drop: "corn", iconColor: "#f2c230", category: "Nature" }),
  B("corn_crop_2", "Corn (tall)", ["sprite_corn_2", "sprite_corn_2"], { hardness: 0.05, drop: "corn", iconColor: "#f2c230", category: "Nature" }),
  B("corn_crop_3", "Corn (ripe)", ["sprite_corn_3", "sprite_corn_3"], { hardness: 0.05, drop: "corn", iconColor: "#f2c230", category: "Nature" }),
  // Carpets and snow layers: thin partial blocks (real shapes, no collision)
  B("carpet_white", "White Carpet", ["wool_white", "wool_white"], { hardness: 0.2, tool: "shears", solid: false, iconColor: "#f2f2f2", category: "Building" }),
  B("carpet_red", "Red Carpet", ["wool_red", "wool_red"], { hardness: 0.2, tool: "shears", solid: false, iconColor: "#c02727", category: "Building" }),
  B("carpet_blue", "Blue Carpet", ["wool_blue", "wool_blue"], { hardness: 0.2, tool: "shears", solid: false, iconColor: "#2b4fc0", category: "Building" }),
  B("carpet_green", "Green Carpet", ["wool_green", "wool_green"], { hardness: 0.2, tool: "shears", solid: false, iconColor: "#37b95f", category: "Building" }),
  B("carpet_yellow", "Yellow Carpet", ["wool_yellow", "wool_yellow"], { hardness: 0.2, tool: "shears", solid: false, iconColor: "#f2c230", category: "Building" }),
  B("snow_layer", "Snow Layer", ["snow", "snow"], { hardness: 0.2, tool: "shovel", solid: false, iconColor: "#f4fbfb", category: "Nature" }),
];

const I = (def: ItemDef): ItemDef => def;

export const ITEMS: ItemDef[] = [
  // Tools by tier
  I({ id: "wooden_pickaxe", name: "Wooden Pickaxe", tile: "pick_wood", iconColor: "#a07c48", category: "Tools", kind: "pickaxe", tier: 0, damage: 2 }),
  I({ id: "stone_pickaxe", name: "Stone Pickaxe", tile: "pick_stone", iconColor: "#7d7d7d", category: "Tools", kind: "pickaxe", tier: 1, damage: 3 }),
  I({ id: "iron_pickaxe", name: "Iron Pickaxe", tile: "pick_iron", iconColor: "#d8d8d8", category: "Tools", kind: "pickaxe", tier: 2, damage: 4 }),
  I({ id: "diamond_pickaxe", name: "Diamond Pickaxe", tile: "pick_diamond", iconColor: "#5fe8dd", category: "Tools", kind: "pickaxe", tier: 3, damage: 5 }),
  I({ id: "wooden_axe", name: "Wooden Axe", tile: "axe_wood", iconColor: "#a07c48", category: "Tools", kind: "axe", tier: 0, damage: 3 }),
  I({ id: "stone_axe", name: "Stone Axe", tile: "axe_stone", iconColor: "#7d7d7d", category: "Tools", kind: "axe", tier: 1, damage: 4 }),
  I({ id: "iron_axe", name: "Iron Axe", tile: "axe_iron", iconColor: "#d8d8d8", category: "Tools", kind: "axe", tier: 2, damage: 5 }),
  I({ id: "diamond_axe", name: "Diamond Axe", tile: "axe_diamond", iconColor: "#5fe8dd", category: "Tools", kind: "axe", tier: 3, damage: 6 }),
  I({ id: "wooden_sword", name: "Wooden Sword", tile: "sword_wood", iconColor: "#a07c48", category: "Tools", kind: "sword", tier: 0, damage: 4 }),
  I({ id: "stone_sword", name: "Stone Sword", tile: "sword_stone", iconColor: "#7d7d7d", category: "Tools", kind: "sword", tier: 1, damage: 5 }),
  I({ id: "iron_sword", name: "Iron Sword", tile: "sword_iron", iconColor: "#d8d8d8", category: "Tools", kind: "sword", tier: 2, damage: 6 }),
  I({ id: "diamond_sword", name: "Diamond Sword", tile: "sword_diamond", iconColor: "#5fe8dd", category: "Tools", kind: "sword", tier: 3, damage: 7 }),
  I({ id: "wooden_shovel", name: "Wooden Shovel", tile: "shovel_wood", iconColor: "#a07c48", category: "Tools", kind: "shovel", tier: 0, damage: 2 }),
  I({ id: "stone_shovel", name: "Stone Shovel", tile: "shovel_stone", iconColor: "#7d7d7d", category: "Tools", kind: "shovel", tier: 1, damage: 2 }),
  I({ id: "iron_shovel", name: "Iron Shovel", tile: "shovel_iron", iconColor: "#d8d8d8", category: "Tools", kind: "shovel", tier: 2, damage: 3 }),
  I({ id: "diamond_shovel", name: "Diamond Shovel", tile: "shovel_diamond", iconColor: "#5fe8dd", category: "Tools", kind: "shovel", tier: 3, damage: 4 }),
  I({ id: "wooden_hoe", name: "Wooden Hoe", tile: "hoe_wood", iconColor: "#a07c48", category: "Tools", kind: "hoe", tier: 0, damage: 1 }),
  I({ id: "stone_hoe", name: "Stone Hoe", tile: "hoe_stone", iconColor: "#7d7d7d", category: "Tools", kind: "hoe", tier: 1, damage: 1 }),
  I({ id: "iron_hoe", name: "Iron Hoe", tile: "hoe_iron", iconColor: "#d8d8d8", category: "Tools", kind: "hoe", tier: 2, damage: 2 }),
  I({ id: "shears", name: "Shears", tile: "shears", iconColor: "#c9c9c9", category: "Tools", kind: "shears", tier: 2 }),
  I({ id: "bow", name: "Bow", tile: "bow", iconColor: "#8a5a2b", category: "Tools", kind: "bow", damage: 6 }),
  I({ id: "shield", name: "Shield", tile: "shield", iconColor: "#7d5c30", category: "Gear", kind: "armour", armour: 2 }),
  // Armour sets (wood/leather-style, stone, iron, diamond, emerald, rainbow)
  ...(["wooden", "stone", "iron", "diamond", "emerald", "rainbow"] as const).flatMap((mat, mi) => {
    const label = mat[0]!.toUpperCase() + mat.slice(1);
    const colors: Record<string, string> = { wooden: "#a07c48", stone: "#7d7d7d", iron: "#d8d8d8", diamond: "#5fe8dd", emerald: "#37d95f", rainbow: "#e86fd0" };
    return (["helmet", "chestplate", "leggings", "boots"] as const).map((piece, pi) =>
      I({
        id: `${mat}_${piece === "chestplate" ? "chest" : piece === "leggings" ? "legs" : piece}`,
        name: `${label} ${piece[0]!.toUpperCase() + piece.slice(1)}`,
        tile: `${piece}_${mat}`,
        iconColor: colors[mat]!,
        category: "Gear",
        kind: "armour",
        armour: (mi + 1) * (pi === 1 ? 2 : 1),
      }),
    );
  }),
  // Food
  I({ id: "beef", name: "Raw Beef", tile: "food_beef", iconColor: "#b04a4a", category: "Food", kind: "food", food: 3 }),
  I({ id: "cooked_beef", name: "Cooked Beef", tile: "food_cooked_beef", iconColor: "#7d4a2d", category: "Food", kind: "food", food: 8, heal: 2 }),
  I({ id: "pork", name: "Raw Porkchop", tile: "food_pork", iconColor: "#e08a8a", category: "Food", kind: "food", food: 3 }),
  I({ id: "cooked_pork", name: "Cooked Porkchop", tile: "food_cooked_pork", iconColor: "#a05a3a", category: "Food", kind: "food", food: 8, heal: 2 }),
  I({ id: "chicken", name: "Raw Chicken", tile: "food_chicken", iconColor: "#e8c8b0", category: "Food", kind: "food", food: 2 }),
  I({ id: "cooked_chicken", name: "Cooked Chicken", tile: "food_cooked_chicken", iconColor: "#b57a3a", category: "Food", kind: "food", food: 6, heal: 1 }),
  I({ id: "mutton", name: "Raw Mutton", tile: "food_mutton", iconColor: "#c06a5a", category: "Food", kind: "food", food: 2 }),
  I({ id: "cooked_mutton", name: "Cooked Mutton", tile: "food_cooked_mutton", iconColor: "#8a4a30", category: "Food", kind: "food", food: 6, heal: 1 }),
  I({ id: "rabbit", name: "Raw Rabbit", tile: "food_rabbit", iconColor: "#d8a088", category: "Food", kind: "food", food: 3 }),
  I({ id: "cooked_rabbit", name: "Cooked Rabbit", tile: "food_cooked_rabbit", iconColor: "#9a6238", category: "Food", kind: "food", food: 5, heal: 1 }),
  I({ id: "fish", name: "Raw Fish", tile: "food_fish", iconColor: "#7aa8c9", category: "Food", kind: "food", food: 2 }),
  I({ id: "cooked_fish", name: "Cooked Fish", tile: "food_cooked_fish", iconColor: "#c98a4a", category: "Food", kind: "food", food: 5, heal: 1 }),
  I({ id: "bread", name: "Bread", tile: "food_bread", iconColor: "#d9a44d", category: "Food", kind: "food", food: 5, heal: 1 }),
  I({ id: "cake", name: "Cake", tile: "food_cake", iconColor: "#f2e3c8", category: "Food", kind: "food", food: 7, heal: 2 }),
  I({ id: "cookies", name: "Cookies", tile: "food_cookies", iconColor: "#b57a3a", category: "Food", kind: "food", food: 4 }),
  I({ id: "stew", name: "Rabbit Stew", tile: "food_stew", iconColor: "#a05a2a", category: "Food", kind: "food", food: 10, heal: 3 }),
  I({ id: "egg", name: "Egg", tile: "food_egg", iconColor: "#f5efdd", category: "Food", kind: "food", food: 1 }),
  // Materials & misc
  I({ id: "stick", name: "Stick", tile: "stick", iconColor: "#8a5a2b", category: "Misc" }),
  I({ id: "coal", name: "Coal", tile: "coal", iconColor: "#333333", category: "Misc" }),
  I({ id: "raw_iron", name: "Raw Iron", tile: "raw_iron", iconColor: "#d8a58c", category: "Misc" }),
  I({ id: "iron_ingot", name: "Iron Ingot", tile: "ingot_iron", iconColor: "#d8d8d8", category: "Misc" }),
  I({ id: "raw_gold", name: "Raw Gold", tile: "raw_gold", iconColor: "#f5d13d", category: "Misc" }),
  I({ id: "gold_ingot", name: "Gold Ingot", tile: "ingot_gold", iconColor: "#f5d13d", category: "Misc" }),
  I({ id: "diamond", name: "Diamond", tile: "gem_diamond", iconColor: "#5fe8dd", category: "Misc" }),
  I({ id: "emerald", name: "Emerald", tile: "gem_emerald", iconColor: "#37d95f", category: "Misc" }),
  I({ id: "rainbow_gem", name: "Rainbow Gem", tile: "gem_rainbow", iconColor: "#e86fd0", category: "Misc" }),
  I({ id: "lapis", name: "Lapis Lazuli", tile: "gem_lapis", iconColor: "#2b4fc0", category: "Misc" }),
  I({ id: "gunpowder", name: "Gunpowder", tile: "gunpowder", iconColor: "#5a5a5a", category: "Misc" }),
  I({ id: "book", name: "Book", tile: "book", iconColor: "#8a4a2a", category: "Misc" }),
  I({ id: "fishing_rod", name: "Fishing Rod", tile: "rod", iconColor: "#8a5a2b", category: "Tools" }),
  I({ id: "arrow", name: "Arrow", tile: "arrow", iconColor: "#c9c9c9", category: "Misc" }),
  I({ id: "bone", name: "Bone", tile: "bone", iconColor: "#efe9d8", category: "Misc" }),
  I({ id: "string", name: "String", tile: "string", iconColor: "#e8e8e8", category: "Misc" }),
  I({ id: "feather", name: "Feather", tile: "feather", iconColor: "#f5f5f5", category: "Misc" }),
  I({ id: "leather", name: "Leather", tile: "leather", iconColor: "#a05a30", category: "Misc" }),
  I({ id: "wheat", name: "Wheat", tile: "wheat", iconColor: "#d9b23d", category: "Misc" }),
  I({ id: "wheat_seeds", name: "Wheat Seeds", tile: "seeds", iconColor: "#7fae3f", category: "Misc" }),
  I({ id: "bucket", name: "Bucket", tile: "bucket", iconColor: "#c9c9c9", category: "Misc" }),
  I({ id: "water_bucket", name: "Water Bucket", tile: "bucket_water", iconColor: "#3f76e4", category: "Misc" }),
  I({ id: "boat", name: "Oak Boat", tile: "boat", iconColor: "#a07c48", category: "Misc" }),
  I({ id: "map", name: "Map", tile: "map", iconColor: "#e8dcb0", category: "Misc" }),
  I({ id: "mansion_map", name: "Mansion Map", tile: "map", iconColor: "#b0c8e8", category: "Misc" }),
  I({ id: "armour_stand", name: "Armour Stand", tile: "stand", iconColor: "#a07c48", category: "Misc" }),
  I({ id: "rotten_flesh", name: "Rotten Flesh", tile: "food_flesh", iconColor: "#7a7a3a", category: "Food", kind: "food", food: 2 }),
  // Golden tier: very fast, very fragile (Minecraft rules)
  I({ id: "golden_pickaxe", name: "Golden Pickaxe", tile: "pick_gold", iconColor: "#f5d13d", category: "Tools", kind: "pickaxe", tier: 2, damage: 2 }),
  I({ id: "golden_axe", name: "Golden Axe", tile: "axe_gold", iconColor: "#f5d13d", category: "Tools", kind: "axe", tier: 2, damage: 3 }),
  I({ id: "golden_sword", name: "Golden Sword", tile: "sword_gold", iconColor: "#f5d13d", category: "Tools", kind: "sword", tier: 2, damage: 4 }),
  I({ id: "golden_shovel", name: "Golden Shovel", tile: "shovel_gold", iconColor: "#f5d13d", category: "Tools", kind: "shovel", tier: 2, damage: 2 }),
  I({ id: "golden_hoe", name: "Golden Hoe", tile: "hoe_gold", iconColor: "#f5d13d", category: "Tools", kind: "hoe", tier: 2, damage: 1 }),
  I({ id: "golden_helmet", name: "Golden Helmet", tile: "helmet_gold", iconColor: "#f5d13d", category: "Gear", kind: "armour", armour: 2 }),
  I({ id: "golden_chest", name: "Golden Chestplate", tile: "chestplate_gold", iconColor: "#f5d13d", category: "Gear", kind: "armour", armour: 5 }),
  I({ id: "golden_legs", name: "Golden Leggings", tile: "leggings_gold", iconColor: "#f5d13d", category: "Gear", kind: "armour", armour: 3 }),
  I({ id: "golden_boots", name: "Golden Boots", tile: "boots_gold", iconColor: "#f5d13d", category: "Gear", kind: "armour", armour: 1 }),
  // Ranged + special gear
  I({ id: "crossbow", name: "Crossbow", tile: "crossbow", iconColor: "#6e5133", category: "Tools", kind: "crossbow", damage: 9 }),
  I({ id: "trident", name: "Trident", tile: "trident", iconColor: "#3fa8a0", category: "Tools", kind: "trident", damage: 8 }),
  I({ id: "ender_pearl", name: "Ender Pearl", tile: "pearl", iconColor: "#2fa88a", category: "Misc" }),
  I({ id: "spyglass", name: "Spyglass", tile: "spyglass", iconColor: "#d8a028", category: "Tools" }),
  I({ id: "flint", name: "Flint", tile: "flint", iconColor: "#3a3a3a", category: "Misc" }),
  I({ id: "flint_and_steel", name: "Flint and Steel", tile: "flint_steel", iconColor: "#8a8a8a", category: "Tools" }),
  I({ id: "compass", name: "Compass", tile: "compass", iconColor: "#c02727", category: "Misc" }),
  I({ id: "clock", name: "Clock", tile: "clock", iconColor: "#f5d13d", category: "Misc" }),
  I({ id: "lead", name: "Lead", tile: "lead", iconColor: "#c9b458", category: "Misc" }),
  I({ id: "saddle", name: "Saddle", tile: "saddle", iconColor: "#a05a30", category: "Misc" }),
  I({ id: "name_tag", name: "Name Tag", tile: "nametag", iconColor: "#e8dcb0", category: "Misc" }),
  I({ id: "minecart", name: "Minecart", tile: "minecart", iconColor: "#8a8a8a", category: "Misc" }),
  I({ id: "slimeball", name: "Slimeball", tile: "slimeball", iconColor: "#7ed957", category: "Misc" }),
  I({ id: "bone_meal", name: "Bone Meal", tile: "bonemeal", iconColor: "#f2ede2", category: "Misc" }),
  I({ id: "charcoal", name: "Charcoal", tile: "coal", iconColor: "#4a4a4a", category: "Misc" }),
  I({ id: "raw_copper", name: "Raw Copper", tile: "raw_copper", iconColor: "#e07a4a", category: "Misc" }),
  I({ id: "copper_ingot", name: "Copper Ingot", tile: "ingot_copper", iconColor: "#e07a4a", category: "Misc" }),
  I({ id: "sugar", name: "Sugar", tile: "sugar", iconColor: "#f5f5f5", category: "Misc" }),
  I({ id: "paper", name: "Paper", tile: "paper", iconColor: "#f2ede2", category: "Misc" }),
  I({ id: "milk_bucket", name: "Milk Bucket", tile: "bucket_milk", iconColor: "#f5f5f5", category: "Food", kind: "food", food: 0 }),
  // Farm produce
  I({ id: "carrot", name: "Carrot", tile: "food_carrot", iconColor: "#e07a2a", category: "Food", kind: "food", food: 3 }),
  I({ id: "golden_carrot", name: "Golden Carrot", tile: "food_gcarrot", iconColor: "#f5d13d", category: "Food", kind: "food", food: 6, heal: 1 }),
  I({ id: "potato", name: "Potato", tile: "food_potato", iconColor: "#c9a86a", category: "Food", kind: "food", food: 1 }),
  I({ id: "baked_potato", name: "Baked Potato", tile: "food_bpotato", iconColor: "#a87f3f", category: "Food", kind: "food", food: 5, heal: 1 }),
  I({ id: "beetroot", name: "Beetroot", tile: "food_beet", iconColor: "#a02848", category: "Food", kind: "food", food: 1 }),
  I({ id: "beetroot_seeds", name: "Beetroot Seeds", tile: "seeds_beet", iconColor: "#a02848", category: "Misc" }),
  I({ id: "beetroot_soup", name: "Beetroot Soup", tile: "food_stew", iconColor: "#a02848", category: "Food", kind: "food", food: 6, heal: 1 }),
  I({ id: "melon_slice", name: "Melon Slice", tile: "food_melon", iconColor: "#e84a6a", category: "Food", kind: "food", food: 2 }),
  I({ id: "melon_seeds", name: "Melon Seeds", tile: "seeds", iconColor: "#5d8a2c", category: "Misc" }),
  I({ id: "pumpkin_seeds", name: "Pumpkin Seeds", tile: "seeds", iconColor: "#c97a2e", category: "Misc" }),
  I({ id: "pumpkin_pie", name: "Pumpkin Pie", tile: "food_pie", iconColor: "#d88a1e", category: "Food", kind: "food", food: 8, heal: 2 }),
  I({ id: "apple", name: "Apple", tile: "food_apple", iconColor: "#d42b2b", category: "Food", kind: "food", food: 4, heal: 1 }),
  I({ id: "golden_apple", name: "Golden Apple", tile: "food_gapple", iconColor: "#f5d13d", category: "Food", kind: "food", food: 4, heal: 4 }),
  // ---- Built-in mod content items ----
  // Gun mod (hitscan weapons; stats in GUNS below)
  I({ id: "pistol", name: "Pistol", tile: "gun_pistol", iconColor: "#4a4a4a", category: "Tools", kind: "gun", damage: 5 }),
  I({ id: "rifle", name: "Rifle", tile: "gun_rifle", iconColor: "#5a4632", category: "Tools", kind: "gun", damage: 8 }),
  I({ id: "shotgun", name: "Shotgun", tile: "gun_shotgun", iconColor: "#6e5133", category: "Tools", kind: "gun", damage: 4 }),
  I({ id: "sniper", name: "Sniper Rifle", tile: "gun_sniper", iconColor: "#2e3a46", category: "Tools", kind: "gun", damage: 16 }),
  I({ id: "bullet", name: "Bullet", tile: "ammo_bullet", iconColor: "#d8a028", category: "Misc" }),
  I({ id: "shell", name: "Shotgun Shell", tile: "ammo_shell", iconColor: "#c02727", category: "Misc" }),
  I({ id: "heavy_bullet", name: "Heavy Bullet", tile: "ammo_heavy", iconColor: "#8a8a8a", category: "Misc" }),
  // More-ores mod materials and gear
  I({ id: "raw_tin", name: "Raw Tin", tile: "raw_tin", iconColor: "#c9d4d8", category: "Misc" }),
  I({ id: "tin_ingot", name: "Tin Ingot", tile: "ingot_tin", iconColor: "#c9d4d8", category: "Misc" }),
  I({ id: "raw_silver", name: "Raw Silver", tile: "raw_silver", iconColor: "#e8ecef", category: "Misc" }),
  I({ id: "silver_ingot", name: "Silver Ingot", tile: "ingot_silver", iconColor: "#e8ecef", category: "Misc" }),
  I({ id: "ruby", name: "Ruby", tile: "gem_ruby", iconColor: "#e02a4a", category: "Misc" }),
  I({ id: "sapphire", name: "Sapphire", tile: "gem_sapphire", iconColor: "#2a5ae0", category: "Misc" }),
  I({ id: "amethyst", name: "Amethyst", tile: "gem_amethyst", iconColor: "#a06ae0", category: "Misc" }),
  I({ id: "raw_titanium", name: "Raw Titanium", tile: "raw_titanium", iconColor: "#8a94a8", category: "Misc" }),
  I({ id: "titanium_ingot", name: "Titanium Ingot", tile: "ingot_titanium", iconColor: "#8a94a8", category: "Misc" }),
  I({ id: "silver_sword", name: "Silver Sword", tile: "sword_silver", iconColor: "#e8ecef", category: "Tools", kind: "sword", tier: 2, damage: 6 }),
  I({ id: "silver_pickaxe", name: "Silver Pickaxe", tile: "pick_silver", iconColor: "#e8ecef", category: "Tools", kind: "pickaxe", tier: 2, damage: 4 }),
  I({ id: "titanium_sword", name: "Titanium Sword", tile: "sword_titanium", iconColor: "#8a94a8", category: "Tools", kind: "sword", tier: 3, damage: 9 }),
  I({ id: "titanium_pickaxe", name: "Titanium Pickaxe", tile: "pick_titanium", iconColor: "#8a94a8", category: "Tools", kind: "pickaxe", tier: 3, damage: 6 }),
  I({ id: "titanium_axe", name: "Titanium Axe", tile: "axe_titanium", iconColor: "#8a94a8", category: "Tools", kind: "axe", tier: 3, damage: 7 }),
  I({ id: "titanium_helmet", name: "Titanium Helmet", tile: "helmet_titanium", iconColor: "#8a94a8", category: "Gear", kind: "armour", armour: 3 }),
  I({ id: "titanium_chest", name: "Titanium Chestplate", tile: "chestplate_titanium", iconColor: "#8a94a8", category: "Gear", kind: "armour", armour: 9 }),
  I({ id: "titanium_legs", name: "Titanium Leggings", tile: "leggings_titanium", iconColor: "#8a94a8", category: "Gear", kind: "armour", armour: 6 }),
  I({ id: "titanium_boots", name: "Titanium Boots", tile: "boots_titanium", iconColor: "#8a94a8", category: "Gear", kind: "armour", armour: 3 }),
  I({ id: "ruby_sword", name: "Ruby Sword", tile: "sword_ruby", iconColor: "#e02a4a", category: "Tools", kind: "sword", tier: 3, damage: 8 }),
  // Trident variants (Trident Plus mod)
  I({ id: "trident_loyalty", name: "Trident of Returning", tile: "trident_loyal", iconColor: "#5ad0c8", category: "Tools", kind: "trident", damage: 8 }),
  I({ id: "trident_riptide", name: "Riptide Trident", tile: "trident_riptide", iconColor: "#2a7ae0", category: "Tools", kind: "trident", damage: 8 }),
  // Gadgets and gear from QoL / movement mods
  I({ id: "backpack", name: "Backpack", tile: "backpack", iconColor: "#8a5a2b", category: "Misc" }),
  I({ id: "big_backpack", name: "Big Backpack", tile: "backpack_big", iconColor: "#5a2d8e", category: "Misc" }),
  I({ id: "grappling_hook", name: "Grappling Hook", tile: "grapple", iconColor: "#8a8a8a", category: "Tools" }),
  I({ id: "jetpack", name: "Jetpack", tile: "jetpack", iconColor: "#d84a4a", category: "Gear", kind: "armour", armour: 1 }),
  I({ id: "speed_boots", name: "Speed Boots", tile: "boots_speed", iconColor: "#3fc9c0", category: "Gear", kind: "armour", armour: 1 }),
  I({ id: "night_goggles", name: "Night-Vision Goggles", tile: "goggles", iconColor: "#37d95f", category: "Gear", kind: "armour", armour: 1 }),
  I({ id: "item_magnet", name: "Item Magnet", tile: "magnet", iconColor: "#c02727", category: "Misc" }),
  I({ id: "weather_wand", name: "Weather Wand", tile: "wand_weather", iconColor: "#3d8fe8", category: "Tools" }),
  I({ id: "time_wand", name: "Time Wand", tile: "wand_time", iconColor: "#f2c230", category: "Tools" }),
  I({ id: "corn", name: "Corn", tile: "food_corn", iconColor: "#f2c230", category: "Food", kind: "food", food: 3 }),
  I({ id: "corn_seeds", name: "Corn Kernels", tile: "seeds", iconColor: "#f2c230", category: "Misc" }),
  I({ id: "motorboat", name: "Motorboat", tile: "boat_motor", iconColor: "#d84a4a", category: "Misc" }),
  I({ id: "car", name: "Car", tile: "car", iconColor: "#3d8fe8", category: "Misc" }),
];

/** Minecraft-style tool durability (uses per tool) by tier: wood 59,
 * stone 131, iron 250, diamond 1561; shears 238, bow 384, shield 336,
 * fishing rod 64. Returns 0 for items that never wear out. */
export function toolDurability(item: ItemDef | undefined): number {
  if (!item) return 0;
  if (item.id === "shield") return 336;
  if (item.id === "fishing_rod") return 64;
  if (item.id.startsWith("golden_")) return 32; // gold: fast but fragile
  if (item.kind === "shears") return 238;
  if (item.kind === "bow") return 384;
  if (item.kind === "crossbow") return 465;
  if (item.kind === "trident") return 250;
  if (item.kind === "gun") return 0; // guns use ammo + reloads, not durability
  if (item.id === "titanium_sword" || item.id === "titanium_pickaxe" || item.id === "titanium_axe") return 1800;
  if (item.id === "ruby_sword") return 900;
  if (item.id === "silver_sword" || item.id === "silver_pickaxe") return 200;
  if (item.id === "flint_and_steel") return 64;
  if (item.kind === "pickaxe" || item.kind === "axe" || item.kind === "shovel" || item.kind === "hoe" || item.kind === "sword") {
    return [59, 131, 250, 1561][item.tier ?? 0] ?? 59;
  }
  return 0;
}

/** Recipe ids that belong in the furnace (smelting + cooking). */
export const SMELT_IDS = new Set([
  "smelt_iron", "smelt_gold", "smelt_copper", "cook_beef", "cook_pork", "cook_chicken",
  "cook_fish", "cook_mutton", "cook_rabbit", "glass", "bake_potato", "charcoal",
  "smelt_tin", "smelt_silver", "smelt_titanium",
]);
/** Inputs only a blast furnace takes (ores and raw metals — twice as fast). */
export const BLAST_INPUTS = new Set(["raw_iron", "raw_gold", "raw_copper"]);
/** Inputs only a smoker takes (raw foods — twice as fast). */
export const SMOKER_INPUTS = new Set(["beef", "pork", "chicken", "mutton", "rabbit", "fish", "potato"]);
/** Recipes that need a crafting table (the backpack only does hand recipes). */
export const TABLE_RECIPE_IDS = new Set([
  "furnace", "chest", "door", "wooden_pickaxe", "wooden_sword", "wooden_axe", "wooden_shovel",
  "stone_pickaxe", "stone_sword", "stone_axe", "stone_shovel",
  "iron_pickaxe", "iron_sword", "iron_axe", "iron_shovel",
  "diamond_pickaxe", "diamond_sword", "diamond_axe", "diamond_shovel",
  "bow", "shield", "boat", "bed_red", "bucket", "wooden_hoe", "stone_hoe", "iron_hoe", "shears",
  "bookshelf", "enchanting_table", "ender_chest", "cake", "oak_fence", "fence_gate", "trapdoor", "ladder",
  "redstone_lamp", "piston", "tnt", "fishing_rod", "bread",
  "iron_helmet", "iron_chest", "iron_legs", "iron_boots",
  "diamond_helmet", "diamond_chest", "diamond_legs", "diamond_boots",
  "barrel", "blast_furnace", "smoker", "stonecutter", "anvil", "grindstone", "composter",
  "golden_pickaxe", "golden_sword", "golden_axe", "golden_shovel", "golden_hoe",
  "golden_helmet", "golden_chest", "golden_legs", "golden_boots",
  "crossbow", "compass", "clock", "minecart", "rail", "powered_rail", "iron_bars",
  "repeater", "comparator", "observer", "sticky_piston", "dispenser", "dropper", "hopper",
  "note_block", "carved_pumpkin", "jack_o_lantern", "pumpkin_pie", "golden_carrot", "golden_apple",
]);

export interface GunDef { mag: number; ammoId: string; fireCd: number; reloadSec: number; recoil: number; spread: number; pellets: number; damage: number; range: number }

export const GUNS: Record<string, GunDef> = {
  pistol: { mag: 12, ammoId: "bullet", fireCd: 0.28, reloadSec: 1.2, recoil: 0.018, spread: 0.018, pellets: 1, damage: 5, range: 24 },
  rifle: { mag: 24, ammoId: "bullet", fireCd: 0.12, reloadSec: 1.8, recoil: 0.012, spread: 0.012, pellets: 1, damage: 8, range: 32 },
  shotgun: { mag: 6, ammoId: "shell", fireCd: 0.75, reloadSec: 2.0, recoil: 0.04, spread: 0.09, pellets: 7, damage: 4, range: 16 },
  sniper: { mag: 5, ammoId: "heavy_bullet", fireCd: 1.1, reloadSec: 2.6, recoil: 0.055, spread: 0.004, pellets: 1, damage: 16, range: 48 },
};

export interface VillagerTradeDef { giveId: string; giveCount: number; getId: string; getCount: number }
export const VILLAGER_TRADES: Record<string, { color: number; trades: VillagerTradeDef[] }> = {
  farmer: { color: 0x7fb26a, trades: [{ giveId: "wheat", giveCount: 20, getId: "emerald", getCount: 1 }, { giveId: "carrot", giveCount: 16, getId: "emerald", getCount: 1 }] },
  librarian: { color: 0xe8b88a, trades: [{ giveId: "paper", giveCount: 24, getId: "emerald", getCount: 1 }, { giveId: "emerald", giveCount: 1, getId: "book", getCount: 1 }] },
  blacksmith: { color: 0x777777, trades: [{ giveId: "coal", giveCount: 16, getId: "emerald", getCount: 1 }, { giveId: "emerald", giveCount: 3, getId: "iron_ingot", getCount: 4 }] },
  butcher: { color: 0xb87878, trades: [{ giveId: "beef", giveCount: 14, getId: "emerald", getCount: 1 }, { giveId: "emerald", giveCount: 1, getId: "cooked_beef", getCount: 4 }] },
};

export function requiredPickaxeTier(def: BlockDef): number {
  if (def.minTier !== undefined) return def.minTier;
  if (def.tool !== "pickaxe") return -1;
  if (["coal_ore", "copper_ore", "tin_ore", "stone", "cobblestone", "gravel", "sand", "dirt", "snow", "glass"].includes(def.id)) return 0;
  if (["iron_ore", "gold_ore", "lapis_ore", "copper_block", "iron_bars", "redstone_ore"].includes(def.id)) return 1;
  if (["diamond_ore", "emerald_ore", "gold_block", "diamond_block", "emerald_block", "redstone_lamp"].includes(def.id)) return 2;
  if (def.id === "obsidian") return 3;
  return def.tool === "pickaxe" ? 0 : -1;
}
export function pickaxeNameForTier(tier: number): string {
  return ["wooden pickaxe", "stone pickaxe", "iron pickaxe", "diamond pickaxe"][tier] ?? "wooden pickaxe";
}

export const BLOCK_MAP = new Map(BLOCKS.map((b) => [b.id, b]));
export const ITEM_MAP = new Map(ITEMS.map((i) => [i.id, i]));

export function itemName(id: string): string {
  return BLOCK_MAP.get(id)?.name ?? ITEM_MAP.get(id)?.name ?? id;
}
export function itemTile(id: string): string {
  const b = BLOCK_MAP.get(id);
  if (b) return b.tiles[1];
  return ITEM_MAP.get(id)?.tile ?? "stone";
}
export function itemColor(id: string): string {
  return BLOCK_MAP.get(id)?.iconColor ?? ITEM_MAP.get(id)?.iconColor ?? "#888";
}
export function isBlock(id: string): boolean {
  return BLOCK_MAP.has(id);
}

/** Blocks that should appear as a full isometric cube in inventory/HUD icons.
 *  Shaped, thin, flat, cropped, or transparent blocks use their normal atlas icon. */
export function isInventoryCube(id: string): boolean {
  const block = BLOCK_MAP.get(id);
  if (!block || !block.solid) return false;
  const shapedIds = new Set([
    "torch", "door", "chest", "bamboo", "iron_bars", "sugar_cane", "cactus",
    "oak_sapling", "farmland", "wood_slab", "stone_slab", "brick_slab",
    "wood_stairs", "stone_stairs", "brick_stairs", "ladder", "trapdoor", "oak_fence", "fence_gate",
    "redstone_dust", "redstone_torch", "lever", "lever_on", "rail", "powered_rail",
    "pressure_plate", "pressure_plate_on", "stone_button", "stone_button_on", "repeater", "repeater_on", "comparator",
    "snow_layer", "carpet_white", "carpet_red", "carpet_blue", "carpet_green", "carpet_yellow",
    "solar_panel", "stonecutter", "hopper", "anvil", "grindstone", "linked_chest", "ender_chest",
  ]);
  if (shapedIds.has(id) || id.startsWith("bed_") || id.startsWith("cake_block") || id.startsWith("crop_")
    || id.startsWith("carrot_crop_") || id.startsWith("potato_crop_") || id.startsWith("beet_crop_")
    || id.startsWith("corn_crop_") || id.startsWith("melon_stem_") || id.startsWith("pumpkin_stem_")
    || id.startsWith("flower_") || id === "wheat_crop" || id === "dragon_egg") return false;
  return true;
}

export interface RecipeDef {
  id: string;
  out: string;
  outCount: number;
  needs: Record<string, number>;
  cutter?: boolean;
  mod?: string;
}

export const RECIPES: RecipeDef[] = [
  { id: "stick", out: "stick", outCount: 4, needs: { oak_planks: 2 } },
  { id: "crafting_table", out: "crafting_table", outCount: 1, needs: { oak_planks: 4 } },
  { id: "chest", out: "chest", outCount: 1, needs: { oak_planks: 8 } },
  { id: "furnace", out: "furnace", outCount: 1, needs: { cobblestone: 8 } },
  { id: "torch", out: "torch", outCount: 4, needs: { stick: 1, coal: 1 } },
  { id: "oak_planks", out: "oak_planks", outCount: 4, needs: { oak_log: 1 } },
  { id: "wooden_pickaxe", out: "wooden_pickaxe", outCount: 1, needs: { oak_planks: 3, stick: 2 } },
  { id: "wooden_sword", out: "wooden_sword", outCount: 1, needs: { oak_planks: 2, stick: 1 } },
  { id: "wooden_axe", out: "wooden_axe", outCount: 1, needs: { oak_planks: 3, stick: 2 } },
  { id: "wooden_shovel", out: "wooden_shovel", outCount: 1, needs: { oak_planks: 1, stick: 2 } },
  { id: "stone_pickaxe", out: "stone_pickaxe", outCount: 1, needs: { cobblestone: 3, stick: 2 } },
  { id: "stone_sword", out: "stone_sword", outCount: 1, needs: { cobblestone: 2, stick: 1 } },
  { id: "iron_pickaxe", out: "iron_pickaxe", outCount: 1, needs: { iron_ingot: 3, stick: 2 } },
  { id: "iron_sword", out: "iron_sword", outCount: 1, needs: { iron_ingot: 2, stick: 1 } },
  { id: "diamond_pickaxe", out: "diamond_pickaxe", outCount: 1, needs: { diamond: 3, stick: 2 } },
  { id: "diamond_sword", out: "diamond_sword", outCount: 1, needs: { diamond: 2, stick: 1 } },
  { id: "bread", out: "bread", outCount: 1, needs: { wheat: 3 } },
  { id: "bucket", out: "bucket", outCount: 1, needs: { iron_ingot: 3 } },
  { id: "bow", out: "bow", outCount: 1, needs: { stick: 3, string: 3 } },
  { id: "boat", out: "boat", outCount: 1, needs: { oak_planks: 5 } },
  { id: "oak_fence", out: "oak_fence", outCount: 3, needs: { oak_planks: 4, stick: 2 } },
  { id: "oak_planks_to_slab", out: "wood_slab", outCount: 6, needs: { oak_planks: 3 } },
  { id: "stone_slab", out: "stone_slab", outCount: 6, needs: { stone: 3 } },
  { id: "stone_bricks", out: "stone_bricks", outCount: 4, needs: { stone: 4 } },
  { id: "wood_stairs", out: "wood_stairs", outCount: 4, needs: { oak_planks: 6 } },
  { id: "stone_stairs", out: "stone_stairs", outCount: 4, needs: { cobblestone: 6 } },
  { id: "door", out: "door", outCount: 1, needs: { oak_planks: 6 } },
  { id: "oak_fence_gate", out: "fence_gate", outCount: 1, needs: { oak_planks: 4, stick: 2 } },
  { id: "ladder", out: "ladder", outCount: 3, needs: { stick: 7 } },
  { id: "trapdoor", out: "trapdoor", outCount: 2, needs: { oak_planks: 6 } },
  { id: "bed_red", out: "bed_red", outCount: 1, needs: { wool_red: 3, oak_planks: 3 } },
  { id: "bookshelf", out: "bookshelf", outCount: 1, needs: { oak_planks: 6, book: 3 } },
  { id: "barrel", out: "barrel", outCount: 1, needs: { oak_planks: 6, wood_slab: 2 } },
  { id: "rail", out: "rail", outCount: 16, needs: { iron_ingot: 6, stick: 1 } },
  { id: "powered_rail", out: "powered_rail", outCount: 6, needs: { gold_ingot: 6, stick: 1, redstone_dust: 1 } },
  { id: "minecart", out: "minecart", outCount: 1, needs: { iron_ingot: 5 } },
  { id: "hopper", out: "hopper", outCount: 1, needs: { iron_ingot: 5, chest: 1 } },
  { id: "piston", out: "piston", outCount: 1, needs: { oak_planks: 3, cobblestone: 4, iron_ingot: 1, redstone_dust: 1 } },
  { id: "redstone_lamp", out: "redstone_lamp", outCount: 1, needs: { redstone_dust: 4, glowstone: 1 } },
  { id: "tnt", out: "tnt", outCount: 1, needs: { sand: 4, gunpowder: 5 } },

  // Built-in mod recipes — displayed only when their mod is active.
  { id: "mod_guns_pistol", out: "pistol", outCount: 1, needs: { iron_ingot: 6, coal: 2 }, mod: "guns" },
  { id: "mod_guns_rifle", out: "rifle", outCount: 1, needs: { iron_ingot: 10, redstone_dust: 4, coal: 3 }, mod: "guns" },
  { id: "mod_guns_shotgun", out: "shotgun", outCount: 1, needs: { iron_ingot: 8, gunpowder: 4, oak_planks: 2 }, mod: "guns" },
  { id: "mod_guns_sniper", out: "sniper", outCount: 1, needs: { diamond: 4, iron_ingot: 8, redstone_dust: 6 }, mod: "guns" },
  { id: "mod_guns_bullet", out: "bullet", outCount: 16, needs: { iron_ingot: 2, gunpowder: 2 }, mod: "guns" },
  { id: "mod_guns_shell", out: "shell", outCount: 8, needs: { iron_ingot: 1, gunpowder: 3 }, mod: "guns" },
  { id: "mod_guns_heavy_bullet", out: "heavy_bullet", outCount: 8, needs: { iron_ingot: 2, gunpowder: 2, coal: 1 }, mod: "guns" },
  { id: "mod_jetpack", out: "jetpack", outCount: 1, needs: { iron_ingot: 8, redstone_dust: 4, coal: 8 }, mod: "jetpack" },
  { id: "mod_speed_boots", out: "speed_boots", outCount: 1, needs: { iron_ingot: 6, redstone_dust: 2, sugar: 2 }, mod: "speed-boots" },
  { id: "mod_grappling_hook", out: "grappling_hook", outCount: 1, needs: { iron_ingot: 3, string: 4, stick: 2 }, mod: "grappling-hook" },
  { id: "mod_backpack", out: "backpack", outCount: 1, needs: { leather: 5, string: 2, chest: 1 }, mod: "backpacks" },
  { id: "mod_big_backpack", out: "big_backpack", outCount: 1, needs: { backpack: 1, leather: 8, iron_ingot: 2 }, mod: "backpacks" },
  { id: "mod_night_goggles", out: "night_goggles", outCount: 1, needs: { iron_ingot: 4, glass: 2, redstone_dust: 4, lapis: 2 }, mod: "night-vision" },
  { id: "mod_item_magnet", out: "item_magnet", outCount: 1, needs: { iron_ingot: 4, redstone_dust: 4, lapis: 2 }, mod: "item-magnet" },
  { id: "mod_weather_wand", out: "weather_wand", outCount: 1, needs: { stick: 1, diamond: 2, water_bucket: 1 }, mod: "weather-control" },
  { id: "mod_time_wand", out: "time_wand", outCount: 1, needs: { stick: 1, gold_ingot: 4, clock: 1 }, mod: "time-control" },
  { id: "mod_solar_panel", out: "solar_panel", outCount: 1, needs: { iron_ingot: 3, glass: 3, redstone_dust: 4 }, mod: "solar-power" },
  { id: "mod_linked_chest", out: "linked_chest", outCount: 1, needs: { chest: 1, ender_pearl: 2, diamond: 2 }, mod: "linked-chests" },
  { id: "mod_motorboat", out: "motorboat", outCount: 1, needs: { boat: 1, iron_ingot: 4, coal: 3, redstone_dust: 2 }, mod: "motorboat" },
  { id: "mod_car", out: "car", outCount: 1, needs: { iron_ingot: 10, redstone_dust: 4, coal: 6, oak_planks: 4 }, mod: "cars" },
  { id: "mod_trident_loyalty", out: "trident_loyalty", outCount: 1, needs: { trident: 1, emerald: 4, diamond: 2 }, mod: "trident-plus" },
  { id: "mod_trident_riptide", out: "trident_riptide", outCount: 1, needs: { trident: 1, diamond: 4, lapis: 4 }, mod: "trident-plus" },
  { id: "mod_lucky_block", out: "lucky_block", outCount: 1, needs: { gold_ingot: 4, redstone_dust: 4, gunpowder: 2 }, mod: "lucky-blocks" },
];
