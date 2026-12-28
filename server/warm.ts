// A program that has just started is slow until its busiest parts have run for a while. On a small server
// that would be felt in the first match, so it plays a little by itself first, in small bites.
import { botInput, newBrain } from '../shared/bots.ts';
import { newMatch } from '../shared/match.ts';
import { MAPS } from '../shared/map.ts';
import { navOf } from '../shared/nav.ts';
import { asList, changes, packWorld } from '../shared/protocol.ts';
import { step } from '../shared/sim.ts';

const TICKS = 1800, BITE = 10, EVERY_MS = 100;
/** `playing` tells when real people are in a match: then it keeps out of their way. */
export function warmUp(playing: () => boolean) {
  const w = newMatch(0, [1, 1, 1, 2, 2, 2, 0, 0], 0), brains = w.fighters.map(() => newBrain(2)); let map = 0, list: unknown[] | undefined;
  const timer = setInterval(() => {
    if (playing()) return;
    if (map < MAPS.length) { navOf(map++); return; } // the ways through each map, once
    for (let i = 0; i < BITE; i++) { step(w, brains.map((b, k) => botInput(w, k, b))); if (i & 1) { const next = asList(packWorld(w)); JSON.stringify(changes(list, next)); list = next; } }
    if (w.tick > TICKS) clearInterval(timer);
  }, EVERY_MS);
  return timer;
}
