import { type Dispatch, useEffect, useState } from 'react';
import { RemoteError, requestGroup } from '../remote';
import type { Action, Session } from '../state/session';

/** Remote mode, opened without a personal link. */
export function NoLink() {
  return (
    <section className="sheet narrow stack">
      <div className="stack-sm">
        <p className="eyebrow">Study link needed</p>
        <h1>Please use your personal link</h1>
        <p className="lead">
          This study needs the link the research team sent you. It ends in something like <code>?id=p-031</code>. Open
          that link to start.
        </p>
      </div>
      <p className="help">
        Research team: <a href="#researcher">researcher page</a>.
      </p>
    </section>
  );
}

/** Remote mode, after the warm-up: the server picks the group so the groups stay balanced. */
export function AutoAssign({ s, dispatch }: { s: Session; dispatch: Dispatch<Action> }) {
  const [error, setError] = useState<RemoteError | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    setError(null);
    requestGroup(s)
      .then((group) => live && dispatch({ type: 'assign', group, now: Date.now() }))
      .catch((e: RemoteError) => live && setError(e));
    return () => {
      live = false;
    };
    // Only re-run on "Try again"; the session doesn't change while this screen is up.
  }, [attempt]);

  const done = error?.status === 409;
  return (
    <section className="sheet narrow stack">
      <div className="stack-sm">
        <p className="eyebrow">Warm-up done</p>
        <h1>{done ? 'You have already taken part' : error ? 'Something went wrong' : 'Setting up the next part…'}</h1>
        <p className="lead">
          {done
            ? 'This study ID has already completed the study, so it can only be taken once. Thank you.'
            : error
              ? `${error.message} Your answers so far are saved in this browser.`
              : 'Next is a short video lesson. This takes a second.'}
        </p>
      </div>
      {error && !done && (
        <div className="row">
          <button className="btn" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </button>
        </div>
      )}
    </section>
  );
}
