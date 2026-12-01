import { type Dispatch, type FormEvent, useState } from 'react';
import { AnswerField } from '../components/AnswerField';
import { TutorPanel } from '../components/TutorPanel';
import { parseAnswer } from '../content/bayes';
import { BANK, stem } from '../content/problems';
import { MAX_PRACTICE_ATTEMPTS } from '../engine/config';
import { type Action, type Attempting, currentHelp, currentProblem, type Session } from '../state/session';

/** Daksh slide 8, step 4: 12 problems with the AI tutor. The only step that differs by group. */
export function Practice({ s, dispatch }: { s: Session; dispatch: Dispatch<Action> }) {
  if (s.index === -1) {
    return (
      <section className="sheet narrow stack">
        <div className="stack-sm">
          <p className="eyebrow">Practice</p>
          <h1>12 problems with an AI tutor</h1>
          <p className="lead">
            You get up to {MAX_PRACTICE_ATTEMPTS} tries on each problem and see whether each answer is right. The AI tutor
            sits beside the problem. Ask it whenever you're stuck. The top of its panel shows what it can do for you.
          </p>
        </div>
        <div className="row">
          <button className="btn" onClick={() => dispatch({ type: 'start_phase', now: Date.now() })}>
            Start practising
          </button>
        </div>
      </section>
    );
  }

  const problem = currentProblem(s)!;
  const c = s.current!;
  const total = BANK.practice.length;
  const outOfTries = !c.solved && c.attempts >= MAX_PRACTICE_ATTEMPTS;

  return (
    <div className="practice">
      <section className="sheet stack">
        <div className="problem-meta">
          <p className="problem-no">
            Problem {s.index + 1} <small>of {total}</small>
          </p>
          <Tries used={c.attempts} />
        </div>
        <p className="stem">{stem(problem)}</p>
        <PracticeAnswer key={problem.id} id={problem.id} c={c} last={s.index + 1 === total} dispatch={dispatch} />
      </section>
      <TutorPanel
        key={problem.id}
        help={currentHelp(s)}
        chat={c.chat}
        typing={c.tutorTyping}
        solved={c.solved}
        outOfTries={outOfTries}
        requests={c.helpRequests}
        dispatch={dispatch}
      />
    </div>
  );
}

function Tries({ used }: { used: number }) {
  return (
    <span className="tries" title={`${used} of ${MAX_PRACTICE_ATTEMPTS} tries used`} aria-label={`${used} of ${MAX_PRACTICE_ATTEMPTS} tries used`}>
      {Array.from({ length: MAX_PRACTICE_ATTEMPTS }, (_, i) => (
        <i key={i} className={i < used ? 'used' : ''} />
      ))}
    </span>
  );
}

function PracticeAnswer({ id, c, last, dispatch }: { id: string; c: Attempting; last: boolean; dispatch: Dispatch<Action> }) {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const left = MAX_PRACTICE_ATTEMPTS - c.attempts;
  const finished = c.solved || left === 0;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (finished) return;
    if (parseAnswer(value) === null) return setError('Enter a number, like 12.5.');
    dispatch({ type: 'attempt', value, now: Date.now() });
  }

  const next = (
    <button type="button" className="btn small" onClick={() => dispatch({ type: 'next', now: Date.now() })} autoFocus>
      {last ? 'Go to the final test' : 'Next problem'}
    </button>
  );

  return (
    <form className="stack" onSubmit={submit}>
      <AnswerField id={`answer-${id}`} value={value} onChange={(v) => (setValue(v), setError(''))} disabled={finished}>
        {!finished && (
          <button className="btn" type="submit">
            Check answer
          </button>
        )}
      </AnswerField>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div aria-live="polite">
        {c.solved && (
          <div className="feedback good">
            <span>Right. Well done.</span>
            {next}
          </div>
        )}
        {!c.solved && c.lastAnswerWrong && left > 0 && (
          <div className="feedback bad">
            <span>
              Not quite. Try again. {left} {left === 1 ? 'try' : 'tries'} left.
            </span>
          </div>
        )}
        {!c.solved && left === 0 && (
          <div className="feedback bad">
            <span>That was your last try on this one.</span>
            {next}
          </div>
        )}
      </div>
    </form>
  );
}
