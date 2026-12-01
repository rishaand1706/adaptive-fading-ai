// The study's problem bank. PLACEHOLDER topic: Bayes' rule word problems. Daksh's deck
// says only "same topic", so swapping topics means replacing this file and bayes.ts.
//
// Each problem is a scenario plus three rates. The stem, the strategy hint and the
// tutor's wording are written by hand per scenario; the numbers in them are computed.

import type { HelpLevel } from '../engine/bkt';
import { answerPercent, count, formatAnswer, frequencies, pct, type Rates } from './bayes';

type Pcts = { b: string; h: string; f: string };

interface Scenario {
  unit: string; // plural noun: "people"
  who: 'who' | 'that';
  has: string; // "have dengue"
  without: string; // "don't have dengue"
  flag: string; // "test positive"
  flagged: string; // "positive tests"
  real: string; // "come from people who have dengue"
  stem: (p: Pcts) => string;
  hint: (p: Pcts) => string;
}

const scenarios = {
  dengue: {
    unit: 'people',
    who: 'who',
    has: 'have dengue',
    without: "don't have dengue",
    flag: 'test positive',
    flagged: 'positive tests',
    real: 'come from people who have dengue',
    stem: ({ b, h, f }) =>
      `During the monsoon, ${b} of people tested at a clinic have dengue. The rapid test is positive for ${h} of people who have dengue, and for ${f} of people who don't. A patient tests positive. What is the probability they have dengue?`,
    hint: ({ h }) =>
      `Don't start from the ${h}. That's how often the test catches dengue, not how likely a positive result is to mean dengue. Picture a big round number of patients and count two groups of positive tests: from people with dengue and from people without it. The answer is the first group's share of all the positives.`,
  },
  thyroid: {
    unit: 'adults',
    who: 'who',
    has: 'have the disorder',
    without: "don't have it",
    flag: 'test positive',
    flagged: 'positive tests',
    real: 'come from adults who have the disorder',
    stem: ({ b, h, f }) =>
      `${b} of adults in a screening programme have a thyroid disorder. The blood test is positive for ${h} of people with the disorder, and for ${f} of people without it. A person tests positive. What is the probability they have the disorder?`,
    hint: () =>
      `Two kinds of people test positive here: those with the disorder, and healthy people the test gets wrong. Healthy people are the large majority, so even a small error rate adds up to a lot of positives. Count both groups out of a round number of adults, then compare.`,
  },
  spam: {
    unit: 'emails',
    who: 'that',
    has: 'are spam',
    without: 'are genuine',
    flag: 'get flagged',
    flagged: 'flagged emails',
    real: 'are actually spam',
    stem: ({ b, h, f }) =>
      `${b} of the emails reaching an inbox are spam. The filter flags ${h} of spam emails, and also flags ${f} of genuine emails by mistake. An email gets flagged. What is the probability it is actually spam?`,
    hint: () =>
      `Think about the flagged folder. It holds the spam that was caught and the genuine emails flagged by mistake. Picture 1,000 emails, count how many of each end up in the folder, then ask what fraction of the folder is spam.`,
  },
  battery: {
    unit: 'batteries',
    who: 'that',
    has: 'are faulty',
    without: 'are fine',
    flag: 'get rejected',
    flagged: 'rejected batteries',
    real: 'are actually faulty',
    stem: ({ b, h, f }) =>
      `${b} of phone batteries coming off a production line are faulty. The quality check rejects ${h} of faulty batteries, and also rejects ${f} of good ones. A battery is rejected. What is the probability it is faulty?`,
    hint: () =>
      `The reject bin gets faulty batteries and good batteries rejected by mistake. Work out how many of each land there from a batch of, say, 1,000 batteries. The answer is the faulty share of the bin.`,
  },
  bags: {
    unit: 'bags',
    who: 'that',
    has: 'hold a prohibited item',
    without: 'are clean',
    flag: 'set off the alarm',
    flagged: 'alarms',
    real: 'come from bags that really hold one',
    stem: ({ b, h, f }) =>
      `${b} of checked bags at an airport hold a prohibited item. The scanner alarms on ${h} of those bags, and on ${f} of clean bags. A bag sets off the alarm. What is the probability it holds a prohibited item?`,
    hint: () =>
      `Prohibited items are rare, so clean bags vastly outnumber them. Even a small false-alarm rate on that many clean bags can produce more alarms than the real cases do. Count alarms from both kinds of bag in a large batch, then take the real ones as a share of all alarms.`,
  },
  rain: {
    unit: 'days',
    who: 'that',
    has: 'are rainy',
    without: 'stay dry',
    flag: 'come with a rain forecast',
    flagged: 'rain forecasts',
    real: 'are followed by rain',
    stem: ({ b, h, f }) =>
      `In a hill town, it rains on ${b} of days in March. Before rainy days, the forecast predicted rain ${h} of the time. Before dry days, it still predicted rain ${f} of the time. Tomorrow's forecast says rain. What is the probability it rains?`,
    hint: () =>
      `A rain forecast can come before a rainy day or a dry one. Picture 1,000 March days. Split them into rainy and dry, count the rain forecasts in each group, then ask what share of all rain forecasts were followed by rain.`,
  },
  fraud: {
    unit: 'transactions',
    who: 'that',
    has: 'are fraudulent',
    without: 'are legitimate',
    flag: 'get flagged',
    flagged: 'flagged transactions',
    real: 'are actually fraud',
    stem: ({ b, h, f }) =>
      `${b} of card transactions at a bank are fraudulent. The bank's model flags ${h} of fraudulent transactions, and ${f} of legitimate ones. A transaction is flagged. What is the probability it is fraud?`,
    hint: () =>
      `Fraud is rare, so legitimate transactions massively outnumber it. Use a big round number of transactions, 10,000 or more, so the counts come out whole. Count the flags from fraud and from legitimate transactions, then find the fraud share.`,
  },
  essays: {
    unit: 'essays',
    who: 'that',
    has: 'were written by AI',
    without: 'were written by students',
    flag: 'get flagged',
    flagged: 'flagged essays',
    real: 'are actually AI-written',
    stem: ({ b, h, f }) =>
      `In a large course, ${b} of submitted essays were written by AI. A detector flags ${h} of AI-written essays, and ${f} of essays students wrote themselves. An essay is flagged. What is the probability it was written by AI?`,
    hint: () =>
      `A flag can land on an AI-written essay or on a student's own work. Imagine 1,000 essays, count the flags from each group, and compare. Notice how many honest students get flagged.`,
  },
  doping: {
    unit: 'athletes',
    who: 'who',
    has: 'are doping',
    without: 'are clean',
    flag: 'test positive',
    flagged: 'positive tests',
    real: 'come from athletes who are doping',
    stem: ({ b, h, f }) =>
      `At a national meet, ${b} of athletes are doping. The drug test is positive for ${h} of athletes who dope, and for ${f} of clean athletes. An athlete tests positive. What is the probability they are doping?`,
    hint: () =>
      `A positive test can come from a doping athlete or from a clean one the test gets wrong. Clean athletes are the large majority. Count positives from both groups out of a round number of athletes, then ask what share come from dopers.`,
  },
  hiring: {
    unit: 'applicants',
    who: 'who',
    has: 'are strong fits',
    without: "aren't strong fits",
    flag: 'pass the screen',
    flagged: 'passed applications',
    real: 'come from strong fits',
    stem: ({ b, h, f }) =>
      `${b} of applicants for a job are strong fits for the role. A screening tool passes ${h} of strong fits, and also passes ${f} of applicants who aren't. An application passes. What is the probability the applicant is a strong fit?`,
    hint: () =>
      `The pile of passed applications holds strong fits and weaker applicants who slipped through. Picture 1,000 applicants, count how many of each pass, then find the strong-fit share of the pile.`,
  },
} satisfies Record<string, Scenario>;

