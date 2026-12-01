import { describe, expect, it } from 'vitest';
import { answerPercent } from '../src/content/bayes';
import { currentProblem, newSession, reducer, type Session } from '../src/state/session';
import type { Group } from '../src/engine/bkt';
import { isExportable, observationRows, pyFloat, pyRound, resultRow, studyCsvs } from '../src/export/csv';

// The header lines of the analysis files, character for character.
const OBS_HEADER =
  'session_id,learner_id,group,major,year,cgpa,phase,problem_number,problem_id,help_level,help_requested,help_requests,help_before_first_try,attempts,first_try_correct,solved,errors,response_time_seconds,total_time_seconds,clean_bkt_observation,p_learned_before,p_learned_after';
const RES_HEADER =
  'session_id,learner_id,group,major,year,cgpa,weekly_ai_use_hours,baseline_score_7,baseline_accuracy,practice_first_try_score_12,practice_solved_score_12,practice_first_try_accuracy,practice_solved_accuracy,final_score_10,final_accuracy,baseline_to_final_gain_percentage_points,mean_practice_response_time_seconds,practice_total_errors,final_total_errors';

describe('Python number formatting', () => {
  it('rounds like Python round()', () => {
    expect(pyRound(2.675, 2)).toBe(2.67); // 2.675 is stored just below
    expect(pyRound(0.125, 2)).toBe(0.12); // exact tie: to even
    expect(pyRound(0.375, 2)).toBe(0.38);
    expect(pyRound(2.5, 0)).toBe(2);
    expect(pyRound(3.5, 0)).toBe(4);
    expect(pyRound(4 / 7, 6)).toBe(0.571429);
    expect(pyRound(-40 / 7, 2)).toBe(-5.71);
    expect(pyRound(163.98499999999999, 2)).toBe(163.98);
  });

  it('prints like Python repr()', () => {
    expect(['1.0', '0.0', '0.5843', '42.86', '-5.71', '120.0', '5e-05', '0.0001'].join()).toBe(
      [1, 0, 0.5843, 42.86, -5.71, 120, 0.00005, 0.0001].map(pyFloat).join(),
    );
  });
});

/** A whole study session the way the researcher and student click through it. */
function study(learnerId: string, group: Group, opts: { major?: string; rightFirst?: (i: number) => boolean } = {}) {
  let t = 1_000_000;
  let s: Session = newSession('A', t, true);
  const d = (a: object, dt = 1_000) => (s = reducer(s, { ...a, now: (t += dt) } as never));
  d({ type: 'setup', learnerId });
  d({ type: 'consent' });
  d({ type: 'intake', intake: { major: opts.major ?? 'CSAI', year: '3', cgpa: '8.5', aiHours: '4.25' } });
  d({ type: 'start_phase' });
  for (let i = 0; i < 7; i++) {
    const right = answerPercent(currentProblem(s)!).toFixed(1);
    d({ type: 'test_answer', value: i < 4 ? right : '99', skipped: false }, 30_000);
  }
  expect(s.phase).toBe('assign');
  d({ type: 'assign', group });
  d({ type: 'lesson_done' });
  d({ type: 'start_phase' });
  for (let i = 0; i < 12; i++) {
    const right = answerPercent(currentProblem(s)!).toFixed(1);
    if (i === 0) {
      d({ type: 'ask', text: "I'm stuck" }, 5_000);
      d({ type: 'tutor_reply' }, 1_000);
    }
    const first = opts.rightFirst?.(i) ?? true;
    d({ type: 'attempt', value: first ? right : '99' }, 60_000 - (i === 0 ? 6_000 : 0));
    if (!first) d({ type: 'attempt', value: right }, 20_000);
    d({ type: 'next' }, 3_000);
  }
  d({ type: 'start_phase' });
  for (let i = 0; i < 10; i++) {
    const right = answerPercent(currentProblem(s)!).toFixed(1);
    d({ type: 'test_answer', value: i < 9 ? right : '99', skipped: false }, 45_500);
  }
  expect(s.phase).toBe('done');
  return s;
}

