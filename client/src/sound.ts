// Every sound is made here out of noise and simple tones; there are no recordings and no music.
type Ctx = BaseAudioContext;
type At = { c: Ctx; out: AudioNode; t: number };

const noises = new WeakMap<Ctx, AudioBuffer>();
function noiseOf(c: Ctx) {
  let b = noises.get(c); if (b) return b;
  b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  noises.set(c, b); return b;
}
/** Loud at once, then fading away. */
function shape(a: At, vol: number, late: number, dur: number, rise = .002) {
  const g = a.c.createGain(), t = a.t + late; g.gain.setValueAtTime(0, a.t); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + rise); g.gain.exponentialRampToValueAtTime(.0005, t + rise + dur); g.gain.linearRampToValueAtTime(0, t + rise + dur + .01); g.connect(a.out); return g;
}
/** Filtered noise: bangs, hisses, whooshes. The filter slides from one pitch to the other. */
function hiss(a: At, vol: number, dur: number, from: number, to: number, kind: BiquadFilterType = 'lowpass', late = 0, q = .8, rise = .002) {
  const s = a.c.createBufferSource(), f = a.c.createBiquadFilter(), t = a.t + late; s.buffer = noiseOf(a.c); s.loop = true; f.type = kind; f.Q.value = q;
  f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur); s.connect(f).connect(shape(a, vol, late, dur, rise)); s.start(t, Math.random()); s.stop(t + dur + rise + .03);
}
/** A tone that slides from one pitch to the other: thumps, clicks, rings. */
function tone(a: At, vol: number, dur: number, from: number, to = from, kind: OscillatorType = 'sine', late = 0, rise = .002) {
  const o = a.c.createOscillator(), t = a.t + late; o.type = kind; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + dur); o.connect(shape(a, vol, late, dur, rise)); o.start(t); o.stop(t + dur + rise + .03);
}
const shot = (snap: number, body: number, dur: number, low: number, bright: number) => (a: At) => { hiss(a, snap, .035, 7000, 2500, 'highpass'); hiss(a, body, dur, bright, 280); tone(a, body * .9, dur * .7, low * 2.6, low, 'triangle'); };

