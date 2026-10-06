import { describe, expect, it } from 'vitest';
import { answerPercent } from '../src/content/bayes';
import type { Problem } from '../src/content/problems';
import { LEVEL_RANK, type Group, type HelpLevel } from '../src/engine/bkt';
import { type Action, currentHelp, currentProblem, type EventType, newSession, reducer, type Session } from '../src/state/session';

interface Plan {
  ask?: boolean;
  correct: boolean;
  seconds?: number;
}

type WithoutNow<A> = A extends unknown ? Omit<A, 'now'> : never;

/** Drive a whole session through the reducer, the way a student would click through it. */
function simulate(group: Group, plan: (p: Problem, i: number) => Plan) {
  let t = 0;
  let s: Session = newSession(group, t);
  const d = (a: WithoutNow<Action> & { dt?: number }) => {
    t += a.dt ?? 1000;
    s = reducer(s, { ...a, now: t } as Action);
  };

  d({ type: 'consent', sessionId: 'test' });
  d({ type: 'intake', intake: { major: 'CS', year: '3', cgpa: '8.5', aiUse: 'Daily' } });
  d({ type: 'start_phase' });
  for (let i = 0; i < 7; i++) d({ type: 'test_answer', value: '50', skipped: i === 6, dt: 30_000 });
  expect(s.phase).toBe('lesson');
  d({ type: 'lesson_done' });
  d({ type: 'start_phase' });

  const helps: HelpLevel[] = [];
  for (let i = 0; i < 12; i++) {
    const problem = currentProblem(s)!;
    const step = plan(problem, i);
    helps.push(currentHelp(s));
    if (step.ask) {
      d({ type: 'ask', text: "I'm stuck" });
      d({ type: 'tutor_reply' });
    }
    const right = answerPercent(problem).toFixed(1);
    const wrong = String(answerPercent(problem) + 20);
    d({ type: 'attempt', value: step.correct ? right : wrong, dt: (step.seconds ?? 40) * 1000 });
    if (!step.correct) {
      d({ type: 'attempt', value: wrong });
      d({ type: 'attempt', value: wrong });
    }
    d({ type: 'next' });
  }
  expect(s.phase).toBe('final');
  d({ type: 'start_phase' });
  for (let i = 0; i < 10; i++) d({ type: 'test_answer', value: '50', skipped: false, dt: 30_000 });
  expect(s.phase).toBe('done');
  return { s, helps };
}

const isMonotone = (helps: HelpLevel[]) => helps.every((h, i) => i === 0 || LEVEL_RANK[h] <= LEVEL_RANK[helps[i - 1]]);

describe('help by group (Daksh slide 10)', () => {
  const perfect = () => ({ correct: true });

  it('A gets the full solution on every problem', () => {
    expect(new Set(simulate('A', perfect).helps)).toEqual(new Set(['solution']));
  });

  it('B gets a strategy hint on every problem', () => {
    expect(new Set(simulate('B', perfect).helps)).toEqual(new Set(['hint']));
  });

  it('C fades worked step -> hint -> none for a student who keeps getting it right', () => {
    const { helps } = simulate('C', perfect);
    expect(helps).toEqual(['worked', 'worked', 'hint', ...Array(9).fill('none')]);
  });

  it('C never steps back up, even after wrong answers at "none"', () => {
    const { helps, s } = simulate('C', (_, i) => ({ correct: i < 3 || i % 2 === 0 }));
    expect(isMonotone(helps)).toBe(true);
    expect(helps.slice(3)).toEqual(Array(9).fill('none'));
    expect(s.practice[3].pAfter).toBeLessThan(0.95); // wrong at problem 4: mastery dropped, help did not come back
  });

  it('C never fades for a student who asks the AI before every answer (the risk to flag)', () => {
    const { helps } = simulate('C', () => ({ ask: true, correct: true }));
    expect(new Set(helps)).toEqual(new Set(['worked']));
  });

  it('C does not count slow answers as mastery', () => {
    const { helps, s } = simulate('C', () => ({ correct: true, seconds: 200 }));
    expect(new Set(helps)).toEqual(new Set(['worked']));
    expect(s.practice[0].reasons).toEqual(['over 1.25× expected time']);
  });

  it('A and B still track mastery in shadow, without it changing their help', () => {
    const { s } = simulate('A', perfect);
    expect(s.fadeLevel).toBe('none');
    expect(s.events.some((e) => e.type === 'level_changed' && e.data?.controlsHelp === false)).toBe(true);
  });
});

describe('session record', () => {
  it('logs every event type a full run produces', () => {
    const { s } = simulate('C', (_, i) => ({ correct: true, ask: i === 0 }));
    const types = new Set(s.events.map((e) => e.type));
    const expected: EventType[] = [
      'session_started', 'consent_given', 'survey_submitted', 'phase_started', 'problem_shown',
      'answer_submitted', 'help_requested', 'help_shown', 'problem_completed', 'bkt_updated', 'level_changed',
    ];
    for (const t of expected) expect(types).toContain(t);
  });

  it('keeps 7 baseline, 12 practice and 10 final answers', () => {
    const { s } = simulate('B', () => ({ correct: true }));
    expect(s.baseline).toHaveLength(7);
    expect(s.baseline[6].skipped).toBe(true);
    expect(s.practice).toHaveLength(12);
    expect(s.final).toHaveLength(10);
  });

  it('ignores help requests once group C is at "none"', () => {
    let s = reducer(newSession('C', 0), { type: 'jump', target: 'practice-none', sessionId: 'x', now: 1 });
    expect(currentHelp(s)).toBe('none');
    const before = s;
    s = reducer(s, { type: 'ask', text: 'help', now: 2 });
    expect(s).toBe(before);
  });

  it('jumps land where their menu labels say, with a real record behind them', () => {
    const hint = reducer(newSession('C', 0), { type: 'jump', target: 'practice-hint', sessionId: 'x', now: 1 });
    expect([hint.phase, hint.index, currentHelp(hint)]).toEqual(['practice', 4, 'hint']);
    expect(hint.practice).toHaveLength(4);
    expect(hint.pLearned).toBe(hint.practice[3].pAfter);

    const none = reducer(newSession('C', 0), { type: 'jump', target: 'practice-none', sessionId: 'x', now: 1 });
    expect([none.index, currentHelp(none)]).toEqual([8, 'none']);
    expect(none.practice.map((r) => r.help)).toEqual(['worked', 'worked', 'hint', 'hint', 'hint', 'none', 'none', 'none']);

    const b = reducer(newSession('B', 0), { type: 'jump', target: 'practice-none', sessionId: 'x', now: 1 });
    expect(currentHelp(b)).toBe('hint');
    expect(b.current?.chat).toEqual([]);
  });
});
