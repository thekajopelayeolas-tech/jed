// Standalone client build for the Voxelcraft rebuild.
//
// Bundles the React client (entry: client/src/main.tsx, loaded by
// client/index.html) into dist/ with Bun, processing the Tailwind CSS the
// same way the original build did. No Muse space SDK is involved.
import tailwindPlugin from "bun-plugin-tailwind";
import { copyFileSync, mkdirSync, cpSync } from "node:fs";

const result = await Bun.build({
  entrypoints: ["./client/src/main.tsx"],
  outdir: "./dist/assets",
  target: "browser",
  minify: true,
  naming: "index-[hash].[ext]",
  plugins: [tailwindPlugin],
});

if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}

const js = result.outputs.find((o) => o.path.endsWith(".js"));
const css = result.outputs.find((o) => o.path.endsWith(".css"));
if (!js || !css) {
  console.error("Build did not produce both a JS and a CSS bundle.");
  process.exit(1);
}

const jsName = js.path.split("/").pop();
const cssName = css.path.split("/").pop();
const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no" />
    <meta name="color-scheme" content="light dark" />
    <link rel="icon" href="data:," />
    <title>Voxelcraft</title>
    <link rel="stylesheet" href="./assets/${cssName}" />
    <script src="./assets/${jsName}" type="module"></script>
  </head>
  <body>
    <div data-generated-space-root=""></div>
  </body>
</html>
`;
mkdirSync("./dist", { recursive: true });
try { cpSync("./client/assets/tropical-island", "./dist/assets/tropical-island", { recursive: true }); } catch (error) { console.error("Failed to copy tropical island assets:", error); }
try { cpSync("./client/assets/alex", "./dist/assets/alex", { recursive: true }); } catch (error) { console.error("Failed to copy Alex 2 asset:", error); }
try { cpSync("./client/assets/models", "./dist/assets/models", { recursive: true }); } catch (error) { console.error("Failed to copy 3D assets:", error); }
try { cpSync("./client/assets/skins", "./dist/assets/skins", { recursive: true }); } catch (error) { console.error("Failed to copy skin images:", error); }
try { copyFileSync("./icon.webp", "./dist/icon.webp"); } catch { /* icon is optional */ }
await Bun.write("./dist/index.html", html);
console.log("Built dist/index.html");