export const SOUNDS = {
  // Guns, in the order of the gun numbers
  gun1: shot(.35, .55, .12, 90, 3200), gun2: shot(.28, .4, .07, 120, 3800), gun3: shot(.5, .9, .26, 58, 2600),
  gun4: (a: At) => { shot(.5, 1, .3, 50, 2000)(a); hiss(a, .22, .05, 2500, 1500, 'bandpass', .34, 3); hiss(a, .25, .05, 1800, 2600, 'bandpass', .44, 3); }, // and the pump
  gun5: (a: At) => { shot(.6, .95, .2, 65, 5200)(a); hiss(a, .22, .7, 1600, 250, 'lowpass', .06); },
  gun6: (a: At) => { tone(a, .7, .16, 160, 48); hiss(a, .6, .55, 700, 3200, 'bandpass', 0, .7, .03); },
  gun7: (a: At) => { hiss(a, 1.3, .24, 500, 1500, 'bandpass', 0, .6, .03); hiss(a, 1, .26, 300, 160, 'lowpass', 0, .7, .02); },
  gun8: shot(.34, .52, .1, 85, 3000), gun15: shot(.3, .46, .08, 75, 2500),
  boom: (a: At) => { hiss(a, 1.1, .9, 2600, 60); tone(a, 1, .55, 130, 28); hiss(a, .25, .5, 5000, 900, 'bandpass', .05); },
  crash: (a: At) => { hiss(a, .9, .5, 1400, 90); tone(a, .8, .3, 110, 40); tone(a, .16, .5, 410, 380, 'square', .01); tone(a, .12, .4, 633, 600, 'square', .02); },
  spark: (a: At) => { tone(a, .22, .18, 1900, 1750, 'square'); tone(a, .14, .24, 2730, 2600); hiss(a, .2, .05, 6000, 4000, 'highpass'); },
  thunder: (a: At) => { hiss(a, 1, .18, 5000, 900); hiss(a, .8, 1.7, 700, 50, 'lowpass', .06); hiss(a, .4, 1.1, 260, 60, 'lowpass', .5, .8, .2); },
  rumble: (a: At) => { hiss(a, 1.3, 2.2, 300, 50, 'lowpass', .5, .8, .5); },
  glass: (a: At) => { hiss(a, .4, .1, 7000, 3500, 'highpass'); [2900, 3700, 4600, 5400, 3300].forEach((f, i) => tone(a, .1, .16 + i * .03, f, f * .97, 'sine', i * .035)); },
  wood: (a: At) => { hiss(a, .6, .14, 1600, 350, 'bandpass'); tone(a, .4, .09, 230, 110, 'triangle'); hiss(a, .3, .07, 2200, 800, 'bandpass', .07, 2); hiss(a, .2, .06, 1800, 700, 'bandpass', .14, 2); },
  splash: (a: At) => { hiss(a, .55, .5, 2400, 500, 'bandpass', 0, .6, .02); hiss(a, .25, .6, 5000, 1500, 'highpass', .08, .6, .04); },
  // Moving and fighting
  jump: (a: At) => hiss(a, .32, .12, 500, 1100, 'bandpass', 0, 1.2, .015), land: (a: At) => { hiss(a, .22, .07, 700, 180); tone(a, .2, .07, 110, 60); },
  dash: (a: At) => hiss(a, .75, .26, 450, 1700, 'bandpass', 0, 1, .05), swing: (a: At) => hiss(a, .6, .11, 900, 2300, 'bandpass', 0, 1.4, .02),
  hit: (a: At) => { hiss(a, .5, .08, 1900, 400); tone(a, .5, .09, 170, 70, 'triangle'); }, heavy: (a: At) => { hiss(a, .75, .15, 2300, 250); tone(a, .8, .17, 150, 42, 'triangle'); },
  block: (a: At) => { tone(a, .22, .08, 520, 420, 'triangle'); hiss(a, .3, .05, 1500, 900, 'bandpass', 0, 2); }, grab: (a: At) => { hiss(a, .26, .1, 600, 1000, 'bandpass', 0, 1, .02); tone(a, .2, .08, 140, 190, 'triangle', .04); },
  out: (a: At) => { tone(a, .4, .5, 330, 75, 'triangle'); hiss(a, .3, .2, 900, 200, 'lowpass', .3); }, throw: (a: At) => hiss(a, .65, .18, 600, 1900, 'bandpass', 0, 1.2, .04),
  take: (a: At) => { hiss(a, .7, .03, 3000, 2000, 'bandpass', 0, 3); hiss(a, .8, .04, 2000, 3200, 'bandpass', .08, 3); tone(a, .12, .06, 700, 900, 'triangle', .08); },
  empty: (a: At) => { tone(a, .16, .05, 1400, 1100, 'square'); tone(a, .12, .06, 900, 700, 'square', .16); hiss(a, .2, .05, 2500, 1200, 'bandpass', .16, 2); },
  heal: (a: At) => { tone(a, .2, .16, 620, 640, 'sine', 0, .01); tone(a, .2, .26, 930, 950, 'sine', .1, .01); }, ignite: (a: At) => hiss(a, 1.1, .45, 350, 1900, 'bandpass', 0, .7, .06),
  // Special powers
  zap: (a: At) => { hiss(a, .7, .3, 6000, 1200, 'bandpass', 0, 1.5); tone(a, .2, .28, 1400, 180, 'sawtooth'); tone(a, .14, .2, 2300, 500, 'square', .05); },
  ice: (a: At) => { [1800, 2500, 3300, 4200].forEach((f, i) => tone(a, .12, .22, f, f * .9, 'sine', i * .03)); hiss(a, .3, .25, 6000, 3000, 'highpass'); },
  step: (a: At) => { hiss(a, .7, .28, 2200, 300, 'bandpass', 0, 1, .05); tone(a, .25, .25, 320, 110, 'triangle'); },
  typing: (a: At) => { hiss(a, .3, .02, 3500, 2500, 'bandpass', 0, 3); hiss(a, .25, .02, 3000, 2200, 'bandpass', .07, 3); },
  hacked: (a: At) => { tone(a, .2, .09, 900, 900, 'square'); tone(a, .2, .16, 450, 440, 'square', .1); },
  roar: (a: At) => { hiss(a, 1, .7, 500, 140, 'bandpass', 0, 2.5, .05); tone(a, .5, .6, 150, 62, 'sawtooth', 0, .05); tone(a, .3, .55, 97, 48, 'square', .03, .05); },
  blast: (a: At) => { tone(a, .5, .45, 900, 90, 'sawtooth'); hiss(a, .6, .4, 3000, 300, 'bandpass'); tone(a, .5, .3, 120, 45); },
  shield: (a: At) => { [520, 780, 1040].forEach((f, i) => tone(a, .14, .4, f, f * 1.01, 'sine', i * .05, .02)); },
  pop: (a: At) => { tone(a, .4, .07, 380, 1100); hiss(a, .2, .05, 4000, 2000, 'bandpass', .03); },
  water: (a: At) => { hiss(a, .9, 1, 500, 1400, 'bandpass', 0, .6, .15); hiss(a, .35, 1, 3500, 1200, 'highpass', .1, .6, .2); },
  gull: (a: At) => { [0, .13, .25].forEach((l, i) => tone(a, .14, .1, 1500 - i * 90, 980, 'sawtooth', l, .01)); },
  engine: (a: At) => { tone(a, .22, 1.3, 95, 70, 'sawtooth', 0, .25); hiss(a, .5, 1.3, 260, 160, 'lowpass', 0, 1, .25); },
  full: (a: At) => { tone(a, .16, .1, 700, 720, 'triangle'); tone(a, .16, .2, 1050, 1080, 'triangle', .09); },
  // Calls and buttons
  round: (a: At) => { tone(a, .22, .12, 440, 440, 'triangle'); }, fight: (a: At) => { tone(a, .3, .5, 880, 870, 'triangle'); tone(a, .14, .4, 1760, 1740); }, over: (a: At) => { tone(a, .26, .18, 590, 580, 'triangle'); tone(a, .26, .45, 440, 430, 'triangle', .18); },
  click: (a: At) => tone(a, .12, .035, 950, 700, 'triangle'),
} satisfies Record<string, (a: At) => void>;
export type SoundName = keyof typeof SOUNDS;

