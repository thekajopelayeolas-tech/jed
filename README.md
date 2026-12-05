# Voxelcraft — Combined Edition — standalone code folder

This folder is the **combined game**: the original Voxelcraft and the
Chrome edition merged into one standalone code folder. It is a rebuild
that matches the combined game's features and behaviour as closely as
possible — it is **not** the exact original server source:

- **Accounts → local sign-in profiles.** Sign up, log in and log out work
  the same in the main game, but profiles live in this browser's local
  storage on this device (`client/src/api.ts`). Passwords are never
  stored in plain text (random salt + PBKDF2-HMAC-SHA256 hash, session
  tokens hashed, 30-day sessions — the same rules the server used).
  Profiles do not sync between devices or browsers, and there is no
  password reset.
- **Records, coins and creations** are stored per profile locally, with
  the same best-score rules and the same guest profile when nobody is
  signed in.
- **Creator Studio drafts** are designed offline by a local generator
  using the same config shapes and value ranges, instead of the
  original's server AI. The Studio editors themselves are unchanged.
- **No Muse SDK, no server, no database files.** The original's
  `server/` actions and `drizzle/` migrations are not in this folder,
  and no live player data is included.

## What's combined here

- The main game (in `client/`) now carries the Chrome edition's look:
  a **Chrome shine** polished-panel style, on by default and switchable
  in Settings.
- **Ender Chests** open one shared personal stash, **hoppers** open for
  loading, and **cake** can be placed and eaten a slice at a time
  (`cake_block` down to `cake_block_1`).
- The Chrome-only mods are in the main game too: **Motorboat**,
  **Cars**, and **Glider Cloak**.
- The HUD says **“Sneaking — edge-stop ON”** while crouching.
- The standalone Chrome edition is included as-is in
  `chrome-edition/` — open its `index.html` in a browser to play it;
  its sign-ins are local browser profiles there too.

## Run the main game

You need [Bun](https://bun.sh) installed. From this folder:

```
bun install
bun run build
```

That produces a `dist/` folder. Serve `dist/` with any static web
host or a local static server (for example `bunx serve dist`) and
open it in a browser. `bun run typecheck` checks the TypeScript.

Worlds, settings, quests, skins, cosmetics and playtime are saved in
the browser — under keys namespaced per signed-in profile, with the
guest profile keeping the original keys.

## What's inside

```
voxelcraft-combined/
  README.md               this file
  package.json            dependencies and scripts (build / typecheck)
  bunfig.toml, tsconfig.base.json
  icon.webp               game icon
  chrome-edition/
    index.html            standalone Chrome edition (single file)
    assets/three.min.js   its bundled Three.js
  client/
    index.html            page shell (loads src/main.tsx in development)
    build.mjs             Bun build: bundles the client into dist/
    tsconfig.json
    src/
      main.tsx            app entry (plain React Query client)
      App.tsx             lobby, local profiles, shop, quests, cosmetics,
                          Chrome shine setting
      api.ts              local profiles / records / coins / creations / drafts
      theme.css, globals.d.ts
      game/
        engine.ts         3D engine: physics, crouch edge-stop, mobs, bots,
                          Bed Wars / Egg Wars safe spawns, drops and pickups
        GameScreen.tsx    in-game screen and HUD (“Sneaking — edge-stop ON”)
        Studio.tsx        Creator Studio (AI Game Maker / AI Mod Maker tabs)
        blocks.ts         block/item catalogue, non-full-block shapes,
                          openable blocks (chests, Ender Chests, hoppers,
                          barrels, furnaces, doors, crafting tables, beds, …),
                          placeable cake eaten a slice at a time
        textures.ts       block textures
        worldgen.ts       terrain, biomes, villages, structures, mode setups
        mods.ts           toggleable mods, incl. Motorboat, Cars, Glider Cloak
        quests.ts         quest board and Survival guidance
        guide.ts          step-by-step Survival Guide
        creator.ts        custom game / mod configs and sanitizers
        cosmetics.ts      capes, trails, player look and actions
        skins.ts          player skins
        ui.tsx            shared UI pieces
```

## The game

Miniblox-style modes (Survival, Creative, Sky Islands, Parkour, Spleef,
Kit Arena, Bed Wars, Egg Wars, Bridge Duels, One Block), a Creator Studio
for custom games and mods, chunk-streamed worlds, flowing water, and a
broad Minecraft-style overworld set: full block/item catalogue with
proper non-full-block shapes, tool and armour tiers with durability,
pickaxe-gated mining (the wrong pickaxe mines slowly, drops nothing, and
names the pickaxe needed), shaped crafting, furnaces, enchanting,
farming, animal breeding and taming, villagers with trading, villages,
biomes, caves and ores, redstone, rails and minecarts, boats, fishing,
beds, chests and storage, a day/night cycle, weather, XP, hunger and
drowning. Broken blocks drop items in the world that you pick up by
walking over them. Mobs are detailed voxel models (20+ parts each) with
animations and babies for the animals.

Controls: WASD move · mouse look · left click mine/attack · right click
place/use (opens chests, Ender Chests, hoppers, doors, furnaces and the
other openable blocks) · **Shift crouch — crouching stops you at block
edges (sneak edge-guard)** · Space jump · double-tap W sprint · E
inventory & crafting · 1–9 hotbar · H Survival Guide · C first/third
person · Z player action · Esc pause. Touch controls appear on phones.
Bed Wars and Egg Wars spawn you on a clear safe spot (never inside a
block) and their bots fortify, bridge, raid, retreat and heal. Quests
show step-by-step instructions and live progress; Survival has the
step-by-step guide. Playing earns 10 coins every 10 minutes, spent on
capes, trails, actions and player looks.

There is no Nether content, no chat, and no friends/social system.
# jed
