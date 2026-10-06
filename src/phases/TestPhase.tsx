import { type Dispatch, type FormEvent, useState } from 'react';
import { AnswerField } from '../components/AnswerField';
import { parseAnswer } from '../content/bayes';
import { BANK, type Problem, stem } from '../content/problems';
import { type Action, currentProblem, type Session } from '../state/session';

const COPY = {
  baseline: {
    eyebrow: 'Warm-up test',
    title: '7 problems, on your own',
    body: "No AI and no feedback in this part. Some of these may look unfamiliar, and that's expected. Answer as best you can, and skip any you can't attempt.",
    start: 'Start the warm-up',
  },
  final: {
    eyebrow: 'Final test',
    title: '10 new problems, on your own',
    body: "The AI is off for this part, and you won't see whether answers are right. Take your time.",
    start: 'Start the final test',
  },
};

/** Baseline and final test: same screens, no AI, one answer each, no feedback. */
export function TestPhase({ s, dispatch }: { s: Session; dispatch: Dispatch<Action> }) {
  const phase = s.phase === 'final' ? 'final' : 'baseline';
  const copy = COPY[phase];

  if (s.index === -1) {
    return (
      <section className="sheet narrow stack">
        <div className="stack-sm">
          <p className="eyebrow">{copy.eyebrow}</p>
          <h1>{copy.title}</h1>
          <p className="lead">{copy.body}</p>
        </div>
        <div className="row">
          <button className="btn" onClick={() => dispatch({ type: 'start_phase', now: Date.now() })}>
            {copy.start}
          </button>
        </div>
      </section>
    );
  }

  const problem = currentProblem(s)!;
  return <TestProblem key={problem.id} problem={problem} n={s.index + 1} total={BANK[phase].length} dispatch={dispatch} />;
}

function TestProblem({ problem, n, total, dispatch }: { problem: Problem; n: number; total: number; dispatch: Dispatch<Action> }) {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');

  function submit(e: FormEvent) {
    e.preventDefault();
    if (parseAnswer(value) === null) return setError('Enter a number, like 12.5. Or skip this one.');
    dispatch({ type: 'test_answer', value, skipped: false, now: Date.now() });
  }

  return (
    <form className="sheet narrow stack" onSubmit={submit}>
      <div className="problem-meta">
        <p className="problem-no">
          Problem {n} <small>of {total}</small>
        </p>
        <span className="ai-off">AI off</span>
      </div>
      <p className="stem">{stem(problem)}</p>
      <AnswerField id={`answer-${problem.id}`} value={value} onChange={(v) => (setValue(v), setError(''))} />
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="row">
        <button className="btn" type="submit">
          {n === total ? 'Submit and finish' : 'Submit answer'}
        </button>
        <button
          type="button"
          className="link-btn"
          onClick={() => dispatch({ type: 'test_answer', value: '', skipped: true, now: Date.now() })}
        >
          Skip this problem
        </button>
      </div>
    </form>
  );
}
