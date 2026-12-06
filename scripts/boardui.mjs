// Runs the BoardUI CLI with its telemetry turned off, on any OS.
//   npm run boardui -- add select tabs
// Files land where boardui.json says (src/components/board, src/lib/board,
// src/styles/board). After an add, delete the .cursor/ folder and AGENTS.md the
// CLI writes; this repo does not use them.
import { spawnSync } from 'node:child_process';

const result = spawnSync('npx', ['-y', 'boardui@latest', ...process.argv.slice(2)], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: { ...process.env, BOARDUI_TELEMETRY_DISABLED: '1' },
});
process.exit(result.status ?? 1);
