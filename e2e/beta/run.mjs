// npm run beta: looks at what was typed after it before Playwright starts. A second --config would
// otherwise win, and with it nothing of this folder's guard.
import { spawnSync } from 'node:child_process';
import { refuseRecording } from './settings.mjs';

const args = ['test', '-c', 'playwright.beta.config.mjs', ...process.argv.slice(2)];
try { refuseRecording(['', '', ...args]); } catch (error) { console.error(error.message); process.exit(1); }
process.exit(spawnSync('playwright', args, { stdio: 'inherit' }).status ?? 1);