export type ScenarioKey = keyof typeof scenarios;
export type ProblemPhase = 'baseline' | 'practice' | 'final';

export interface Problem extends Rates {
  id: string;
  phase: ProblemPhase;
  scenario: ScenarioKey;
}

const p = (id: string, scenario: ScenarioKey, base: number, hit: number, falseAlarm: number): Omit<Problem, 'phase'> => ({
  id,
  scenario,
  base,
  hit,
  falseAlarm,
});

const tag = (phase: ProblemPhase, list: Omit<Problem, 'phase'>[]): Problem[] => list.map((x) => ({ ...x, phase }));

/** 7 problems before the lesson, no AI. */
export const BASELINE = tag('baseline', [
  p('b1', 'thyroid', 0.02, 0.9, 0.1),
  p('b2', 'spam', 0.3, 0.9, 0.05),
  p('b3', 'battery', 0.05, 0.8, 0.1),
  p('b4', 'bags', 0.01, 0.95, 0.05),
  p('b5', 'rain', 0.2, 0.8, 0.1),
  p('b6', 'fraud', 0.005, 0.9, 0.02),
  p('b7', 'essays', 0.1, 0.8, 0.15),
]);

/** 12 problems with the AI tutor. This is where the groups differ. */
export const PRACTICE = tag('practice', [
  p('p1', 'dengue', 0.01, 0.9, 0.08),
  p('p2', 'spam', 0.2, 0.95, 0.02),
  p('p3', 'battery', 0.04, 0.75, 0.05),
  p('p4', 'doping', 0.02, 0.95, 0.03),
  p('p5', 'bags', 0.002, 0.99, 0.03),
  p('p6', 'rain', 0.25, 0.7, 0.2),
  p('p7', 'essays', 0.15, 0.9, 0.1),
  p('p8', 'fraud', 0.01, 0.8, 0.01),
  p('p9', 'thyroid', 0.05, 0.85, 0.15),
  p('p10', 'hiring', 0.1, 0.9, 0.2),
  p('p11', 'spam', 0.4, 0.85, 0.1),
  p('p12', 'doping', 0.005, 0.98, 0.01),
]);

