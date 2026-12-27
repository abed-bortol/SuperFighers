// Which key does what, for player 1 and for player 2 on the same keyboard.
/** In the order of the bits in `Btn`. */
export const ACTIONS = ['Left', 'Right', 'Jump, climb, aim up', 'Crouch, aim down', 'Attack', 'Block, grab', 'Shoot', 'Throw'];
/** `one`: player 1, everywhere: alone, online and with two on one keyboard. `two`: player 2 on the same keyboard. */
export type KeySet = 'one' | 'two';
type Keys = Record<KeySet, string[][]>;
const first = () => [['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight'], ['KeyW', 'ArrowUp', 'Space'], ['KeyS', 'ArrowDown'], ['KeyF'], ['KeyG'], ['KeyH'], ['KeyJ']];
export const standardKeys = (): Keys => ({ one: first(), two: [4, 6, 8, 5, 7, 9, 1, 3].map(n => ['Numpad' + n, 'Digit' + n]) });

const whole = (q: unknown): q is string[][] => Array.isArray(q) && q.length === ACTIONS.length && q.every(c => Array.isArray(c) && c.length > 0 && c.every(x => typeof x === 'string'));
/** Saved keys, or nothing if they make no sense. Player 1 once had other keys for playing alone (`solo`): keep whatever was changed there too. */
function restore(k: any): Keys | undefined {
  if (!whole(k?.one) || !whole(k?.two)) return; const keys: Keys = { one: k.one, two: k.two }, usual = first();
  if (whole(k.solo)) k.solo.forEach((c: string[], i: number) => {
    const others = [...keys.one.filter((_, n) => n !== i), ...keys.two].flat();
    if (keys.one[i].join() === usual[i].join() && c.join() !== usual[i].join() && !c.some(x => others.includes(x))) keys.one[i] = c;
  });
  // A key that may no longer be used makes place for a standard one that is free
  for (const s of ['one', 'two'] as const) for (let i = 0; i < ACTIONS.length; i++) {
    const good = keys[s][i].filter(c => !forbidden(c)); if (good.length === keys[s][i].length) continue;
    const busy = [...keys.one, ...keys.two].flat(); keys[s][i] = good.length ? good : standardKeys()[s][i].filter(c => !busy.includes(c)); if (!keys[s][i].length) return;
  }
  return keys;
}
export class KeyBook {
  keys = standardKeys();
  /** What is printed on keys that were chosen, for keyboards that are not laid out like an American one. */
  printed: Record<string, string> = {};
  constructor(saved: string | null, private save: (text: string) => void) {
    try { const s = JSON.parse(saved ?? 'null'); const k = restore(s?.keys); if (k) { this.keys = k; if (s.printed && typeof s.printed === 'object') this.printed = s.printed; } } catch { /* ignore bad data */ }
  }
  /** The buttons a key presses, as bits. */
  bits(set: KeySet, code: string) { let b = 0; this.keys[set].forEach((c, i) => { if (c.includes(code)) b |= 1 << i; }); return b; }
  reset() { this.keys = standardKeys(); this.printed = {}; this.store(); }
  /** Give an action a new key. If the key was busy, the two swap, so nothing is ever left without a key. Returns what happened, if anything. */
  change(set: KeySet, action: number, code: string, key = '') {
    const old = this.keys[set][action].filter(c => c !== code); let said = '';
    for (const s of ['one', 'two'] as const) this.keys[s].forEach((c, i) => {
      if ((s === set && i === action) || !c.includes(code)) return;
      const rest = c.filter(x => x !== code); this.keys[s][i] = rest.length ? rest : old;
      if (!rest.length) said = `That key was in use, so it swapped with "${ACTIONS[i]}"${s === set ? '' : ` of player ${s === 'one' ? 1 : 2}`}.`;
    });
    this.keys[set][action] = [code]; if (key.length === 1 && key.trim() && !/^(Digit|Numpad)/.test(code)) this.printed[code] = key.toUpperCase(); this.store(); return said;
  }
  private store() { this.save(JSON.stringify({ keys: this.keys, printed: this.printed })); }
  private name(code: string) {
    const arrows: Record<string, string> = { ArrowLeft: '\u2190', ArrowRight: '\u2192', ArrowUp: '\u2191', ArrowDown: '\u2193' };
    return this.printed[code] ?? arrows[code] ?? code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ').replace(/([a-z])([A-Z])/g, '$1 $2');
  }
  /** The names of an action's keys, for the settings. The numbers above the letters and those on the right are different keys, so say which. */
  names(set: KeySet, action: number) {
    const c = this.keys[set][action], both = (x: string) => c.includes(x.replace('Numpad', 'Digit')) && c.includes(x.replace('Digit', 'Numpad'));
    return c.filter(x => !(/^Numpad\d/.test(x) && both(x))).map(x => { const n = /^(Digit|Numpad)(\d)$/.exec(x); return n ? `${n[2]} (${both(x) ? 'top or right' : n[1] === 'Digit' ? 'top' : 'right'})` : this.name(x); });
  }
  /** A short name for the help and the keys shown in the game: "4", or "Num 4" when only the one on the right works. */
  short(set: KeySet, action: number) { const c = this.keys[set][action]; return this.name(c.find(x => !x.startsWith('Numpad')) ?? c[0]); }
}
/** Keys the browser or the game needs for something else. */
export const forbidden = (code: string) => !code || /^(Escape|Tab|Enter|NumpadEnter|F\d+|Control|Meta|Alt|OS|ContextMenu|CapsLock|NumLock|ScrollLock|PrintScreen|Pause|Browser|Audio|Media|Launch)/.test(code);
