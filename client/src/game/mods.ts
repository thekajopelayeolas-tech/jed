// Built-in mod catalogue: 100+ real, functional mods that can be toggled
// per world (Survival, Creative and every AI custom game). Every mod maps
// to engine behaviour in resolveBuiltinEffects — new items, blocks and
// recipes (gated by Recipe.mod in blocks.ts), world-generation changes,
// physics tweaks, mob changes or texture-pack tints. No Nether content,
// no chat, no friends — mods never touch those, and crouch (Shift, with
// falling off edges) works with every mod on.
import type { ModEffects } from "./creator";
import { NO_EFFECTS } from "./creator";

export interface BuiltinMod {
  id: string;
  name: string;
  desc: string;
  cat: string;
  icon: string; // catalogue item id used for the card icon
}

export const MOD_CATEGORIES = [
  "Weapons", "Ores & World", "TNT & Chaos", "Movement", "Tools & Life",
  "Mobs", "Farming & Food", "Tech & Storage", "Texture Packs", "Fun & Physics",
] as const;

const M = (id: string, name: string, desc: string, cat: string, icon: string): BuiltinMod => ({ id, name, desc, cat, icon });

export const BUILTIN_MODS: BuiltinMod[] = [
  // ---- Weapons ----
  M("guns", "Gun Mod", "Pistol, rifle, shotgun and sniper rifle with magazines, ammo types, reloads (R), recoil and different damage, range and spread.", "Weapons", "rifle"),
  M("trident-plus", "Trident Plus", "Craft a Returning trident (flies back to you) and a Riptide trident (launches you through water and rain). Drowned drop the base trident.", "Weapons", "trident_loyal"),
  M("explosive-arrows", "Explosive Arrows", "Every arrow you shoot bursts in a small explosion where it lands.", "Weapons", "arrow"),
  M("critical-hits", "Critical Hits", "Melee hits have a 25% chance to deal double damage with a golden burst.", "Weapons", "diamond_sword"),
  M("lifesteal", "Lifesteal Blade", "Melee hits heal you for a little of the damage you deal.", "Weapons", "iron_sword"),
  M("knockback-plus", "Knockback Plus", "Your hits send mobs and bots flying much further.", "Weapons", "stone_sword"),
  M("crossbow-plus", "Rapid Crossbow", "Crossbows reload instantly in your hands and their bolts fly faster and hit harder.", "Weapons", "crossbow"),
  M("shield-bash", "Shield Bash", "Attacking while holding a shield shoves enemies back and staggers them.", "Weapons", "shield"),
  // ---- Ores & World ----
  M("ore-tin", "Tin Ore", "Tin ore generates underground. Smelt it into tin ingots for villager trades.", "Ores & World", "tin_ingot"),
  M("ore-silver", "Silver Ore & Gear", "Silver ore, ingots, and a silver sword and pickaxe — light, quick and strong.", "Ores & World", "silver_ingot"),
  M("ore-ruby", "Ruby Ore", "Deep ruby ore. Rubies craft a blazing ruby sword and trade well.", "Ores & World", "ruby"),
  M("ore-sapphire", "Sapphire Ore", "Deep sapphire ore. Sapphires are prized by librarians and fletchers.", "Ores & World", "sapphire"),
  M("ore-amethyst", "Amethyst Ore", "Amethyst clusters underground — the heart of every spyglass.", "Ores & World", "amethyst"),
  M("ore-titanium", "Titanium Ore & Gear", "Rare deep titanium: the strongest tools and armour in the game (1800 durability).", "Ores & World", "titanium_ingot"),
  M("dense-ores", "Dense Ores", "Every ore vein is twice as common in newly generated chunks.", "Ores & World", "diamond_ore"),
  M("bigger-caves", "Bigger Caves", "Cave tunnels carve wider, with more caverns to explore.", "Ores & World", "stone"),
  M("structure-pack", "Ruins & Towers Pack", "Stone ruins, watchtowers and wells appear across the world as you explore.", "Ores & World", "stone_bricks"),
  M("village-plus", "Village Plus", "The village grows: more houses, more farms and more villagers to trade with.", "Ores & World", "emerald"),
  M("lucky-blocks", "Lucky Blocks", "Craft lucky blocks and find them rarely underground. Breaking one rolls loot, mobs, XP, water, coins — or a nasty surprise.", "Ores & World", "lucky_block"),
  // ---- TNT & Chaos ----
  M("tnt-big", "Big TNT", "A huge explosion — four times the blast of normal TNT.", "TNT & Chaos", "tnt_big"),
  M("tnt-fire", "Fire TNT", "Explodes and burns every wooden, leafy and wool block around the crater away.", "TNT & Chaos", "tnt_fire"),
  M("tnt-water", "Water TNT", "Instead of a crater, it bursts into a ball of water that floods the area and flows downhill.", "TNT & Chaos", "tnt_water"),
  M("tnt-cluster", "Cluster TNT", "One big bang scatters five mini-TNT blasts around it a moment later.", "TNT & Chaos", "tnt_cluster"),
  M("tnt-arrow", "Arrow TNT", "Explodes in a ring of flying arrows that rain down on everything nearby.", "TNT & Chaos", "tnt_arrow"),
  M("tnt-rain", "TNT Rain (Arena & Sky)", "In Kit Arena and Sky Islands, a TNT block drops from the sky every 20 seconds. Mind your head.", "TNT & Chaos", "tnt"),
  // ---- Movement ----
  M("double-jump", "Double Jump", "Press jump again in mid-air for a second jump.", "Movement", "feather"),
  M("jetpack", "Jetpack", "Craft a jetpack: hold jump in the air to fly on bursts of steam. Burns coal from your backpack.", "Movement", "jetpack"),
  M("grappling-hook", "Grappling Hook", "Fire the hook at a block and zip straight to it.", "Movement", "grappling_hook"),
  M("speed-boots", "Speed Boots", "Craft boots that make you run 45% faster while they're in your kit.", "Movement", "speed_boots"),
  M("glider", "Glider Cloak", "Hold crouch while falling to glide: slow fall, fast forward — letting go drops you again.", "Movement", "feather"),
  M("speedy", "Speedy Legs", "You move 30% faster everywhere.", "Movement", "sugar"),
  M("bouncy", "Bouncy Boots", "Jump 45% higher — and bounce off the ground instead of taking small fall damage.", "Movement", "slimeball"),
  M("wall-climb", "Wall Climb", "Press yourself against a wall and hold jump to scramble straight up it.", "Movement", "ladder"),
  M("water-walker", "Water Walker Boots", "With any boots in your kit, you can walk on water like it's glass.", "Movement", "water_bucket"),
  M("motorboat", "Motorboat", "A boat with an engine: three times boat speed on water.", "Movement", "motorboat"),
  M("cars", "Cars", "Craft a drivable car that rolls over land and flattens the bumps.", "Movement", "car"),
  M("mounts-pack", "Mounts Pack", "Saddles work on pigs and cows too — slower than a horse, much funnier.", "Movement", "saddle"),
  // ---- Tools & Life ----
  M("vein-miner", "Vein Miner", "Mining an ore block breaks the whole connected vein at once.", "Tools & Life", "diamond_pickaxe"),
  M("tree-capitator", "Tree Capitator", "Chopping the bottom log of a tree fells the whole tree.", "Tools & Life", "diamond_axe"),
  M("auto-smelt", "Auto-Smelt Touch", "Ores you mine drop their smelted ingot directly. No furnace needed.", "Tools & Life", "iron_ingot"),
  M("item-magnet", "Item Magnet", "Craft a magnet that pulls dropped items toward you from far away.", "Tools & Life", "item_magnet"),
  M("night-vision", "Night Vision", "Craft goggles — or just switch this on — and nights and caves stay bright.", "Tools & Life", "night_goggles"),
  M("minimap", "Minimap", "A live map sits in the corner showing the land around you.", "Tools & Life", "map"),
  M("backpacks", "Backpacks", "Craft a backpack (and a big one) you can open anywhere to stash extra gear.", "Tools & Life", "backpack"),
  M("auto-eat", "Auto-Snack", "When you get hungry, you automatically eat the best food in your backpack.", "Tools & Life", "cooked_beef"),
  M("auto-tool", "Auto-Tool", "Mining automatically swaps the best matching tool from your backpack into your hand.", "Tools & Life", "iron_pickaxe"),
  M("xp-boost", "XP Boost", "Everything grants double experience.", "Tools & Life", "lapis"),
  M("double-drops", "Double Drops", "Blocks and mobs have a 50% chance to drop double loot.", "Tools & Life", "gold_ingot"),
  M("death-marker", "Death Marker", "Dying leaves a glowing marker and a compass hint back to where you fell.", "Tools & Life", "compass"),
  M("torch-buddy", "Torch Buddy", "Every 20 seconds in the dark, a torch from your backpack places itself at your feet.", "Tools & Life", "torch"),
  M("full-repair", "Field Repair Kit", "Using an anvil repairs your held tool completely for a flat 2 iron and 1 level.", "Tools & Life", "anvil"),
  // ---- Mobs ----
  M("peaceful-fields", "Peaceful Fields", "No hostile monsters spawn at night. The fields stay friendly.", "Mobs", "wool_white"),
  M("mob-storm", "Mob Storm", "Night monsters spawn three times as often. Good luck out there.", "Mobs", "rotten_flesh"),
  M("friendly-creepers", "Friendly Creepers", "Creepers wander up, sparkle, and drop a flower instead of exploding.", "Mobs", "flower_red"),
  M("giant-mobs", "Giant Mobs", "Some night monsters are enormous — with the health to match.", "Mobs", "zombie_head_dummy"),
  M("baby-mobs", "Baby Mobs", "Some night monsters are tiny, fast and bitey.", "Mobs", "egg"),
  M("mob-armour", "Armoured Mobs", "Night monsters sometimes wear iron armour and take much less damage.", "Mobs", "iron_chest"),
  M("pet-pack", "Pet Pack", "Tamed wolves and cats teleport to catch up with you, and cats bring you little gifts.", "Mobs", "bone"),
  M("more-animals", "More Animals", "Fields fill with extra animals — and more babies among them.", "Mobs", "pork"),
  M("bee-keepers", "Bee Keepers", "Bees drift around flowers everywhere, and right-clicking one with a flower calms it for honey-sweet XP.", "Mobs", "flower_yellow"),
  // ---- Farming & Food ----
  M("corn-crops", "Corn Crops", "Plant corn kernels, grow tall corn and harvest sweet corn to eat.", "Farming & Food", "corn"),
  M("fast-growth", "Fast Growth", "Crops, saplings, cane and cactus grow three times as fast.", "Farming & Food", "bone_meal"),
  M("auto-replant", "Auto-Replant", "Harvesting a ripe crop replants it at stage zero automatically.", "Farming & Food", "wheat_seeds"),
  M("fishing-plus", "Fishing Plus", "Fishing bites come faster and the rare catches are much better.", "Farming & Food", "fishing_rod"),
  M("golden-garden", "Golden Garden", "Ripe wheat sometimes drops a golden apple. Nobody knows why.", "Farming & Food", "golden_apple"),
  M("hearty-meals", "Hearty Meals", "Every food restores 50% more hunger.", "Farming & Food", "cake"),
  // ---- Tech & Storage ----
  M("solar-power", "Solar Power", "Craft solar panels: a redstone power source that only works in daylight.", "Tech & Storage", "solar_panel"),
  M("piston-plus", "Piston Plus", "Pistons push up to three blocks in a row instead of one.", "Tech & Storage", "piston"),
  M("linked-chests", "Linked Chests", "Linked chests all share one storage, wherever you place them.", "Tech & Storage", "linked_chest"),
  M("hopper-turbo", "Hopper Turbo", "Hoppers move a whole stack at a time instead of single items.", "Tech & Storage", "hopper"),
  M("weather-control", "Weather Control", "Craft a weather wand: use it to switch rain on and off.", "Tech & Storage", "weather_wand"),
  M("time-control", "Time Control", "Craft a time wand: use it to jump to morning, noon or night.", "Tech & Storage", "time_wand"),
  M("sorter", "Chest Sorter", "Chests and barrels gain a Sort button that tidies their contents A–Z.", "Tech & Storage", "chest"),
  // ---- Texture Packs (visibly change the game's textures) ----
  M("pack-gold-weapons", "Texture Pack: Golden Weapons", "Every sword, pickaxe, axe, shovel and hoe turns shining gold.", "Texture Packs", "golden_sword"),
  M("pack-neon-weapons", "Texture Pack: Neon Weapons", "Weapons glow neon cyan and magenta.", "Texture Packs", "diamond_sword"),
  M("pack-frost-weapons", "Texture Pack: Frost Weapons", "Weapons turn icy pale blue, fresh from a glacier.", "Texture Packs", "iron_sword"),
  M("pack-candy-blocks", "Texture Pack: Candy Blocks", "Grass, dirt, stone, sand and leaves turn sweet candy colours.", "Texture Packs", "grass"),
  M("pack-pastel-blocks", "Texture Pack: Pastel Blocks", "The whole block palette softens into gentle pastels.", "Texture Packs", "wool_white"),
  M("pack-dark-blocks", "Texture Pack: Dark Stone Age", "Stone, dirt and wood go dark and moody.", "Texture Packs", "cobblestone"),
  M("pack-robot-mobs", "Texture Pack: Robot Mobs", "Bots and monsters turn gunmetal grey and orange — robots everywhere.", "Texture Packs", "iron_block_dummy"),
  M("pack-rainbow-mobs", "Texture Pack: Rainbow Mobs", "Bots and monsters cycle bright rainbow colours.", "Texture Packs", "rainbow_gem"),
  M("pack-dark-ui", "Texture Pack: Twilight UI", "The game's panels and buttons shift to a twilight hue.", "Texture Packs", "map"),
  M("pack-sunset-ui", "Texture Pack: Sunset UI", "The game's panels and buttons warm into sunset colours.", "Texture Packs", "map"),
  // ---- Fun & Physics ----
  M("low-gravity", "Low Gravity", "Gravity drops to 55% — long floaty jumps, gentle falls.", "Fun & Physics", "feather"),
  M("moon-mode", "Moon Mode", "Low gravity plus huge jumps. One small step…", "Fun & Physics", "ender_pearl"),
  M("heavy-gravity", "Heavy World", "Gravity rises to 150% — everything falls fast and hard.", "Fun & Physics", "anvil"),
  M("super-speed", "Super Speed", "You move 70% faster. Zoom.", "Fun & Physics", "sugar"),
  M("slow-bots", "Sluggish Bots", "Bots and monsters move at half speed. You don't.", "Fun & Physics", "string"),
  M("angry-bots", "Angry Bots", "Bots and monsters hit twice as hard. Armour up.", "Fun & Physics", "tnt"),
  M("gentle-bots", "Gentle Bots", "Bots and monsters deal half damage.", "Fun & Physics", "wool_white"),
  M("coin-rush", "Coin Rush", "Minigame wins and milestones pay double coins.", "Fun & Physics", "gold_ingot"),
  M("rainbow-sky", "Rainbow Sky", "The sky turns a soft violet-pink all day.", "Fun & Physics", "rainbow_gem"),
  M("sunset-world", "Eternal Sunset", "The sky stays warm amber, like a permanent golden hour.", "Fun & Physics", "gold_block"),
  M("fire-arrows", "Fire Arrows", "Your arrows burst into flame on impact, dealing extra burn damage.", "Weapons", "arrow"),
  M("feather-fall", "Feather Fall", "Fall damage is halved, and short falls never hurt at all.", "Movement", "feather"),
  M("gills", "Gills Charm", "You can breathe underwater forever. The fish are jealous.", "Movement", "fish"),
  M("blast-shield", "Blast Shield Charm", "Explosions deal half damage to you.", "Tools & Life", "shield"),
  M("regen-charm", "Regeneration Charm", "You slowly heal all the time, even when hungry.", "Tools & Life", "golden_apple"),
  M("stormy-skies", "Stormy Skies", "Rain rolls in far more often — great for crops and riptide tridents.", "Fun & Physics", "water_bucket"),
  M("eternal-day", "Eternal Day", "The sun never sets. No night, no monsters from the dark.", "Fun & Physics", "torch"),
  M("crop-bonus", "Bumper Harvest", "Ripe crops drop extra produce every harvest.", "Farming & Food", "wheat"),
  M("animal-friend", "Animal Friend", "Animals never run from you, and any food in hand draws them close.", "Mobs", "carrot"),
  M("arena-plus", "Arena Plus", "Kit Arena waves bring two extra bots each — and pay bonus coins.", "Mobs", "iron_sword"),
  M("spleef-plus", "Spleef Power Shovel", "In Spleef, every snow block you break takes its neighbours with it.", "Fun & Physics", "snow"),
  M("rich-generators", "Rich Generators", "Bed Wars and Egg Wars generators produce twice as fast.", "Tech & Storage", "gold_ingot"),
  M("oneblock-luck", "One Block Luck", "One Block's random blocks come from one phase richer than usual.", "Fun & Physics", "chest"),
  M("sky-bridge-kit", "Sky Bridge Kit", "Sky Islands starts you with 32 oak planks for bridging.", "Tools & Life", "oak_planks"),
  M("hardcore", "Hardcore Mode", "Damage you take is 50% higher and hunger drains faster. For experts only.", "Fun & Physics", "tnt"),
];

