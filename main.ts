// Ember Isles hand-in program.
//
// The grader runs this file twice in a sandbox with a read-only repository
// and a writable output directory. It copies the playable game and the
// maker's screenshots across exactly as they sit in the repo, then asks the
// kit's own buildDossier to write dossier.json from those copies, so the
// dossier the judge reads is byte-for-byte the one the gate rebuilds.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output, which is
// how the maker playtests the hand-in locally before entering it.
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// Caps named by this bounty's gate: dossier text, screenshot count and
// size, and the game tree's file, byte and path limits.
const GATE_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  cpSync(join(repoRoot, name), join(outputDir, name), { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
copyTree('game');
copyTree('screenshots');
const dossier = buildDossier(outputDir, GATE_CAPS);
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log(`Ember Isles handed in: game/, screenshots/ and dossier.json (${dossier.length} bytes) in ${outputDir}`);
