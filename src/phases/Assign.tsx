import { type Dispatch, useState } from 'react';
import { BANK } from '../content/problems';
import type { Group } from '../engine/bkt';
import type { Action, Session } from '../state/session';

/**
 * Between the warm-up and the lesson: the researcher assigns the group, so the split can
 * balance major, year, CGPA, AI use and warm-up score (Daksh slide 9). Letters only, so
 * the participant doesn't see what each group is.
 */
export function Assign({ s, dispatch }: { s: Session; dispatch: Dispatch<Action> }) {
  const [group, setGroup] = useState<Group | ''>('');
  const score = s.baseline.filter((a) => a.correct).length;
  const i = s.intake;

  return (
    <section className="sheet narrow stack">
      <div className="stack-sm">
        <p className="eyebrow">Warm-up done</p>
        <h1>Please call the researcher over</h1>
        <p className="lead">Thanks. The researcher will set up the next part, a short video lesson.</p>
      </div>

      <hr className="divider" />

      <div className="stack-sm">
        <p className="eyebrow">Researcher only</p>
        <dl className="kv">
          <dt>Study ID</dt>
          <dd className="mono">{s.learnerId}</dd>
          <dt>Warm-up</dt>
          <dd>
            {score} of {BANK.baseline.length} right
          </dd>
          <dt>Programme, year</dt>
          <dd>
            {i?.major}, year {i?.year}
          </dd>
          <dt>CGPA</dt>
          <dd>{i?.cgpa || 'not given'}</dd>
          <dt>AI use</dt>
          <dd>{i?.aiHours} h a week</dd>
        </dl>
      </div>

      <fieldset className="field">
        <legend>Group from the balancing sheet</legend>
        <div className="choices">
          {(['A', 'B', 'C'] as const).map((g) => (
            <label key={g} className="choice">
              <input type="radio" name="group" id={`group-${g}`} checked={group === g} onChange={() => setGroup(g)} />
              <span>{g}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="row">
        <button className="btn" disabled={!group} onClick={() => group && dispatch({ type: 'assign', group, now: Date.now() })}>
          Assign and start the lesson
        </button>
      </div>
    </section>
  );
}
