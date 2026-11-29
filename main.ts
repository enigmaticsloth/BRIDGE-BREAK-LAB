import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const source = fileURLToPath(new URL(".", import.meta.url));
const destination = resolve(process.env.MAKEFUN_OUTPUT_DIR || "/output");
if (existsSync(destination) && readdirSync(destination).length) {
  throw new Error("Choose an empty MAKEFUN_OUTPUT_DIR so old files cannot enter the dossier.");
}
mkdirSync(destination, { recursive: true });
for (const directory of ["game", "screenshots"]) {
  cpSync(join(source, directory), join(destination, directory), { recursive: true });
}
const dossier = buildDossier(destination, {
  text_max_bytes: 163840,
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
  screenshots: { max: 4, max_bytes: 262144 }
});
writeFileSync(join(destination, "dossier.json"), dossier);
