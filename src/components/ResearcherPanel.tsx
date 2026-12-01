import { useMemo, useRef, useState } from 'react';
import { BANK } from '../content/problems';
import { GROUP_NAME, HELP_NAME } from '../labels';
import { currentHelp, exportSession, type Session, type TelemetryEvent } from '../state/session';
import { MasteryTrace } from './MasteryTrace';

const SCREEN: Record<Session['phase'], string> = {
  setup: 'Researcher setup',
  assign: 'Group assignment',
  consent: 'Consent',
  intake: 'About you',
  baseline: 'Warm-up test',
  lesson: 'Lesson',
  practice: 'Practice',
  final: 'Final test',
  done: 'Finished',
};

function where(s: Session): string {
  const bank = BANK[s.phase as keyof typeof BANK];
  if (!bank) return SCREEN[s.phase];
  return s.index === -1 ? `${SCREEN[s.phase]}, intro` : `${SCREEN[s.phase]}, problem ${s.index + 1} of ${bank.length}`;
}

const clock = (ms: number) => {
  const sec = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
};

const p3 = (v: unknown) => (typeof v === 'number' ? v.toFixed(3) : '');

function summarize(e: TelemetryEvent): string {
  const d = e.data ?? {};
  switch (e.type) {
    case 'answer_submitted':
      if (d.skipped) return 'skipped';
      return `${d.value}% · ${d.correct ? 'right' : 'wrong'}${d.attempt ? ` · try ${d.attempt}` : ''}`;
    case 'help_requested':
      return `${d.help} · "${d.text}"`;
    case 'help_shown':
      return `${d.help} · ${d.chars} chars`;
    case 'problem_shown':
      return d.help ? `help: ${d.help}` : '';
    case 'bkt_updated':
      return `${p3(d.pBefore)} → ${p3(d.pAfter)} · ${d.clean ? 'clean' : (d.reasons as string[]).join(', ')}`;
    case 'level_changed':
      return `${d.from} → ${d.to}${d.controlsHelp ? '' : ' (shadow only)'}`;
    case 'phase_started':
      return e.phase;
    case 'session_started':
      return `group ${d.group}`;
    case 'prototype_jump':
      return String(d.target);
    default:
      return '';
  }
}

function score(list: { correct: boolean }[], total: number) {
  return list.length ? `${list.filter((a) => a.correct).length} of ${total} right` : 'not taken yet';
}

export function ResearcherPanel({ s, onClose }: { s: Session; onClose: () => void }) {
  const [copied, setCopied] = useState<'idle' | 'ok' | 'fail'>('idle');
  const [showJson, setShowJson] = useState(false);
  const json = useMemo(() => JSON.stringify(exportSession(s), null, 2), [s]);
  const area = useRef<HTMLTextAreaElement>(null);
  const help = currentHelp(s);
  const recent = s.events.slice(-80).reverse();

  function copy() {
    navigator.clipboard
      .writeText(json)
      .then(() => setCopied('ok'))
      .catch(() => {
        setCopied('fail');
        setShowJson(true);
        requestAnimationFrame(() => area.current?.select());
      });
  }

  return (
    <aside className="rpanel" aria-label="Researcher view">
      <div className="rhead">
        <h2>Researcher view</h2>
        <button className="btn quiet small" onClick={onClose}>
          Close
        </button>
      </div>

      <section>
        <h3>Session</h3>
        <dl className="kv">
          <dt>Group</dt>
          <dd>
            {s.group} · {GROUP_NAME[s.group]}
          </dd>
          <dt>Screen</dt>
          <dd>{where(s)}</dd>
          <dt>Session ID</dt>
          <dd className="mono">{s.sessionId ?? 'set at consent'}</dd>
          <dt>Warm-up</dt>
          <dd>{score(s.baseline, BANK.baseline.length)}</dd>
          <dt>Final</dt>
          <dd>{score(s.final, BANK.final.length)}</dd>
        </dl>
      </section>

      <section>
        <h3>Fade engine</h3>
        <div className="mastery">
          <span className="big">{s.pLearned.toFixed(3)}</span>
          <span>P(learned)</span>
          <span className={`chip ${help === 'none' ? 'off' : ''}`}>{HELP_NAME[help]}</span>
        </div>
        {s.group !== 'C' && (
          <p className="shadow-note">
            Shadow estimate. This group's help is fixed, so mastery is logged for analysis but changes nothing on screen.
          </p>
        )}
        <div style={{ marginTop: '0.9rem' }}>
          <MasteryTrace records={s.practice} />
        </div>
      </section>

      <section>
        <h3>Practice problems</h3>
        {s.practice.length === 0 ? (
          <p className="shadow-note">No practice problems finished yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="rtable">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Help shown</th>
                  <th>1st try</th>
                  <th className="num">Asks</th>
                  <th className="num">Time</th>
                  <th>Counted</th>
                  <th className="num">P after</th>
                </tr>
              </thead>
              <tbody>
                {s.practice.map((r, i) => (
                  <tr key={r.problemId} title={r.reasons.join(', ')}>
                    <td>{i + 1}</td>
                    <td>{HELP_NAME[r.help]}</td>
                    <td className={r.firstTryCorrect ? '' : 'no'}>{r.firstTryCorrect ? 'right' : 'wrong'}</td>
                    <td className="num">{r.helpRequests}</td>
                    <td className="num">{clock(r.firstTryMs)}</td>
                    <td className={r.clean ? '' : 'no'}>{r.clean ? 'yes' : 'no'}</td>
                    <td className="num">{r.pAfter.toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <h3>Event log · newest first</h3>
        <ol className="log">
          {recent.map((e, i) => (
            <li key={s.events.length - i}>
              <time>{clock(e.t - s.startedAt)}</time>
              <div>
                <b>{e.type}</b>
                {e.problem && <span> {e.problem}</span>}
                {summarize(e) && <span> · {summarize(e)}</span>}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="stack-sm">
        <h3>Session record</h3>
        <p className="shadow-note">
          {s.events.length} events. This JSON is what the backend will receive at the end of a session.
        </p>
        <div className="row">
          <button className="btn small" onClick={copy}>
            Copy JSON
          </button>
          <button className="btn quiet small" onClick={() => setShowJson((v) => !v)}>
            {showJson ? 'Hide JSON' : 'Show JSON'}
          </button>
          {copied === 'ok' && <span className="shadow-note">Copied.</span>}
          {copied === 'fail' && <span className="shadow-note">Copy was blocked here. Select the text below instead.</span>}
        </div>
        {showJson && <textarea id="session-json" ref={area} className="json" readOnly value={json} />}
      </section>
    </aside>
  );
}
