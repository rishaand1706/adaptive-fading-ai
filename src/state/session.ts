// The whole participant session as one pure reducer. Every action carries its own
// timestamp, so the flow is deterministic and can be replayed in tests.

import { answerPercent, isCorrect } from '../content/bayes';
import { BANK, type Problem, tutorReply } from '../content/problems';
import {
  bktUpdate,
  helpFor,
  judgeClean,
  levelForMastery,
  ratchet,
  type FadeLevel,
  type Group,
  type HelpLevel,
} from '../engine/bkt';
import { ANSWER_TOLERANCE_POINTS, BKT, CLEAN, FADE, MAX_HELP_REQUESTS, MAX_PRACTICE_ATTEMPTS } from '../engine/config';

export type Phase = 'setup' | 'consent' | 'intake' | 'baseline' | 'assign' | 'lesson' | 'practice' | 'final' | 'done';

export interface Intake {
  major: string; // programme code, e.g. "CSAI", or the student's own text for "Other"
  year: string; // "1" to "4"
  cgpa: string; // "" when the student prefers not to say
  aiHours: string; // hours a week using AI tools for study, as typed
}

export interface TestAnswer {
  problemId: string;
  value: string;
  correct: boolean;
  skipped: boolean;
  ms: number;
}

export interface ChatMsg {
  from: 'student' | 'tutor' | 'notice';
  text: string;
}

export interface PracticeRecord {
  problemId: string;
  help: HelpLevel;
  attempts: number;
  solved: boolean;
  firstTryCorrect: boolean;
  helpBeforeFirstTry: boolean;
  helpRequests: number;
  firstTryMs: number;
  totalMs: number;
  clean: boolean;
  reasons: string[];
  pBefore: number;
  pAfter: number;
  levelAfter: FadeLevel;
}

/** The problem on screen right now. */
export interface Attempting {
  startedAt: number;
  attempts: number;
  solved: boolean;
  lastAnswerWrong: boolean;
  firstTryCorrect: boolean | null;
  firstTryMs: number | null;
  helpRequests: number;
  helpBeforeFirstTry: boolean;
  /** Time of the student's last answer or the tutor's last reply. total_time_seconds ends here. */
  lastAt: number;
  chat: ChatMsg[];
  tutorTyping: boolean;
}

export type EventType =
  | 'session_started'
  | 'session_setup'
  | 'group_assigned'
  | 'consent_given'
  | 'survey_submitted'
  | 'phase_started'
  | 'problem_shown'
  | 'answer_submitted'
  | 'help_requested'
  | 'help_shown'
  | 'problem_completed'
  | 'bkt_updated'
  | 'level_changed'
  | 'prototype_jump';

export interface TelemetryEvent {
  t: number;
  type: EventType;
  phase: Phase;
  problem?: string;
  data?: Record<string, unknown>;
}

export interface Session {
  v: 2;
  sessionId: string | null;
  /** Study ID typed by the researcher at setup, e.g. "p-001". null in prototype runs. */
  learnerId: string | null;
  /** Prototype runs (team bar: restart, jump) are never saved as study data. */
  prototype: boolean;
  /** False until the researcher assigns the group after the warm-up. */
  assigned: boolean;
  group: Group;
  phase: Phase;
  /** Problem index within the phase; -1 is the phase's intro screen. */
  index: number;
  intake: Intake | null;
  baseline: TestAnswer[];
  final: TestAnswer[];
  practice: PracticeRecord[];
  current: Attempting | null;
  /** BKT estimate. Tracked for every group; only group C's help follows it. */
  pLearned: number;
  /** Group C's ratcheted level. For A and B it is a shadow value, logged but unused. */
  fadeLevel: FadeLevel;
  startedAt: number;
  events: TelemetryEvent[];
}

export type JumpTarget =
  | 'consent'
  | 'intake'
  | 'baseline'
  | 'lesson'
  | 'practice'
  | 'practice-hint'
  | 'practice-none'
  | 'final'
  | 'done';

