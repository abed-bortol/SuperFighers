import { describe, expect, it } from 'vitest';
import { ACTIONS, KeyBook, forbidden, standardKeys, type KeySet } from '../client/src/keybook.ts';
import { Btn } from '../shared/sim.ts';

const book = (saved: string | null = null) => { const kept: string[] = []; return { b: new KeyBook(saved, t => kept.push(t)), kept }; };
describe('keys', () => {
  it('the standard keys press the right buttons', () => {
    const { b } = book(); expect(['KeyA', 'ArrowRight', 'Space', 'KeyS', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyQ'].map(c => b.bits('one', c))).toEqual([Btn.left, Btn.right, Btn.up, Btn.down, Btn.attack, Btn.block, Btn.shoot, Btn.toss, 0]);
    expect(['Numpad4', 'Digit8', 'Digit7'].map(c => b.bits('two', c))).toEqual([Btn.left, Btn.up, Btn.attack]); expect([b.short('two', 0), b.names('one', 0).length]).toEqual(['4', 2]);
  });
  it('a busy key swaps, also between two players on one keyboard', () => {
    const { b } = book(); expect(b.change('two', 6, 'KeyF', 'f')).toContain('Attack'); expect([b.bits('two', 'KeyF'), b.bits('one', 'KeyF'), b.bits('one', 'Digit1')]).toEqual([Btn.shoot, 0, Btn.attack]);
    expect(b.change('one', 1, 'ArrowLeft')).toBe(''); expect([b.bits('one', 'ArrowLeft'), b.bits('one', 'KeyA'), b.bits('one', 'KeyD')]).toEqual([Btn.right, Btn.left, 0]); // Left still has A
  });
  it('after any changes every action has a key and no key does two things', () => {
    const { b } = book(), codes = ['KeyA', 'KeyF', 'KeyJ', 'ArrowUp', 'Digit4', 'Numpad4', 'Space', 'KeyP', 'KeyL'], sets: KeySet[] = ['one', 'two'];
    for (let i = 0; i < 400; i++) {
      b.change(sets[i % 3 % 2], (i * 5 + (i >> 3)) % ACTIONS.length, codes[(i * 11 + (i >> 2)) % codes.length]);
      for (const domain of [[...b.keys.one, ...b.keys.two]]) { expect(domain.every(c => c.length > 0)).toBe(true); expect(new Set(domain.flat()).size).toBe(domain.flat().length); }
    }
  });
  it('Enter chosen long ago makes place for a free standard key', () => {
    const load = (change: (k: ReturnType<typeof standardKeys>) => void) => { const keys = standardKeys(); change(keys); return new KeyBook(JSON.stringify({ keys }), () => {}).keys; };
    expect(load(k => { k.one[6] = ['Enter']; k.two[0] = ['NumpadEnter', 'Numpad4']; })).toEqual({ ...standardKeys(), two: [['Numpad4'], ...standardKeys().two.slice(1)] });
    expect(load(k => { k.one[6] = ['Enter']; k.one[7] = ['KeyH']; })).toEqual(standardKeys()); // its standard key is busy: start again
    expect(['Enter', 'NumpadEnter'].map(forbidden)).toEqual([true, true]);
  });
  it('is kept for next time, and bad data gives the standard keys', () => {
    const { b, kept } = book(); b.change('one', 4, 'Semicolon', 'm'); const again = book(kept.at(-1)!).b; expect([again.bits('one', 'Semicolon'), again.short('one', 4)]).toEqual([Btn.attack, 'M']);
    for (const bad of ['x', '{}', '{"keys":{"solo":[]}}', '{"keys":{"solo":[[1]],"one":3}}']) expect(book(bad).b.keys).toEqual(standardKeys()); again.reset(); expect(again.keys).toEqual(standardKeys());
    expect(['Escape', 'Tab', 'F5', 'ControlLeft', 'MetaLeft', '', 'KeyF', 'ShiftLeft', 'Enter'].map(forbidden)).toEqual([true, true, true, true, true, true, false, false, true]);
  });
  it('the numbers above the letters and on the right are different keys', () => {
    const { b } = book(); expect(b.names('two', 0)).toEqual(['4 (top or right)']);
    expect(b.change('one', 4, 'Digit2', '2')).toBe(''); expect(b.change('two', 3, 'Numpad2', '2')).toBe('');
    expect([b.bits('one', 'Digit2'), b.bits('two', 'Digit2'), b.bits('one', 'Numpad2'), b.bits('two', 'Numpad2')]).toEqual([Btn.attack, 0, 0, Btn.down]); expect([b.names('one', 4), b.names('two', 3), b.short('one', 4), b.short('two', 3)]).toEqual([['2 (top)'], ['2 (right)'], '2', 'Num 2']);
    b.change('one', 5, 'Digit4', '4'); expect([b.bits('one', 'Digit4'), b.bits('two', 'Digit4'), b.bits('two', 'Numpad4')]).toEqual([Btn.block, 0, Btn.left]); // player 2 keeps the one on the right
  });
  it('keys saved when playing alone had its own set are kept', () => {
    const old = { ...standardKeys(), solo: standardKeys().one }; old.solo[5] = ['KeyK']; old.solo[6] = ['Digit5']; old.one[4] = ['Digit2']; const { b } = book(JSON.stringify({ keys: old, printed: {} }));
    expect(b.keys.one.slice(4)).toEqual([['Digit2'], ['KeyK'], ['KeyH'], ['KeyJ']]); expect(Object.keys(b.keys)).toEqual(['one', 'two']); // 5 belongs to player 2, so it is left out
  });
});
