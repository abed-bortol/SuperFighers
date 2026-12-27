// The settings screen: sound and keys.
import { ACTIONS, type KeyBook, type KeySet } from './keybook.ts';
import { button, make } from './menu.ts';
import type { Sound } from './sound.ts';

export interface Waiting { set: KeySet; action: number }
export function drawKeys(box: HTMLElement, book: KeyBook, wait: Waiting | undefined, said: string, sound: Sound, effects: { on: boolean; can: boolean; slow: boolean; set: (on: boolean) => void }, act: { pick: (w: Waiting) => void; reset: () => void; done: () => void }) {
  const keep = (document.activeElement as HTMLElement | null)?.dataset?.key;
  const inner = make('div', 'panel keyset'), table = make('table'), head = make('tr'), top = make('thead'), body = make('tbody'), sets: [KeySet, string, string][] = [['one', 'Player 1', 'also alone and online'], ['two', 'Player 2', 'on the same keyboard']];
  head.append(make('td')); for (const [, name, more] of sets) { const h = make('th', '', name); h.scope = 'col'; h.append(make('small', '', more)); head.append(h); } top.append(head);
  ACTIONS.forEach((name, action) => {
    const row = make('tr'), h = make('th', '', name); h.scope = 'row'; row.append(h);
    for (const [set, who] of sets) {
      const on = wait?.set === set && wait.action === action, text = on ? 'Press a key' : book.names(set, action).join(' or '), b = make('button', on ? 'on' : '', text), cell = make('td'); b.dataset.key = set + action; b.setAttribute('aria-label', `${who}, ${name}: ${text}`); b.onclick = () => act.pick({ set, action }); cell.append(b); row.append(cell);
    }
    body.append(row);
  });
  table.append(top, body); const line = make('p', 'why', wait ? `${said}Press the new key for "${ACTIONS[wait.action]}". Esc keeps the old one.` : said || (effects.slow ? 'The effects were turned off because this computer was too slow for them. You can turn them on again. ' : '') + 'Click a key to change it. Numbers: "top" is above the letters, "right" is the number pad.'); line.setAttribute('role', 'status');
  const noise = make('div', 'noise'), box1 = make('input'), slide = make('input'), a = make('label'), b = make('label'); Object.assign(box1, { type: 'checkbox', checked: sound.on }); Object.assign(slide, { type: 'range', min: '0', max: '100', step: '5' }); slide.value = String(Math.round(sound.volume * 100)); slide.disabled = !sound.on;
  box1.onchange = () => { sound.set(box1.checked); slide.disabled = !box1.checked; sound.play('take'); }; slide.oninput = () => sound.set(true, Number(slide.value) / 100); slide.onchange = () => sound.play('gun1'); box1.dataset.key = 'on'; slide.dataset.key = 'vol';
  a.append(box1, 'Sound'); b.append('Volume', slide); noise.append(a, b);
  const c = make('label'), fx = make('input'); Object.assign(fx, { type: 'checkbox', checked: effects.on, disabled: !effects.can }); fx.dataset.key = 'fx'; fx.onchange = () => effects.set(fx.checked); c.append(fx, 'Effects'); noise.append(c);
  const top2 = make('div', 'top2'); top2.append(make('h2', '', 'Settings'), noise, button('Standard keys', act.reset), button('Done', act.done, 'go')); inner.append(top2, line, table); box.replaceChildren(inner); box.hidden = false;
  if (keep) box.querySelector<HTMLElement>(`[data-key="${keep}"]`)?.focus();
}