export type Action =
  | { type: 'setup'; learnerId: string; now: number }
  | { type: 'consent'; sessionId?: string; now: number }
  | { type: 'assign'; group: Group; now: number }
  | { type: 'new_participant'; now: number }
  | { type: 'intake'; intake: Intake; now: number }
  | { type: 'start_phase'; now: number }
  | { type: 'test_answer'; value: string; skipped: boolean; now: number }
  | { type: 'lesson_done'; now: number }
  | { type: 'attempt'; value: string; now: number }
  | { type: 'ask'; text: string; now: number }
  | { type: 'tutor_reply'; now: number }
  | { type: 'next'; now: number }
  | { type: 'restart'; group: Group; now: number }
  | { type: 'jump'; target: JumpTarget; sessionId: string; now: number };

/**
 * A study session starts at the researcher's setup screen and gets its group after the
 * warm-up. A prototype session (team bar) starts at consent with its group already set.
 */
export function newSession(group: Group, now: number, study = false): Session {
  return {
    v: 2,
    sessionId: null,
    learnerId: null,
    prototype: !study,
    assigned: !study,
    group,
    phase: study ? 'setup' : 'consent',
    index: -1,
    intake: null,
    baseline: [],
    final: [],
    practice: [],
    current: null,
    pLearned: BKT.pInit,
    fadeLevel: levelForMastery(BKT.pInit),
    startedAt: now,
    events: [{ t: now, type: 'session_started', phase: study ? 'setup' : 'consent', data: study ? {} : { group } }],
  };
}

export function currentProblem(s: Session): Problem | null {
  if (s.phase !== 'baseline' && s.phase !== 'practice' && s.phase !== 'final') return null;
  return BANK[s.phase][s.index] ?? null;
}

export function currentHelp(s: Session): HelpLevel {
  return helpFor(s.group, s.fadeLevel);
}

function fresh(now: number, chat: ChatMsg[] = []): Attempting {
  return {
    startedAt: now,
    attempts: 0,
    solved: false,
    lastAnswerWrong: false,
    firstTryCorrect: null,
    firstTryMs: null,
    helpRequests: 0,
    helpBeforeFirstTry: false,
    lastAt: now,
    chat,
    tutorTyping: false,
  };
}

function log(s: Session, now: number, type: EventType, data?: Record<string, unknown>, phase = s.phase): TelemetryEvent[] {
  const problem = currentProblem(s)?.id;
  return [...s.events, { t: now, type, phase, ...(problem && phase === s.phase ? { problem } : {}), ...(data ? { data } : {}) }];
}

/** Move to a phase's intro screen (or straight to its content, for lesson/done). */
function enter(s: Session, phase: Phase, now: number): Session {
  const next: Session = { ...s, phase, index: -1, current: null };
  return { ...next, events: log(next, now, 'phase_started') };
}

/** Show problem `index` of the current phase. */
function show(s: Session, index: number, now: number, chat: ChatMsg[] = []): Session {
  const next: Session = { ...s, index, current: fresh(now, chat) };
  const help = next.phase === 'practice' ? { help: currentHelp(next) } : undefined;
  return { ...next, events: log(next, now, 'problem_shown', help) };
}

const LEVEL_NOTICE: Record<FadeLevel, string> = {
  worked: '',
  hint: 'From this problem on, the AI gives hints instead of worked steps.',
  none: "From this problem on, you're working without the AI. You'll still see whether each answer is right.",
};

