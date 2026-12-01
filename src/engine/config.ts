// Every tunable number in the study lives here. Values marked PLACEHOLDER are
// guesses until the pilot (15 students) gives real data to fit them with pyBKT.

/** Bayesian Knowledge Tracing, Corbett & Anderson (1995). PLACEHOLDER values. */
export const BKT = {
  pInit: 0.2, // P(L0): already knows the skill before practice
  pTransit: 0.15, // P(T): learns it on any one problem
  pGuess: 0.2, // P(G): right without knowing it
  pSlip: 0.1, // P(S): wrong despite knowing it
};

/**
 * Where group C's help steps down. 0.95 is the mastery line from Daksh's deck
 * (slide 6). The 0.80 step to hints is a PLACEHOLDER.
 */
export const FADE = {
  hintAt: 0.8,
  noHelpAt: 0.95,
};

/**
 * What counts as a clean correct answer, the BKT observation. This is the deck's
 * extension to plain BKT (slide 7): time and hint use count, not just right/wrong.
 */
export const CLEAN = {
  slowFactor: 1.25, // slower than 1.25x the expected time does not count
  expectedSeconds: 90, // PLACEHOLDER until the pilot gives a median per problem
};

export const ANSWER_TOLERANCE_POINTS = 0.5; // percentage points either side
export const MAX_PRACTICE_ATTEMPTS = 3; // then the student may move on
export const MAX_HELP_REQUESTS = 2; // per practice problem: the tutor has two different replies per level
export const COUNTS = { baseline: 7, practice: 12, final: 10 };