describe('study export', () => {
  const s = study('p-007', 'C', { rightFirst: (i) => i !== 3 });

  it('a finished study session is exportable; prototype runs never are', () => {
    expect(isExportable(s)).toBe(true);
    expect(isExportable(reducer(newSession('C', 0), { type: 'jump', target: 'done', sessionId: 'x', now: 1 }))).toBe(false);
  });

  it('writes 29 observation rows in the analysis order', () => {
    const rows = observationRows(s);
    expect(rows.map((r) => `${r.phase}:${r.problem_number}:${r.problem_id}`)).toEqual([
      ...Array.from({ length: 7 }, (_, i) => `baseline:${i + 1}:b${i + 1}`),
      ...Array.from({ length: 12 }, (_, i) => `practice:${i + 1}:p${i + 1}`),
      ...Array.from({ length: 10 }, (_, i) => `final:${i + 1}:f${i + 1}`),
    ]);
  });

  it('formats rows exactly like the analysis files', () => {
    const { observations, results } = studyCsvs([s]);
    const obs = observations.split('\n');
    expect(obs[0]).toBe(OBS_HEADER);
    expect(obs[1]).toBe('session_p-007,p-007,C,CSAI,3,8.5,baseline,1,b1,no_ai,False,0,False,1,True,True,0,30.0,30.0,,,');
    expect(obs[5]).toBe('session_p-007,p-007,C,CSAI,3,8.5,baseline,5,b5,no_ai,False,0,False,1,False,False,1,30.0,30.0,,,');
    // practice 1: asked before trying, right first time after 60 s, total ends at that answer
    expect(obs[8]).toBe('session_p-007,p-007,C,CSAI,3,8.5,practice,1,p1,worked,True,1,True,1,True,True,0,60.0,60.0,False,0.2,0.17576');
    // practice 4: C is on hints by now (two clean answers); wrong first, right second: 2 attempts, 1 error, total 80 s
    expect(obs[11].split(',').slice(9, 19)).toEqual(['hint', 'False', '0', 'False', '2', 'False', 'True', '1', '60.0', '80.0']);
    expect(obs.at(-1)).toBe('');
    expect(obs).toHaveLength(31);

    const res = results.split('\n');
    expect(res[0]).toBe(RES_HEADER);
    expect(res[1]).toBe('session_p-007,p-007,C,CSAI,3,8.5,4.25,4,0.571429,11,12,0.916667,1.0,9,0.9,32.86,60.0,1,1');
  });

  it('matches the results row to its own observation rows', () => {
    const r = resultRow(s);
    const rows = observationRows(s);
    const right = (phase: string) => rows.filter((x) => x.phase === phase && x.first_try_correct === 'True').length;
    expect(Number(r.baseline_score_7)).toBe(right('baseline'));
    expect(Number(r.practice_first_try_score_12)).toBe(right('practice'));
    expect(Number(r.final_score_10)).toBe(right('final'));
  });

  it('orders learners by group, then study ID, and skips unfinished or prototype runs', () => {
    const list = [study('p-010', 'B'), study('p-002', 'C'), study('p-003', 'A'), study('p-001', 'B')];
    const proto = reducer(newSession('A', 0), { type: 'jump', target: 'practice', sessionId: 'x', now: 1 });
    const ids = studyCsvs([...list, proto]).results.split('\n').slice(1, -1).map((l) => l.split(',')[1]);
    expect(ids).toEqual(['p-003', 'p-001', 'p-010', 'p-002']);
  });

  it('quotes a typed programme that contains a comma, the way Python csv does', () => {
    const other = study('p-020', 'A', { major: 'Economics, Finance' });
    expect(studyCsvs([other]).results.split('\n')[1]).toContain(',"Economics, Finance",');
  });
});