export function reducer(s: Session, a: Action): Session {
  switch (a.type) {
    case 'setup': {
      const id = a.learnerId.trim();
      if (s.phase !== 'setup' || !id) return s;
      const next = { ...s, learnerId: id, sessionId: `session_${id}`, events: log(s, a.now, 'session_setup', { learnerId: id }) };
      return enter(next, 'consent', a.now);
    }

    case 'consent': {
      if (s.phase !== 'consent') return s;
      const sessionId = s.sessionId ?? a.sessionId ?? null;
      const next = { ...s, sessionId, events: log(s, a.now, 'consent_given') };
      return enter(next, 'intake', a.now);
    }

    case 'assign': {
      if (s.phase !== 'assign') return s;
      const next: Session = {
        ...s,
        group: a.group,
        assigned: true,
        pLearned: BKT.pInit,
        fadeLevel: levelForMastery(BKT.pInit),
        events: log(s, a.now, 'group_assigned', { group: a.group }),
      };
      return enter(next, 'lesson', a.now);
    }

    case 'new_participant':
      return newSession('A', a.now, true);

    case 'intake': {
      if (s.phase !== 'intake') return s;
      const next = { ...s, intake: a.intake, events: log(s, a.now, 'survey_submitted', { ...a.intake }) };
      return enter(next, 'baseline', a.now);
    }

    case 'start_phase': {
      if (s.index !== -1 || !BANK[s.phase as keyof typeof BANK]) return s;
      return show(s, 0, a.now);
    }

    case 'test_answer': {
      const problem = currentProblem(s);
      if (!problem || !s.current || (s.phase !== 'baseline' && s.phase !== 'final')) return s;
      const answer: TestAnswer = {
        problemId: problem.id,
        value: a.skipped ? '' : a.value,
        correct: !a.skipped && isCorrect(a.value, problem, ANSWER_TOLERANCE_POINTS),
        skipped: a.skipped,
        ms: a.now - s.current.startedAt,
      };
      const events = log(s, a.now, 'answer_submitted', { ...answer });
      const next: Session =
        s.phase === 'baseline' ? { ...s, baseline: [...s.baseline, answer], events } : { ...s, final: [...s.final, answer], events };
      if (s.index + 1 < BANK[s.phase].length) return show(next, s.index + 1, a.now);
      if (s.phase === 'final') return enter(next, 'done', a.now);
      return enter(next, s.assigned ? 'lesson' : 'assign', a.now);
    }

    case 'lesson_done': {
      if (s.phase !== 'lesson') return s;
      return enter(s, 'practice', a.now);
    }

    case 'attempt': {
      const problem = currentProblem(s);
      const c = s.current;
      if (s.phase !== 'practice' || !problem || !c || c.solved || c.attempts >= MAX_PRACTICE_ATTEMPTS) return s;
      const correct = isCorrect(a.value, problem, ANSWER_TOLERANCE_POINTS);
      const first = c.attempts === 0;
      const current: Attempting = {
        ...c,
        attempts: c.attempts + 1,
        solved: correct,
        lastAnswerWrong: !correct,
        firstTryCorrect: first ? correct : c.firstTryCorrect,
        firstTryMs: first ? a.now - c.startedAt : c.firstTryMs,
        lastAt: Math.max(c.lastAt, a.now),
      };
      const data = { value: a.value, correct, attempt: current.attempts, ms: a.now - c.startedAt, help: currentHelp(s) };
      return { ...s, current, events: log(s, a.now, 'answer_submitted', data) };
    }

    case 'ask': {
      const c = s.current;
      const help = currentHelp(s);
      // Asking stays open after a right answer (to check the method) and at "no help",
      // where the tutor says it is off. Both still count as help-seeking in the data.
      if (s.phase !== 'practice' || !c || c.tutorTyping || c.helpRequests >= MAX_HELP_REQUESTS) return s;
      const current: Attempting = {
        ...c,
        helpRequests: c.helpRequests + 1,
        helpBeforeFirstTry: c.helpBeforeFirstTry || c.firstTryCorrect === null,
        lastAt: Math.max(c.lastAt, a.now),
        chat: [...c.chat, { from: 'student', text: a.text }],
        tutorTyping: true,
      };
      const data = { help, text: a.text, request: current.helpRequests, beforeFirstTry: c.firstTryCorrect === null };
      return { ...s, current, events: log(s, a.now, 'help_requested', data) };
    }

    case 'tutor_reply': {
      const problem = currentProblem(s);
      const c = s.current;
      if (!problem || !c || !c.tutorTyping) return s;
      const help = currentHelp(s);
      const text = tutorReply(problem, help, c.helpRequests - 1);
      const current: Attempting = { ...c, chat: [...c.chat, { from: 'tutor', text }], tutorTyping: false, lastAt: Math.max(c.lastAt, a.now) };
      return { ...s, current, events: log(s, a.now, 'help_shown', { help, chars: text.length }) };
    }

    case 'next': {
      const problem = currentProblem(s);
      const c = s.current;
      if (s.phase !== 'practice' || !problem || !c) return s;
      if (!c.solved && c.attempts < MAX_PRACTICE_ATTEMPTS) return s;

      const firstTryMs = c.firstTryMs ?? a.now - c.startedAt;
      const { clean, reasons } = judgeClean({
        firstTryCorrect: c.firstTryCorrect ?? false,
        helpBeforeFirstTry: c.helpBeforeFirstTry,
        firstTryMs,
      });
      const pBefore = s.pLearned;
      const pAfter = bktUpdate(pBefore, clean);
      const levelAfter = ratchet(s.fadeLevel, levelForMastery(pAfter));
      const record: PracticeRecord = {
        problemId: problem.id,
        help: currentHelp(s),
        attempts: c.attempts,
        solved: c.solved,
        firstTryCorrect: c.firstTryCorrect ?? false,
        helpBeforeFirstTry: c.helpBeforeFirstTry,
        helpRequests: c.helpRequests,
        firstTryMs,
        totalMs: c.lastAt - c.startedAt,
        clean,
        reasons,
        pBefore,
        pAfter,
        levelAfter,
      };

      let events = log(s, a.now, 'problem_completed', { ...record });
      events = [...events, { t: a.now, type: 'bkt_updated', phase: s.phase, problem: problem.id, data: { pBefore, pAfter, clean, reasons } }];
      if (levelAfter !== s.fadeLevel) {
        const data = { from: s.fadeLevel, to: levelAfter, controlsHelp: s.group === 'C' };
        events = [...events, { t: a.now, type: 'level_changed', phase: s.phase, problem: problem.id, data }];
      }

      const next: Session = { ...s, practice: [...s.practice, record], pLearned: pAfter, fadeLevel: levelAfter, events };
      if (s.index + 1 >= BANK.practice.length) return enter(next, 'final', a.now);
      const notice = s.group === 'C' && levelAfter !== s.fadeLevel ? [{ from: 'notice' as const, text: LEVEL_NOTICE[levelAfter] }] : [];
      return show(next, s.index + 1, a.now, notice);
    }

    case 'restart':
      return newSession(a.group, a.now);

    case 'jump':
      return jump(s.group, a.target, a.sessionId, a.now);
  }
}