/** 10 new problems after practice, no AI. The main outcome. */
export const FINAL = tag('final', [
  p('f1', 'thyroid', 0.03, 0.92, 0.07),
  p('f2', 'spam', 0.25, 0.8, 0.05),
  p('f3', 'battery', 0.02, 0.9, 0.05),
  p('f4', 'bags', 0.005, 0.96, 0.04),
  p('f5', 'rain', 0.3, 0.85, 0.15),
  p('f6', 'fraud', 0.002, 0.95, 0.01),
  p('f7', 'essays', 0.2, 0.85, 0.05),
  p('f8', 'doping', 0.01, 0.9, 0.05),
  p('f9', 'dengue', 0.08, 0.75, 0.12),
  p('f10', 'hiring', 0.15, 0.95, 0.1),
]);

export const BANK: Record<ProblemPhase, Problem[]> = { baseline: BASELINE, practice: PRACTICE, final: FINAL };

const pcts = (x: Problem): Pcts => ({ b: pct(x.base), h: pct(x.hit), f: pct(x.falseAlarm) });

export function stem(x: Problem): string {
  return scenarios[x.scenario].stem(pcts(x));
}

/** The first step done for the student, the rest left to them (Salden et al. 2010). */
export function workedStep(x: Problem): string {
  const s = scenarios[x.scenario];
  const n = frequencies(x);
  const { b, h } = pcts(x);
  return (
    `Here's the first step, worked out. Picture ${count(n.pop)} ${s.unit}. ` +
    `${count(n.pop)} × ${b} = ${count(n.has)} ${s.has}, and ${count(n.has)} × ${h} = ${count(n.truePos)} of them ${s.flag}. ` +
    `Your turn: how many of the other ${count(n.without)} ${s.flag} as well? Then work out what share of all the ${s.flagged} those ${count(n.truePos)} are.`
  );
}

export function strategyHint(x: Problem): string {
  return scenarios[x.scenario].hint(pcts(x));
}

/** A strategy hint that doesn't repeat the first one, for students who ask twice. */
export function tableHint(x: Problem): string {
  const s = scenarios[x.scenario];
  return `Try a 2×2 table. One row for ${s.unit} ${s.who} ${s.has}, one for ${s.unit} ${s.who} ${s.without}. Two columns: ${s.flag}, or not. Fill in the counts for a round number of ${s.unit}, then read down the first column.`;
}

export function fullSolution(x: Problem): string {
  const s = scenarios[x.scenario];
  const n = frequencies(x);
  const { b, h, f } = pcts(x);
  return (
    `Picture ${count(n.pop)} ${s.unit}. ${count(n.pop)} × ${b} = ${count(n.has)} ${s.has}, and ${count(n.has)} × ${h} = ${count(n.truePos)} of them ${s.flag}. ` +
    `The other ${count(n.without)} ${s.without}, but ${count(n.without)} × ${f} = ${count(n.falsePos)} of them ${s.flag} anyway. ` +
    `That's ${count(n.truePos)} + ${count(n.falsePos)} = ${count(n.flagged)} ${s.flagged}, and ${count(n.truePos)} of them ${s.real}. ` +
    `${count(n.truePos)} ÷ ${count(n.flagged)} = ${formatAnswer(answerPercent(x))}.`
  );
}

/** What the tutor says when a student asks for help at the "no help" level. The request is still logged. */
export const OFF_REPLY = "The AI is off for this problem, so I can't help here. You'll still see whether each answer is right.";

/**
 * What the scripted tutor says on the nth request (0-based) for this problem.
 * In the real app this becomes one fixed LLM prompt per help level.
 */
export function tutorReply(x: Problem, level: HelpLevel, nth: number): string {
  switch (level) {
    case 'solution':
      return nth === 0 ? fullSolution(x) : `Here's the full working again. ${fullSolution(x)}`;
    case 'worked':
      return nth === 0 ? workedStep(x) : `${tableHint(x)} The first row is already done for you above.`;
    case 'hint':
      return nth === 0 ? strategyHint(x) : tableHint(x);
    case 'none':
      return OFF_REPLY;
  }
}
