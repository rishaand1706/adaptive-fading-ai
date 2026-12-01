import { type Dispatch, type FormEvent, useState } from 'react';
import { REMOTE } from '../remote';
import { exampleParticipantCode, hashParticipantCode } from '../state/persist';
import type { Action } from '../state/session';

/** `study`: the researcher already typed the study ID at setup, so no code is asked for here. */
export function Consent({ dispatch, study }: { dispatch: Dispatch<Action>; study: boolean }) {
  const [code, setCode] = useState(exampleParticipantCode);
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const ready = agree && (study || code.trim().length > 0) && !busy;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!ready) return;
    setBusy(true);
    if (study) return dispatch({ type: 'consent', now: Date.now() });
    const sessionId = await hashParticipantCode(code);
    dispatch({ type: 'consent', sessionId, now: Date.now() });
  }

  return (
    <form className="sheet narrow stack" onSubmit={submit}>
      <div className="stack-sm">
        <p className="eyebrow">Participant information</p>
        <h1>Before you start</h1>
        <p className="lead">
          This study looks at how students learn with help from an AI tutor. It takes about 70 minutes,{' '}
          {REMOTE ? 'on your own laptop or desktop computer' : 'on this laptop'}, in one sitting.
        </p>
      </div>

      <div className="info-grid">
        <section>
          <h2>What you'll do</h2>
          <ol>
            <li>Answer four questions about yourself.</li>
            <li>Solve 7 warm-up problems on your own.</li>
            <li>Watch a 21-minute video lesson.</li>
            <li>Solve 12 practice problems with an AI tutor.</li>
            <li>Solve 10 final problems on your own.</li>
          </ol>
        </section>
        <section>
          <h2>What we record</h2>
          <p>
            Your answers, how long each problem takes, and when you ask the AI for help. We never store your name, only
            the study ID {REMOTE ? 'in your link' : 'on your desk card'}.
          </p>
        </section>
        <section>
          <h2>Your choices</h2>
          <p>
            Taking part is voluntary and has no effect on your grades. You can stop at any time and ask for your data to
            be deleted, without giving a reason. Everyone gets the full practice set with worked solutions once the study
            ends.
          </p>
        </section>
        <section>
          <h2>Who runs it</h2>
          <p>
            Rishaan Damani and Daksh Bathla, for DS4101 Human Technology Interaction at Plaksha University. Ask either of
            us if anything is unclear.
          </p>
        </section>
      </div>

      {REMOTE && (
        <p className="lead">
          <strong>Please work alone</strong> and don't use ChatGPT, other AI tools or other websites while you take part. We
          are measuring what you learn, so outside help would make your answers unusable. Keep this tab open until the end;
          if you close it, the same link picks up where you left off.
        </p>
      )}

      <hr className="divider" />

      {!study && (
        <div className="field">
          <label htmlFor="participant-code">Participant code</label>
          <input
            id="participant-code"
            className="input"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            autoComplete="off"
            spellCheck={false}
          />
          <span className="help">It's on the card at your desk.</span>
        </div>
      )}

      <label className="check" htmlFor="agree">
        <input id="agree" type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
        <span>I've read this and I agree to take part.</span>
      </label>

      <div className="row">
        <button className="btn" type="submit" disabled={!ready}>
          Start the study
        </button>
      </div>
    </form>
  );
}