/** Low crackling, for as long as something burns nearby. */
export function crackle(c: Ctx, seconds = 3) {
  const b = c.createBuffer(1, c.sampleRate * seconds, c.sampleRate), d = b.getChannelData(0); let low = 0, pop = 0;
  for (let i = 0; i < d.length; i++) { const n = Math.random() * 2 - 1; low += (n - low) * .03; if (Math.random() < 14 / c.sampleRate) pop = .3 + Math.random() * .6; pop *= .995; d[i] = low * 1.3 * (.8 + .2 * Math.sin(i / d.length * Math.PI * 8)) + n * pop * .55; }
  return b;
}

export class Sound {
  on = true; volume = .7;
  private c?: AudioContext; private master?: GainNode; private burn?: GainNode; private last = new Map<string, number>();
  constructor(saved: string | null, private save: (text: string) => void) { try { const s = JSON.parse(saved ?? 'null'); if (typeof s?.on === 'boolean') this.on = s.on; if (s?.volume >= 0 && s.volume <= 1) this.volume = s.volume; } catch { /* ignore bad data */ } }
  /** Browsers allow sound only after a click or a key. */
  wake() {
    if (!this.on) return;
    if (this.c) { if (this.c.state === 'suspended') void this.c.resume(); return; }
    try { this.c = new AudioContext(); } catch { return; }
    const squash = this.c.createDynamicsCompressor(); squash.threshold.value = -14; squash.ratio.value = 6; squash.attack.value = .002; squash.release.value = .15;
    this.master = this.c.createGain(); this.master.connect(squash).connect(this.c.destination);
    this.burn = this.c.createGain(); this.burn.gain.value = 0; const s = this.c.createBufferSource(); s.buffer = crackle(this.c); s.loop = true; s.connect(this.burn).connect(this.master); s.start(); this.level();
  }
  private level() { if (this.c && this.master) this.master.gain.setTargetAtTime(this.on ? this.volume : 0, this.c.currentTime, .01); }
  set(on: boolean, volume = this.volume) { this.on = on; this.volume = volume; this.save(JSON.stringify({ on, volume })); this.wake(); this.level(); }
  /** `who` keeps small online corrections from playing the same sound twice; `side` runs from -1, left, to 1, right. */
  play(name: SoundName, vol = 1, side = 0, who: number | string = '') {
    const { c, master } = this; if (!this.on || !c || !master || c.state !== 'running' || vol < .02) return;
    const id = name + who, now = c.currentTime; if (now - (this.last.get(id) ?? -1) < .045) return; this.last.set(id, now);
    const g = c.createGain(), p = c.createStereoPanner(); g.gain.value = vol; p.pan.value = Math.max(-1, Math.min(1, side)) * .7; g.connect(p).connect(master); SOUNDS[name]({ c, out: g, t: now + .002 }); setTimeout(() => p.disconnect(), 3500);
  }
  fire(level: number) { if (this.c && this.burn) this.burn.gain.setTargetAtTime(this.on ? Math.min(.6, level) : 0, this.c.currentTime, .12); }
}
