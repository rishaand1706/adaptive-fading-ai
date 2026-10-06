import { BKT, CLEAN, FADE } from './config';

export type Group = 'A' | 'B' | 'C';

/** What the AI tutor gives when asked. A always gets solutions, B hints, C fades. */
export type HelpLevel = 'solution' | 'worked' | 'hint' | 'none';

/** The three levels group C moves through, most help first. */
export type FadeLevel = 'worked' | 'hint' | 'none';

export const LEVEL_RANK: Record<HelpLevel, number> = { none: 0, hint: 1, worked: 2, solution: 3 };

export type BktParams = typeof BKT;

/** One BKT step: condition on the observation, then allow for learning. */
export function bktUpdate(p: number, correct: boolean, k: BktParams = BKT): number {
  const posterior = correct
    ? (p * (1 - k.pSlip)) / (p * (1 - k.pSlip) + (1 - p) * k.pGuess)
    : (p * k.pSlip) / (p * k.pSlip + (1 - p) * (1 - k.pGuess));
  return posterior + (1 - posterior) * k.pTransit;
}

export function levelForMastery(p: number, t = FADE): FadeLevel {
  if (p >= t.noHelpAt) return 'none';
  if (p >= t.hintAt) return 'hint';
  return 'worked';
}

/** The one-way ratchet: help can only go down, never back up. */
export function ratchet(current: FadeLevel, proposed: FadeLevel): FadeLevel {
  return LEVEL_RANK[proposed] < LEVEL_RANK[current] ? proposed : current;
}

export function helpFor(group: Group, fadeLevel: FadeLevel): HelpLevel {
  if (group === 'A') return 'solution';
  if (group === 'B') return 'hint';
  return fadeLevel;
}

export interface Observation {
  firstTryCorrect: boolean;
  helpBeforeFirstTry: boolean;
  firstTryMs: number;
}

/** Decide whether a practice problem counts as evidence of mastery, and say why not. */
export function judgeClean(o: Observation, c = CLEAN): { clean: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (!o.firstTryCorrect) reasons.push('wrong on first try');
  if (o.helpBeforeFirstTry) reasons.push('asked the AI first');
  if (o.firstTryMs > c.slowFactor * c.expectedSeconds * 1000) reasons.push(`over ${c.slowFactor}× expected time`);
  return { clean: reasons.length === 0, reasons };
}
