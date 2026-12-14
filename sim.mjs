// Headless balance check: loads the pure rule files (no canvas) and plays
// whole games across seeds. Auto-played heroes should sometimes win and
// sometimes fall; passive heroes must always lose; every game must end.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const here = dirname(fileURLToPath(import.meta.url));
const sandbox = { window: {}, console };
sandbox.window = sandbox; // classic scripts attach to window.EF
vm.createContext(sandbox);
for (const file of ['rng.js', 'maps.js', 'units.js', 'state.js', 'combat.js', 'ai.js']) {
  vm.runInContext(readFileSync(join(here, 'game', 'src', file), 'utf8'), sandbox, { filename: file });
}
const { ai } = sandbox.EF;

let wins = 0, losses = 0, unfinished = 0, passiveLosses = 0;
const seeds = [];
for (let i = 1; i <= 60; i++) seeds.push('EMBER-' + i);
seeds.push('EMBER-7', 'ashfall', 'shrine-keeper', 'wave-three');

for (const seed of seeds) {
  const auto = ai.runSim(seed, 'auto');
  if (auto.result === 'won') wins++;
  else if (auto.result === 'lost') losses++;
  else unfinished++;
  const passive = ai.runSim(seed, 'passive');
  if (passive.result === 'lost') passiveLosses++;
  else unfinished++;
}

console.log(`auto heroes:    ${wins} wins, ${losses} losses over ${seeds.length} seeds`);
console.log(`passive heroes: ${passiveLosses}/${seeds.length} losses (must be all)`);
console.log(`unfinished games: ${unfinished} (must be 0)`);
const sample = ai.runSim('EMBER-7', 'auto');
console.log('EMBER-7 auto sample:', JSON.stringify(sample));
if (unfinished > 0 || passiveLosses !== seeds.length || wins === 0 || losses === 0) {
  console.error('SIM CHECK FAILED');
  process.exit(1);
}
console.log('SIM CHECK PASSED');
