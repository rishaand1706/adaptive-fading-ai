// The study's two downloadable tables, observations.csv (one row per problem) and
// results.csv (one row per learner). Columns, order and number formatting match the
// files the analysis reads: Python-style True/False, empty cells for "not applicable",
// and floats written the way Python prints them (round(x, n), then repr: 1.0, 0.5843).

import { BANK } from '../content/problems';
import type { Session } from '../state/session';

export const OBSERVATION_COLUMNS = [
  'session_id', 'learner_id', 'group', 'major', 'year', 'cgpa', 'phase', 'problem_number', 'problem_id',
  'help_level', 'help_requested', 'help_requests', 'help_before_first_try', 'attempts', 'first_try_correct',
  'solved', 'errors', 'response_time_seconds', 'total_time_seconds', 'clean_bkt_observation',
  'p_learned_before', 'p_learned_after',
] as const;

export const RESULT_COLUMNS = [
  'session_id', 'learner_id', 'group', 'major', 'year', 'cgpa', 'weekly_ai_use_hours', 'baseline_score_7',
  'baseline_accuracy', 'practice_first_try_score_12', 'practice_solved_score_12', 'practice_first_try_accuracy',
  'practice_solved_accuracy', 'final_score_10', 'final_accuracy', 'baseline_to_final_gain_percentage_points',
  'mean_practice_response_time_seconds', 'practice_total_errors', 'final_total_errors',
] as const;

type ObsCol = (typeof OBSERVATION_COLUMNS)[number];
type ResCol = (typeof RESULT_COLUMNS)[number];
export type ObservationRow = Record<ObsCol, string>;
export type ResultRow = Record<ResCol, string>;

/** Python's round(x, n): correctly rounded, exact ties to even. */
export function pyRound(x: number, n: number): number {
  if (!Number.isFinite(x) || x === 0) return x;
  const ax = Math.abs(x);
  let r = Number(ax.toFixed(n)); // exact decimal expansion, ties go up
  if (ax >= 1e-12 && ax < 1e15) {
    const [int, frac = ''] = ax.toFixed(100).split('.'); // the double's exact value
    const tail = frac.slice(n);
    if (tail[0] === '5' && /^0*$/.test(tail.slice(1))) {
      const kept = n > 0 ? frac.slice(0, n) : '';
      const last = Number((n > 0 ? kept : int).slice(-1));
      if (last % 2 === 0) r = Number(n > 0 ? `${int}.${kept}` : int);
    }
  }
  return x < 0 ? -r : r;
}

/** Python's repr() of a float: "1.0", "0.5843", "5e-05". */
export function pyFloat(x: number): string {
  if (Number.isNaN(x)) return 'nan';
  if (!Number.isFinite(x)) return x > 0 ? 'inf' : '-inf';
  if (x === 0) return Object.is(x, -0) ? '-0.0' : '0.0';
  const ax = Math.abs(x);
  if (ax < 1e-4 || ax >= 1e16) {
    const [m, e] = x.toExponential().split('e');
    const exp = Number(e);
    return `${m}e${exp < 0 ? '-' : '+'}${String(Math.abs(exp)).padStart(2, '0')}`;
  }
  return Number.isInteger(x) ? x.toFixed(1) : String(x);
}

const f = (x: number, n: number) => pyFloat(pyRound(x, n));
const b = (x: boolean) => (x ? 'True' : 'False');
const sec = (ms: number) => f(ms / 1000, 2);

/** CGPA and AI hours as typed; empty when not given. */
function num(raw: string, n: number): string {
  const v = Number(raw.trim());
  return raw.trim() === '' || Number.isNaN(v) ? '' : f(v, n);
}

function learnerCells(s: Session) {
  const intake = s.intake;
  return {
    session_id: s.sessionId ?? '',
    learner_id: s.learnerId ?? '',
    group: s.group,
    major: intake?.major ?? '',
    year: intake ? String(Number(intake.year)) : '',
    cgpa: intake ? num(intake.cgpa, 2) : '',
  };
}

