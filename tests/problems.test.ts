import { describe, expect, it } from 'vitest';
import { answerPercent, formatAnswer, frequencies, isCorrect, parseAnswer, pct } from '../src/content/bayes';
import { BANK, fullSolution, stem, strategyHint, tableHint, workedStep } from '../src/content/problems';
import { COUNTS } from '../src/engine/config';

// Worked out by hand from the rates, independently of bayes.ts.
const EXPECTED: Record<string, number> = {
  b1: 15.5, b2: 88.5, b3: 29.6, b4: 16.1, b5: 66.7, b6: 18.4, b7: 37.2,
  p1: 10.2, p2: 92.2, p3: 38.5, p4: 39.3, p5: 6.2, p6: 53.8, p7: 61.4, p8: 44.7, p9: 23.0, p10: 33.3, p11: 85.0, p12: 33.0,
  f1: 28.9, f2: 84.2, f3: 26.9, f4: 10.8, f5: 70.8, f6: 16.0, f7: 81.0, f8: 15.4, f9: 35.2, f10: 62.6,
};

const all = [...BANK.baseline, ...BANK.practice, ...BANK.final];

describe('problem bank', () => {
  it('has the counts from the deck: 7 baseline, 12 practice, 10 final', () => {
    expect(BANK.baseline).toHaveLength(COUNTS.baseline);
    expect(BANK.practice).toHaveLength(COUNTS.practice);
    expect(BANK.final).toHaveLength(COUNTS.final);
    expect(new Set(all.map((x) => x.id)).size).toBe(all.length);
  });

  it.each(all)('$id: answer matches the hand-computed value', (x) => {
    expect(Number(answerPercent(x).toFixed(1))).toBe(EXPECTED[x.id]);
  });

  it.each(all)('$id: natural frequencies are whole and give the same answer', (x) => {
    const n = frequencies(x);
    for (const v of [n.pop, n.has, n.without, n.truePos, n.falsePos]) expect(Number.isInteger(v)).toBe(true);
    expect(n.has + n.without).toBe(n.pop);
    expect((100 * n.truePos) / n.flagged).toBeCloseTo(answerPercent(x), 9);
  });

  it.each(all)('$id: the stem states all three rates', (x) => {
    const s = stem(x);
    for (const r of [x.base, x.hit, x.falseAlarm]) expect(s).toContain(pct(r));
  });

  it.each(BANK.practice)('$id: only the full solution gives the answer away', (x) => {
    const answer = formatAnswer(answerPercent(x));
    expect(fullSolution(x).endsWith(`= ${answer}.`)).toBe(true);
    expect(workedStep(x)).not.toContain(answer);
    expect(strategyHint(x)).not.toContain(answer);
    expect(tableHint(x)).not.toContain(answer);
  });
});

describe('answer checking', () => {
  const p1 = BANK.practice[0]; // 10.204%

  it('accepts the answer typed a few ways, within half a point', () => {
    for (const v of ['10.2', '10.2%', ' 10.2 % ', '10', '10.7']) expect(isCorrect(v, p1, 0.5)).toBe(true);
  });

  it('rejects wrong or unreadable answers', () => {
    for (const v of ['11', '9.6', '90', '0.102', '', 'ten', '1/10']) expect(isCorrect(v, p1, 0.5)).toBe(false);
    expect(parseAnswer('abc')).toBeNull();
  });
});
