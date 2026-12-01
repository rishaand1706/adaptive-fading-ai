import type { Dispatch } from 'react';
import type { Action, Session } from '../state/session';

export function Done({ s, saved, dispatch }: { s: Session; saved: boolean | null; dispatch: Dispatch<Action> }) {
  return (
    <section className="sheet narrow stack">
      <div className="stack-sm">
        <p className="eyebrow">Finished</p>
        <h1>That's everything. Thank you.</h1>
      </div>
      <p className="lead">
        Your answers are saved under your study ID, <code>{s.learnerId ?? s.sessionId ?? 'not set'}</code>. Your name is
        not stored.
      </p>
      <p className="lead">When the study ends, every participant gets the full practice set with worked solutions.</p>
      <p className="lead">Please let the researcher know you've finished.</p>

      {!s.prototype && (
        <>
          <hr className="divider" />
          <div className="stack-sm">
            <p className="eyebrow">Researcher only</p>
            <p className="help">
              {saved === false
                ? "This browser refused to save the session. Don't close the tab: open the team bar (add #team to the address) and copy the session record."
                : 'Saved on this laptop with the other finished sessions.'}
            </p>
            <div className="row">
              <button className="btn quiet small" onClick={() => dispatch({ type: 'new_participant', now: Date.now() })}>
                Next participant
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
