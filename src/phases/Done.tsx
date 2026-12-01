import type { Dispatch } from 'react';
import { REMOTE } from '../remote';
import type { Action, Session } from '../state/session';

export type SendState = 'sending' | 'sent' | 'failed' | 'duplicate';

interface Props {
  s: Session;
  saved: boolean | null;
  send: SendState | null;
  sendError: string;
  onRetry: () => void;
  dispatch: Dispatch<Action>;
}

export function Done({ s, saved, send, sendError, onRetry, dispatch }: Props) {
  if (REMOTE) return <RemoteDone send={send} error={sendError} onRetry={onRetry} />;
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

const REMOTE_COPY: Record<SendState, { title: string; body: string }> = {
  sending: { title: 'Sending your answers…', body: "Please keep this tab open for a moment." },
  sent: { title: "That's everything. Thank you.", body: 'Your answers have been sent. You can close this tab now.' },
  failed: { title: "Your answers haven't been sent yet", body: 'They are saved in this browser. Check your internet connection and press Try again.' },
  duplicate: { title: 'Already received', body: 'This study ID has already completed the study, so this run was not sent. Thank you.' },
};

function RemoteDone({ send, error, onRetry }: { send: SendState | null; error: string; onRetry: () => void }) {
  const copy = REMOTE_COPY[send ?? 'sending'];
  return (
    <section className="sheet narrow stack">
      <div className="stack-sm">
        <p className="eyebrow">Finished</p>
        <h1>{copy.title}</h1>
      </div>
      <p className="lead">{copy.body}</p>
      {send === 'failed' && (
        <>
          {error && <p className="help">{error}</p>}
          <div className="row">
            <button className="btn" onClick={onRetry}>
              Try again
            </button>
          </div>
        </>
      )}
      {send === 'sent' && (
        <p className="lead">When the study ends, every participant gets the full practice set with worked solutions.</p>
      )}
    </section>
  );
}
