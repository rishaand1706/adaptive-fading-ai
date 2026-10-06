import { describe, expect, it } from 'vitest';
import { bktUpdate, helpFor, judgeClean, levelForMastery, ratchet } from '../src/engine/bkt';
import { BKT, CLEAN } from '../src/engine/config';

describe('BKT update', () => {
  it('matches hand-computed values for three clean answers in a row', () => {
    const p1 = bktUpdate(BKT.pInit, true);
    const p2 = bktUpdate(p1, true);
    const p3 = bktUpdate(p2, true);
    expect(p1).toBeCloseTo(0.6, 3);
    expect(p2).toBeCloseTo(0.89, 2);
    expect(p3).toBeCloseTo(0.977, 3);
  });

  it('drops after a wrong answer: 0.600 -> 0.284', () => {
    expect(bktUpdate(0.6, false)).toBeCloseTo(0.2842, 4);
  });

  it('stays a probability at the extremes', () => {
    for (const p of [0, 0.001, 0.5, 0.999, 1]) {
      for (const c of [true, false]) {
        const next = bktUpdate(p, c);
        expect(next).toBeGreaterThanOrEqual(0);
        expect(next).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe('fade levels', () => {
  it('maps mastery to help with the deck thresholds', () => {
    expect(levelForMastery(0.79)).toBe('worked');
    expect(levelForMastery(0.8)).toBe('hint');
    expect(levelForMastery(0.949)).toBe('hint');
    expect(levelForMastery(0.95)).toBe('none');
  });

  it('ratchets down and never back up', () => {
    expect(ratchet('worked', 'hint')).toBe('hint');
    expect(ratchet('hint', 'none')).toBe('none');
    expect(ratchet('hint', 'worked')).toBe('hint');
    expect(ratchet('none', 'worked')).toBe('none');
    expect(ratchet('none', 'hint')).toBe('none');
  });

  it('gives A solutions and B hints whatever the mastery estimate', () => {
    for (const level of ['worked', 'hint', 'none'] as const) {
      expect(helpFor('A', level)).toBe('solution');
      expect(helpFor('B', level)).toBe('hint');
      expect(helpFor('C', level)).toBe(level);
    }
  });
});

describe('clean-correct rule', () => {
  const ok = { firstTryCorrect: true, helpBeforeFirstTry: false, firstTryMs: 60_000 };
  const limit = CLEAN.slowFactor * CLEAN.expectedSeconds * 1000;

  it('counts a fast, unaided first-try answer', () => {
    expect(judgeClean(ok)).toEqual({ clean: true, reasons: [] });
  });

  it('rejects each signal on its own', () => {
    expect(judgeClean({ ...ok, firstTryCorrect: false }).reasons).toEqual(['wrong on first try']);
    expect(judgeClean({ ...ok, helpBeforeFirstTry: true }).reasons).toEqual(['asked the AI first']);
    expect(judgeClean({ ...ok, firstTryMs: limit + 1 }).reasons).toEqual(['over 1.25× expected time']);
    expect(judgeClean({ ...ok, firstTryMs: limit }).clean).toBe(true);
  });
});