/** Fix the two icon ids that intentionally point at catalogue entries. */
for (const m of BUILTIN_MODS) {
  if (m.icon === "zombie_head_dummy") m.icon = "rotten_flesh";
  if (m.icon === "iron_block_dummy") m.icon = "iron_ingot";
}

export const MOD_BY_ID = new Map(BUILTIN_MODS.map((m) => [m.id, m]));

/** Texture-pack tints: tile name → translucent colour washed over the tile
 * when the pack is on. Applied in textures.buildAtlas. */
export const TEXTURE_PACK_TINTS: Record<string, Record<string, string>> = {
  "pack-gold-weapons": Object.fromEntries(
    ["sword_wood", "sword_stone", "sword_iron", "sword_diamond", "pick_wood", "pick_stone", "pick_iron", "pick_diamond", "axe_wood", "axe_stone", "axe_iron", "axe_diamond", "shovel_wood", "shovel_stone", "shovel_iron", "shovel_diamond", "hoe_wood", "hoe_stone", "hoe_iron", "hoe_diamond", "sword_silver", "sword_titanium", "pick_silver", "pick_titanium"].map((t) => [t, "rgba(245,209,61,0.55)"]),
  ),
  "pack-neon-weapons": Object.fromEntries(
    ["sword_wood", "sword_stone", "sword_iron", "sword_diamond", "pick_wood", "pick_stone", "pick_iron", "pick_diamond", "axe_wood", "axe_stone", "axe_iron", "axe_diamond", "sword_ruby"].map((t) => [t, "rgba(40,230,255,0.5)"]),
  ),
  "pack-frost-weapons": Object.fromEntries(
    ["sword_wood", "sword_stone", "sword_iron", "sword_diamond", "pick_wood", "pick_stone", "pick_iron", "pick_diamond", "axe_wood", "axe_stone", "axe_iron", "axe_diamond", "shovel_wood", "shovel_stone", "shovel_iron", "shovel_diamond"].map((t) => [t, "rgba(170,225,255,0.55)"]),
  ),
  "pack-candy-blocks": { grass_top: "rgba(255,105,180,0.4)", grass_side: "rgba(255,105,180,0.35)", dirt: "rgba(150,90,200,0.35)", stone: "rgba(120,200,255,0.35)", sand: "rgba(255,230,120,0.45)", leaves: "rgba(255,150,220,0.4)", oak_log: "rgba(255,170,90,0.35)", water: "rgba(255,120,200,0.3)" },
  "pack-pastel-blocks": { grass_top: "rgba(190,240,190,0.45)", dirt: "rgba(230,200,170,0.4)", stone: "rgba(210,210,225,0.4)", cobble: "rgba(215,205,220,0.4)", oak_planks: "rgba(245,225,190,0.4)", sand: "rgba(250,240,200,0.4)", leaves: "rgba(200,240,200,0.4)" },
  "pack-dark-blocks": { stone: "rgba(30,30,45,0.5)", cobble: "rgba(25,25,40,0.5)", dirt: "rgba(40,28,18,0.45)", grass_top: "rgba(40,70,35,0.4)", oak_log: "rgba(35,22,12,0.45)", oak_planks: "rgba(60,42,22,0.4)", stone_bricks: "rgba(30,30,45,0.5)" },
};

