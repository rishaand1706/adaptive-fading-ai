import type { Session } from '../state/session';

export function Done({ s }: { s: Session }) {
  return (
    <section className="sheet narrow stack">
      <div className="stack-sm">
        <p className="eyebrow">Finished</p>
        <h1>That's everything. Thank you.</h1>
      </div>
      <p className="lead">
        Your answers are saved under an anonymous ID, <code>{s.sessionId ?? 'not set'}</code>. Your participant code is not
        stored.
      </p>
      <p className="lead">When the study ends, every participant gets the full practice set with worked solutions.</p>
      <p className="lead">You can close this tab now.</p>
    </section>
  );
}
