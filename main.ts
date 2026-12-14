// Emberfall Tactics hand-in: stage the playable game and its four
// screenshots into the output folder, then seal them with a dossier
// built by the kit library under this bounty's caps.
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const dossier = buildDossier(here, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});

mkdirSync(outDir, { recursive: true });
for (const part of ['game', 'screenshots']) {
  rmSync(join(outDir, part), { recursive: true, force: true });
  cpSync(join(here, part), join(outDir, part), { recursive: true });
}
writeFileSync(join(outDir, 'dossier.json'), dossier);

console.log(
  `Emberfall Tactics staged in ${outDir}: game/, screenshots/, ` +
  `dossier.json (${dossier.length} bytes).`
);