/** Merge the built-in mods chosen for a world into an effects object. */
export function resolveBuiltinEffects(ids: string[]): ModEffects {
  const e: ModEffects = { ...NO_EFFECTS, mods: [...ids], modNames: ids.map((id) => MOD_BY_ID.get(id)?.name ?? id) };
  const on = (id: string) => ids.includes(id);
  if (on("guns")) e.guns = true;
  const ores: string[] = [];
  if (on("ore-tin")) ores.push("tin_ore");
  if (on("ore-silver")) ores.push("silver_ore");
  if (on("ore-ruby")) ores.push("ruby_ore");
  if (on("ore-sapphire")) ores.push("sapphire_ore");
  if (on("ore-amethyst")) ores.push("amethyst_ore");
  if (on("ore-titanium")) ores.push("titanium_ore");
  if (ores.length) e.extraOres = ores;
  if (on("dense-ores")) e.oreMul = 2;
  if (on("bigger-caves")) e.bigCaves = true;
  if (on("structure-pack")) e.structures = true;
  if (on("village-plus")) e.villagePlus = true;
  const tnt: string[] = [];
  if (on("tnt-big")) tnt.push("tnt_big");
  if (on("tnt-fire")) tnt.push("tnt_fire");
  if (on("tnt-water")) tnt.push("tnt_water");
  if (on("tnt-cluster")) tnt.push("tnt_cluster");
  if (on("tnt-arrow")) tnt.push("tnt_arrow");
  if (tnt.length) e.tntKinds = tnt;
  if (on("lucky-blocks")) e.lucky = true;
  if (on("trident-plus")) e.tridentPlus = true;
  if (on("vein-miner")) e.veinMiner = true;
  if (on("tree-capitator")) e.treeCap = true;
  if (on("auto-smelt")) e.autoSmelt = true;
  if (on("item-magnet")) e.magnet = true;
  if (on("grappling-hook")) e.grapple = true;
  if (on("jetpack")) e.jetpack = true;
  if (on("double-jump")) e.doubleJump = true;
  if (on("glider")) e.glide = true;
  if (on("night-vision")) e.nightVision = true;
  if (on("minimap")) e.minimap = true;
  if (on("fast-growth")) e.fastGrowth = true;
  if (on("auto-replant")) e.autoReplant = true;
  if (on("auto-eat")) e.autoEat = true;
  if (on("auto-tool")) e.autoTool = true;
  if (on("xp-boost")) e.xpMul = 2;
  if (on("double-drops")) e.dropMul = 2;
  if (on("peaceful-fields")) e.peaceful = true;
  if (on("mob-storm")) e.mobStorm = true;
  if (on("friendly-creepers")) e.friendlyCreepers = true;
  if (on("giant-mobs")) e.giantMobs = true;
  if (on("baby-mobs")) e.babyMobs = true;
  if (on("piston-plus")) e.pistonPlus = true;
  if (on("solar-power")) e.solarPower = true;
  if (on("linked-chests")) e.linkedChests = true;
  if (on("mounts-pack")) e.mountsPack = true;
  if (on("motorboat")) e.motorboat = true;
  if (on("cars")) e.car = true;
  if (on("weather-control")) e.weatherWand = true;
  if (on("time-control")) e.timeWand = true;
  if (on("explosive-arrows")) e.explosiveArrows = true;
  if (on("knockback-plus")) e.knockbackPlus = true;
  if (on("lifesteal")) e.lifesteal = 0.25;
  if (on("backpacks")) e.backpacks = true;
  if (on("critical-hits")) e.critChance = 0.25;
  // Numeric / physics mods stack multiplicatively with the game's own values.
  if (on("low-gravity") || on("moon-mode")) e.gravity = 0.55;
  if (on("heavy-gravity")) e.gravity = 1.5;
  if (on("moon-mode")) e.jump = 1.6;
  if (on("bouncy")) e.jump = Math.max(e.jump, 1.45);
  if (on("speedy")) e.speed = 1.3;
  if (on("super-speed")) e.speed = 1.7;
  if (on("speed-boots")) e.speed = Math.max(e.speed, 1.2); // boots item itself adds the rest in-engine
  if (on("slow-bots")) e.botSpeed = 0.5;
  if (on("angry-bots")) e.botDamage = 2;
  if (on("gentle-bots")) e.botDamage = 0.5;
  if (on("fire-arrows")) e.fireArrows = true;
  if (on("feather-fall")) e.featherFall = true;
  if (on("gills")) e.gills = true;
  if (on("blast-shield")) e.blastShield = true;
  if (on("regen-charm")) e.regen = true;
  if (on("stormy-skies")) e.stormy = true;
  if (on("eternal-day")) e.lockDay = true;
  if (on("crop-bonus")) e.cropBonus = true;
  if (on("animal-friend")) e.animalFriend = true;
  if (on("arena-plus")) e.arenaPlus = true;
  if (on("spleef-plus")) e.spleefPlus = true;
  if (on("rich-generators")) e.richGens = true;
  if (on("oneblock-luck")) e.obLuck = true;
  if (on("sky-bridge-kit")) e.skyKit = true;
  if (on("hardcore")) e.playerDamageMul = 1.5;
  if (on("fishing-plus")) e.fishingPlus = true;
  if (on("hearty-meals")) e.foodMul = 1.5;
  if (on("hopper-turbo")) e.hopperTurbo = true;
  if (on("sorter")) e.sorter = true;
  if (on("coin-rush")) e.coinMul = 2;
  if (on("death-marker")) e.deathMarker = true;
  if (on("crossbow-plus")) e.crossbowPlus = true;
  if (on("shield-bash")) e.shieldBash = true;
  if (on("tnt-rain")) e.tntRain = true;
  if (on("wall-climb")) e.wallClimb = true;
  if (on("water-walker")) e.waterWalker = true;
  if (on("torch-buddy")) e.torchBuddy = true;
  if (on("full-repair")) e.fullRepair = true;
  if (on("mob-armour")) e.mobArmour = true;
  if (on("pet-pack")) e.petPack = true;
  if (on("more-animals")) e.moreAnimals = true;
  if (on("bee-keepers")) e.beeKeepers = true;
  if (on("pack-robot-mobs")) e.mobPalette = [0x5a6068, 0x707880, 0xd86a20, 0x484e55];
  if (on("pack-rainbow-mobs")) e.mobPalette = [0xe84a4a, 0xf5a13d, 0xf5d13d, 0x37d95f, 0x3d8fe8, 0xb04ae8];
  if (on("pack-dark-ui")) e.uiHue = 260;
  if (on("pack-sunset-ui")) e.uiHue = 28;
  if (on("rainbow-sky")) e.skyColor = "#d9b8f0";
  if (on("sunset-world")) e.skyColor = "#f7b267";
  return e;
}

/** Combine Creator-Studio mod effects with built-in mod effects. */
export function mergeEffects(base: ModEffects, builtin: ModEffects): ModEffects {
  const out: ModEffects = {
    ...base,
    gravity: base.gravity * (builtin.gravity ?? 1),
    speed: base.speed * (builtin.speed ?? 1),
    jump: base.jump * (builtin.jump ?? 1),
    botSpeed: base.botSpeed * (builtin.botSpeed ?? 1),
    botDamage: base.botDamage * (builtin.botDamage ?? 1),
    skyColor: builtin.skyColor || base.skyColor,
  };
  for (const k of Object.keys(builtin) as (keyof ModEffects)[]) {
    if (k === "gravity" || k === "speed" || k === "jump" || k === "botSpeed" || k === "botDamage" || k === "skyColor") continue;
    const v = builtin[k];
    if (v !== undefined) (out as unknown as Record<string, unknown>)[k] = v;
  }
  return out;
}

/** All texture tints for the packs in `ids`, merged. */
export function tintsForMods(ids: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const id of ids) Object.assign(out, TEXTURE_PACK_TINTS[id] ?? {});
  return out;
}
