// LAST LIGHT AT TANJUNG API — 7 tides, 18 species, 6 regulars, 24 lures & gear,
// 1 dawn auction. A fishing campaign (Node 22, standard library only): Laras
// keeps the dawn auction stall at Tanjung Api harbour and has seven tides of
// light — six casts a tide, dawn to night — to fill the festival order before
// Pak Darto's ferry leaves. Species keep spots and hours, bites must be read
// (nibble, tap-tap, the slow pull), fights are reeled in the calm and given
// line in the surge, six named regulars wait on orders, and between tides she
// drafts 1 of 3 lures and gear (sets of two switch a bonus on) and shops at
// the stall. The game is this directory's game/ folder: plain static files a
// desktop browser loads offline (game/index.html, its ES modules, and Three.js
// vendored under game/lib/, no network request). This program hands it in: it
// copies game/ and screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Screenshots (shots.json): the tide-6 dusk tuna fight, a dawn reef bite being
// read, the between-tide draft and shop, and the S-grade dawn auction debrief
// — all real renders of the game's own code.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps: only text_max_bytes shapes the bytes; the others refuse
// an entry the scorer would refuse (more than 4 screenshots or one over 256 KiB;
// more than 993 files in game/ or 48 MiB of game files, in all, or a path under
// game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused: ${err.message}`);
    process.exit(1);
  }
  throw err;
}
console.log(`dossier written (caps: ${DOSSIER_MAX_BYTES} bytes, ${DOSSIER_MAX_IMAGES} images, game path ${GAME_PATH_MAX_BYTES}, index ${INDEX_HTML_MAX_BYTES})`);
