// Commands typed in the cheat box: press Enter twice while playing. Add new ones to COMMANDS.
import { blowDrum, fullCount, mapOf } from './arms.ts';
import { MAPS } from './map.ts';
import { FIGHT } from './match.ts';
import { FULL, POWERS } from './powers.ts';
import { hurt, revive, type Fighter, type World } from './sim.ts';
import { RPG } from './weapons.ts';

export const LONGEST = 30;
/** The number painted on a drum, counting from 1; 0 for a crate. */
export const drumNumber = (map: number, prop: number) => MAPS[map].props[prop].drum ? MAPS[map].props.slice(0, prop + 1).filter(p => p.drum).length : 0;

const drums = (w: World) => mapOf(w).props.flatMap((p, i) => p.drum ? [i] : []), whole = (w: World, i: number) => w.props[i].hp > 0 || w.props[i].fuse > 0;

/** What to type, and what it does. Each returns what to tell the one who typed it. `me`: their fighter; `alive`: only while standing. */
const COMMANDS: { is: RegExp; run: (w: World, me: Fighter, n: string) => string; alive?: true }[] = [
  { is: /^boom(\d+)$/, run: (w, _, n) => { // that fire barrel explodes, also when someone carries it
    const all = drums(w), i = all[+n - 1];
    if (i === undefined) return `There is no fire barrel ${+n}. This map has 1 to ${all.length}.`;
    if (!whole(w, i)) return `Fire barrel ${+n} is already gone.`;
    blowDrum(w, i, -1, true); return `Boom! Fire barrel ${+n}.`;
  } },
  { is: /^bigbang$/, run: w => { const all = drums(w).filter(i => whole(w, i)); for (const i of all) blowDrum(w, i, -1, true); return all.length ? 'Big bang!' : 'All fire barrels are already gone.'; } },
  { is: /^aspirine?$/, alive: true, run: (_, me) => { if (me.health >= 100) return 'Your health is already full.'; me.health = 100; return 'Full health.'; } },
  { is: /^myr[bp]g$/, alive: true, run: (_, me) => { me.gun = RPG; me.ammo = fullCount(RPG); me.aimT = 0; me.burst = Math.min(me.burst, -1); return 'You have an RPG.'; } },
  { is: /^reload$/, alive: true, run: (_, me) => { if (!me.gun || !me.ammo) return 'You have no weapon to reload.'; if (me.ammo >= fullCount(me.gun)) return 'Your weapon is already full.'; me.ammo = fullCount(me.gun); return 'Reloaded.'; } },
  { is: /^power$/, alive: true, run: (_, me) => { if (!me.power) return 'Powers are off. Switch them on in the lobby.'; if (me.charge >= FULL) return 'Your power is already full.'; me.charge = FULL; return `${POWERS[me.power].name} is ready. Press block twice.`; } },
  { is: /^revive$/, run: (w, me) => { if (!me?.active) return 'You are not in this round.'; if (me.mode !== 'ko') return 'You are still standing.'; revive(w, w.fighters.indexOf(me)); return 'You are back!'; } },
  { is: /^gg$/, alive: true, run: (w, me) => { const others = w.fighters.filter(o => o !== me && o.active && o.mode !== 'ko'); for (const o of others) hurt(w, o, 999, Math.sign(o.x - me.x) || 1); return others.length ? 'Good game!' : 'Nobody else is standing.'; } },
];
/** Do what the player in place `slot` typed. Only where the real match runs: on the server, or on this computer when playing without one. */
export function cheat(w: World, typed: string, slot: number): string {
  const text = typed.slice(0, LONGEST).toLowerCase().replace(/\s/g, ''), me = w.fighters[slot];
  for (const c of COMMANDS) {
    const m = c.is.exec(text); if (!m) continue; if (w.match && w.match.phase !== FIGHT) return 'Wait until the round starts.';
    return c.alive && (!me?.active || me.mode === 'ko') ? 'You are out. Wait for the next round.' : c.run(w, me, m[1]);
  }
  return 'Unknown command.';
}
