// Arithmetic for Bayes' rule word problems. Every answer and every worked line the
// tutor shows is computed here from three rates, so the content can't contain a sum
// that doesn't add up.

export interface Rates {
  base: number; // P(H): how common the thing is
  hit: number; // P(E | H): how often the signal catches it
  falseAlarm: number; // P(E | not H): how often the signal fires anyway
}

/** P(H | E) as a percentage. */
export function answerPercent({ base, hit, falseAlarm }: Rates): number {
  const truePos = base * hit;
  const falsePos = (1 - base) * falseAlarm;
  return (100 * truePos) / (truePos + falsePos);
}

export interface Frequencies {
  pop: number;
  has: number;
  without: number;
  truePos: number;
  falsePos: number;
  flagged: number;
}

const isWhole = (x: number) => Math.abs(x - Math.round(x)) < 1e-6;

/**
 * The same problem as natural frequencies: the smallest round population (1,000 or
 * more) where every count is a whole number of people, emails, bags and so on.
 */
export function frequencies({ base, hit, falseAlarm }: Rates): Frequencies {
  for (let pop = 1000; pop <= 1e7; pop *= 10) {
    const has = pop * base;
    const truePos = has * hit;
    const falsePos = (pop - Math.round(has)) * falseAlarm;
    if ([has, truePos, falsePos].every(isWhole)) {
      const h = Math.round(has);
      const tp = Math.round(truePos);
      const fp = Math.round(falsePos);
      return { pop, has: h, without: pop - h, truePos: tp, falsePos: fp, flagged: tp + fp };
    }
  }
  throw new Error(`No whole-number population for ${base}, ${hit}, ${falseAlarm}`);
}

/** 0.08 -> "8%", 0.005 -> "0.5%" */
export function pct(fraction: number): string {
  return `${Number((fraction * 100).toFixed(4))}%`;
}

/** 10000 -> "10,000" */
export function count(n: number): string {
  return n.toLocaleString('en-US');
}

/** 10.2041 -> "10.2%" */
export function formatAnswer(percent: number): string {
  return `${percent.toFixed(1)}%`;
}

/** Read a typed answer: "10.2", "10.2 %", " 10 " all work. Returns null if it isn't a number. */
export function parseAnswer(raw: string): number | null {
  const cleaned = raw.replace(/[%\s,]/g, '');
  if (!/^-?\d*\.?\d+$/.test(cleaned)) return null;
  return Number(cleaned);
}

export function isCorrect(raw: string, rates: Rates, tolerance: number): boolean {
  const value = parseAnswer(raw);
  return value !== null && Math.abs(value - answerPercent(rates)) <= tolerance;
}
