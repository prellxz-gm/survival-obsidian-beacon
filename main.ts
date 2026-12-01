// main.ts — Obsidian Shore entry program for make.fun.
// Copies game/ and screenshots/ from this repository into the output
// directory and writes dossier.json with buildDossier from the kit's
// vendor/makefun-game.ts. Node 22 standard library only, no network,
// deterministic: two runs write byte-identical output.
//
// The grader runs this program twice; both runs must write the same bytes.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.

import { buildDossier } from './vendor/makefun-game.ts';
import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// The bounty gate's caps, exactly as the competition states them.
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function countEntries(dir) {
  let files = 0;
  let bytes = 0;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) {
      const sub = countEntries(p);
      files += sub.files; bytes += sub.bytes;
    } else {
      files += 1; bytes += st.size;
    }
  }
  return { files, bytes };
}

function main() {
  const gameSrc = join(repoRoot, 'game');
  const shotsSrc = join(repoRoot, 'screenshots');
  if (!existsSync(join(gameSrc, 'index.html'))) {
    throw new Error('game/index.html is missing from the repository');
  }
  if (!existsSync(shotsSrc)) {
    throw new Error('screenshots/ is missing from the repository');
  }
  const shotFiles = readdirSync(shotsSrc).filter((n) => !n.startsWith('.'));
  if (shotFiles.length < 3 || shotFiles.length > 4) {
    throw new Error('screenshots/ must hold 3 or 4 images, found ' + shotFiles.length);
  }

  // mkdir-only: the output directory is created, never wiped.
  mkdirSync(outDir, { recursive: true });
  mkdirSync(join(outDir, 'game'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });

  // Pure copy: no game logic runs here, the game ships as written.
  cpSync(gameSrc, join(outDir, 'game'), { recursive: true });
  cpSync(shotsSrc, join(outDir, 'screenshots'), { recursive: true });

  const dossier = Buffer.from(buildDossier(outDir, DOSSIER_CAPS));
  writeFileSync(join(outDir, 'dossier.json'), dossier);

  // Determinism self-check: rebuild from /output and refuse on any drift.
  const rebuilt = Buffer.from(buildDossier(outDir, DOSSIER_CAPS));
  if (!dossier.equals(rebuilt)) {
    throw new Error('dossier is not deterministic: second build differs from the first');
  }

  const game = countEntries(join(outDir, 'game'));
  const shots = countEntries(join(outDir, 'screenshots'));
  console.log('Obsidian Shore entry written to ' + outDir);
  console.log('game/: ' + game.files + ' files, ' + game.bytes + ' bytes');
  for (const name of readdirSync(join(outDir, 'screenshots')).sort()) {
    const st = statSync(join(outDir, 'screenshots', name));
    console.log('screenshot: ' + name + ' (' + st.size + ' bytes)');
  }
  console.log('screenshots/: ' + shots.files + ' files, ' + shots.bytes + ' bytes');
  console.log('dossier.json: ' + dossier.length + ' bytes (deterministic)');
}

main();
