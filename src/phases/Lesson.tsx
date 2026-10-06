import type { Dispatch } from 'react';
import type { Action } from '../state/session';

/** Daksh slide 8, step 3: the same short recorded video for every group. */
export function Lesson({ dispatch }: { dispatch: Dispatch<Action> }) {
  return (
    <section className="sheet narrow stack">
      <div className="stack-sm">
        <p className="eyebrow">Lesson</p>
        <h1>Reading a test result</h1>
        <p className="lead">Watch the whole video before you continue. Everyone in the study sees the same one.</p>
      </div>

      <div className="video" role="img" aria-label="Placeholder for the lesson video">
        <div>
          <div className="play" />
          Lesson video goes here
          <small>Recorded by the study team. Not filmed yet.</small>
        </div>
      </div>

      <div className="stack-sm">
        <h2 style={{ fontSize: 'var(--t-lg)' }}>In this lesson</h2>
        <ul className="covers">
          <li>Why a test that is 90% accurate can still be wrong most of the time it says yes</li>
          <li>Turning percentages into counts out of 1,000 or 10,000</li>
          <li>Finding what share of all the yes results are real</li>
        </ul>
      </div>

      <div className="row">
        <button className="btn" onClick={() => dispatch({ type: 'lesson_done', now: Date.now() })}>
          I've watched the lesson
        </button>
      </div>
    </section>
  );
}