/** 29 rows: 7 warm-up, 12 practice, 10 final, in that order. */
export function observationRows(s: Session): ObservationRow[] {
  const who = learnerCells(s);
  const test = (phase: 'baseline' | 'final') =>
    s[phase].map(
      (a, i): ObservationRow => ({
        ...who,
        phase,
        problem_number: String(i + 1),
        problem_id: a.problemId,
        help_level: 'no_ai',
        help_requested: 'False',
        help_requests: '0',
        help_before_first_try: 'False',
        attempts: '1',
        first_try_correct: b(a.correct),
        solved: b(a.correct),
        errors: a.correct ? '0' : '1',
        response_time_seconds: sec(a.ms),
        total_time_seconds: sec(a.ms),
        clean_bkt_observation: '',
        p_learned_before: '',
        p_learned_after: '',
      }),
    );
  const practice = s.practice.map(
    (r, i): ObservationRow => ({
      ...who,
      phase: 'practice',
      problem_number: String(i + 1),
      problem_id: r.problemId,
      help_level: r.help,
      help_requested: b(r.helpRequests > 0),
      help_requests: String(r.helpRequests),
      help_before_first_try: b(r.helpBeforeFirstTry),
      attempts: String(r.attempts),
      first_try_correct: b(r.firstTryCorrect),
      solved: b(r.solved),
      errors: String(r.attempts - (r.solved ? 1 : 0)),
      response_time_seconds: sec(r.firstTryMs),
      total_time_seconds: sec(r.totalMs),
      clean_bkt_observation: b(r.clean),
      p_learned_before: f(r.pBefore, 5),
      p_learned_after: f(r.pAfter, 5),
    }),
  );
  return [...test('baseline'), ...practice, ...test('final')];
}

export function resultRow(s: Session): ResultRow {
  const right = (xs: { correct: boolean }[]) => xs.filter((x) => x.correct).length;
  const base = right(s.baseline);
  const firstTry = s.practice.filter((r) => r.firstTryCorrect).length;
  const solved = s.practice.filter((r) => r.solved).length;
  const fin = right(s.final);
  const nB = BANK.baseline.length;
  const nP = BANK.practice.length;
  const nF = BANK.final.length;
  const meanMs = s.practice.reduce((t, r) => t + r.firstTryMs, 0) / s.practice.length;
  return {
    ...learnerCells(s),
    weekly_ai_use_hours: s.intake ? num(s.intake.aiHours, 2) : '',
    baseline_score_7: String(base),
    baseline_accuracy: f(base / nB, 6),
    practice_first_try_score_12: String(firstTry),
    practice_solved_score_12: String(solved),
    practice_first_try_accuracy: f(firstTry / nP, 6),
    practice_solved_accuracy: f(solved / nP, 6),
    final_score_10: String(fin),
    final_accuracy: f(fin / nF, 6),
    baseline_to_final_gain_percentage_points: f(100 * (fin / nF - base / nB), 2),
    mean_practice_response_time_seconds: f(meanMs / 1000, 2),
    practice_total_errors: String(s.practice.reduce((t, r) => t + r.attempts - (r.solved ? 1 : 0), 0)),
    final_total_errors: String(nF - fin),
  };
}

/** A session belongs in the export once it is a finished, real study session. */
export function isExportable(s: Session): boolean {
  return !s.prototype && s.assigned && s.phase === 'done' && !!s.learnerId;
}

/** Group, then learner ID, the order the analysis files use. Plain code-point order, like Python's sort. */
export function sortSessions(list: Session[]): Session[] {
  const key = (s: Session) => [s.group, s.learnerId ?? ''];
  return [...list].sort((x, y) => {
    const [a, c] = [key(x), key(y)];
    return a[0] < c[0] ? -1 : a[0] > c[0] ? 1 : a[1] < c[1] ? -1 : a[1] > c[1] ? 1 : 0;
  });
}

/** Python csv QUOTE_MINIMAL. */
function cell(v: string): string {
  return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

export function toCsv<C extends string>(columns: readonly C[], rows: Record<C, string>[]): string {
  return [columns.join(','), ...rows.map((r) => columns.map((c) => cell(r[c])).join(','))].join('\n') + '\n';
}

export function studyCsvs(sessions: Session[]): { observations: string; results: string } {
  const list = sortSessions(sessions.filter(isExportable));
  return {
    observations: toCsv(OBSERVATION_COLUMNS, list.flatMap(observationRows)),
    results: toCsv(RESULT_COLUMNS, list.map(resultRow)),
  };
}
