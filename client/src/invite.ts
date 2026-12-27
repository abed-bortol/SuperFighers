// Playing with friends: opening or joining a room, and the panel with the code, the link and the QR code.
import qrcode from 'qrcode-generator';
import { CODE_SIZE, PERSON, roomCode, type Seat } from '../../shared/protocol.ts';
import { button, face, make, seatName } from './menu.ts';

export function drawEntry(box: HTMLElement, said: string, act: { create: () => void; join: (code: string) => void; alone: () => void; keys: () => void }) {
  const inner = make('div', 'panel entry'), form = make('form', 'join'), code = make('input'), go = make('button', '', 'Join'), why = make('p', 'why', said); why.setAttribute('role', 'status');
  Object.assign(code, { placeholder: 'Room code', autocomplete: 'off', spellcheck: false }); code.setAttribute('aria-label', 'Room code or invite link'); go.type = 'submit';
  form.onsubmit = e => { e.preventDefault(); const c = roomCode(code.value); if (c) act.join(c); else { why.textContent = `A room code has ${CODE_SIZE} letters. Check it and try again.`; code.focus(); } };
  form.append(code, go);
  inner.append(make('h2', '', 'Play with friends'), why, button('Create a room', act.create, 'go'), form, button('Play on this computer', act.alone), button('Settings', act.keys)); box.replaceChildren(inner); box.hidden = false;
}

/** The addresses friends can open. "localhost" only works on this computer, so use its network address instead. */
export function inviteLinks(room: string, lan: string[]): string[] {
  const own = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const at = own && lan.length ? lan.map(ip => `${location.protocol}//${ip}${location.port ? ':' + location.port : ''}`) : [location.origin];
  return at.map(a => `${a}/?room=${room}`);
}

export function qrPicture(text: string) {
  const qr = qrcode(0, 'M'); qr.addData(text); qr.make();
  const n = qr.getModuleCount(), edge = 4, px = 6, cv = make('canvas', 'qr'); cv.width = cv.height = (n + edge * 2) * px;
  const g = cv.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = '#000';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) g.fillRect((x + edge) * px, (y + edge) * px, px, px);
  cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'QR code of the invite link'); return cv;
}

export function drawInvite(box: HTMLElement, room: string, links: string[], pick: number, seats: Seat[], me: number, act: { pick: (i: number) => void; done: () => void }) {
  const inner = make('div', 'panel invite'), left = make('div', 'share'), url = links[pick] ?? links[0], link = make('input'), copy = button('Copy the link', async () => {
    let ok = false; // the modern way to copy is not allowed on plain network addresses
    try { await navigator.clipboard.writeText(url); ok = true; } catch { link.select(); try { ok = document.execCommand('copy'); } catch { /* the link stays selected */ } }
    copy.textContent = ok ? 'Copied' : 'Press Ctrl+C'; setTimeout(() => { copy.textContent = 'Copy the link'; }, 1500);
  });
  link.readOnly = true; link.value = url; link.setAttribute('aria-label', 'Invite link'); link.onfocus = () => link.select();
  const code = make('p', 'code', room); code.setAttribute('aria-label', `Room code ${[...room].join(' ')}`);
  left.append(make('h2', '', 'Room code'), code, link, copy);
  if (links.length > 1) {
    const s = make('select'); s.setAttribute('aria-label', 'Network address'); links.forEach((l, i) => s.add(new Option(`Address ${i + 1}: ${new URL(l).hostname}`, String(i), false, i === pick))); s.onchange = () => act.pick(Number(s.value));
    left.append(s, make('p', 'why', 'If friends cannot open the link, try another address.'));
  }
  const list = make('ul', 'here'); seats.forEach((s, i) => { if (s.kind !== PERSON) return; const li = make('li'); li.append(face(s.crew), make('b', '', seatName(s, i, me, true))); list.append(li); });
  left.append(list, button('Set up the match', act.done, 'go')); inner.append(left, qrPicture(url)); box.replaceChildren(inner); box.hidden = false;
}