/**
 * Scripted students for jumping into the middle of practice. Each entry is one problem:
 * true = right first try, unaided; false = wrong first, right on the second try.
 * With the default BKT values, group C is on hints at problem 5 and has the AI off at
 * problem 9. Tests check this still holds if the parameters change.
 */
const JUMP_SCRIPTS = {
  'practice-hint': [true, true, false, true],
  'practice-none': [true, true, false, true, true, true, true, true],
};

/** Play a scripted student through practice with the real reducer, so the record is genuine. */
function replay(s: Session, script: boolean[], now: number): Session {
  let t = now;
  s = reducer(s, { type: 'start_phase', now: t });
  script.forEach((cleanFirstTry, i) => {
    const right = answerPercent(BANK.practice[i]).toFixed(1);
    if (!cleanFirstTry) s = reducer(s, { type: 'attempt', value: '99.9', now: (t += 40_000) });
    s = reducer(s, { type: 'attempt', value: right, now: (t += 45_000) });
    s = reducer(s, { type: 'next', now: (t += 3_000) });
  });
  return s;
}

/**
 * Prototype only: skip to any screen so reviewers don't have to answer 7 problems to
 * see the tutor. Earlier phases are left empty; skipped practice problems are played
 * by a scripted student.
 */
function jump(group: Group, target: JumpTarget, sessionId: string, now: number): Session {
  const base: Session = { ...newSession(group, now), sessionId: target === 'consent' ? null : sessionId };
  // newSession(group, now) is a prototype session: never saved as study data.
  const marked = { ...base, events: [...base.events, { t: now, type: 'prototype_jump' as const, phase: base.phase, data: { target } }] };
  switch (target) {
    case 'consent':
      return marked;
    case 'intake':
    case 'baseline':
    case 'lesson':
    case 'practice':
    case 'final':
    case 'done':
      return enter(marked, target, now);
    case 'practice-hint':
    case 'practice-none':
      return replay(enter(marked, 'practice', now), JUMP_SCRIPTS[target], now);
  }
}

/** Everything a researcher needs from one session, in the shape the backend will receive. */
export function exportSession(s: Session) {
  return {
    sessionId: s.sessionId,
    learnerId: s.learnerId,
    group: s.group,
    intake: s.intake,
    baseline: s.baseline,
    practice: s.practice,
    final: s.final,
    events: s.events,
    config: { BKT, FADE, CLEAN, ANSWER_TOLERANCE_POINTS, MAX_PRACTICE_ATTEMPTS },
  };
}
