// Starfall Court — hand-in program for the make.fun best card game bounty.
//
// The grader runs this file with Node 22 in a fresh container: the
// repository is read-only, /output is writable, and there is no network.
// The job is deliberately small — copy the playable static game (game/)
// and its screenshots (screenshots/) into the output directory, then ask
// the kit's buildDossier to describe them in dossier.json. The gate
// rebuilds that dossier from the same files and compares byte for byte,
// so this program must be deterministic: no timestamps, no randomness,
// no environment reads beyond the output override below.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output, which is
// how the hand-in is rehearsed locally:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Both halves of the entry are required; fail loudly rather than hand in
// a dossier that describes a game nobody can open.
for (const part of ['game', 'screenshots']) {
  const from = join(repoRoot, part);
  if (!existsSync(from)) {
    throw new Error(`Starfall Court hand-in: ${part}/ is missing from the repository`);
  }
  mkdirSync(join(outputDir, part), { recursive: true });
  cpSync(from, join(outputDir, part), { recursive: true });
}

// Caps are this bounty's own: dossier text budget, at most four
// screenshots of 256 KiB each, and the game tree's file/byte ceilings.
const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});

writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log(
  `Starfall Court: game/, screenshots/ and dossier.json (${dossier.length} bytes) written to ${outputDir}`,
);
