// Commands typed in the cheat box: press Enter twice while playing. Add new ones to COMMANDS.
import { blowDrum, mapOf } from './arms.ts';
import { MAPS } from './map.ts';
import { FIGHT } from './match.ts';
import type { World } from './sim.ts';

export const LONGEST = 30;
/** The number painted on a drum, counting from 1; 0 for a crate. */
export const drumNumber = (map: number, prop: number) => MAPS[map].props[prop].drum ? MAPS[map].props.slice(0, prop + 1).filter(p => p.drum).length : 0;

/** What to type, and what it does. Each returns what to tell the one who typed it. */
const COMMANDS: { is: RegExp; run: (w: World, ...parts: string[]) => string }[] = [
  { is: /^boom(\d+)$/, run: (w, n) => { // that fire barrel explodes, also when someone carries it
    const all = mapOf(w).props.flatMap((p, i) => p.drum ? [i] : []), i = all[+n - 1];
    if (i === undefined) return `There is no fire barrel ${+n}. This map has 1 to ${all.length}.`;
    if (w.props[i].hp <= 0 && !w.props[i].fuse) return `Fire barrel ${+n} is already gone.`;
    blowDrum(w, i, -1, true); return `Boom! Fire barrel ${+n}.`;
  } },
];
/** Do what was typed. Only where the real match runs: on the server, or on this computer when playing without one. */
export function cheat(w: World, typed: string): string {
  const text = typed.slice(0, LONGEST).toLowerCase().replace(/\s/g, '');
  for (const c of COMMANDS) { const m = c.is.exec(text); if (m) return w.match && w.match.phase !== FIGHT ? 'Wait until the round starts.' : c.run(w, ...m.slice(1)); }
  return 'Unknown command.';
}
