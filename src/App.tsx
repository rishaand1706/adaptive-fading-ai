import { type Dispatch, useEffect, useReducer, useState } from 'react';
import { PrototypeBar } from './components/PrototypeBar';
import { ResearcherPanel } from './components/ResearcherPanel';
import { BANK } from './content/problems';
import { isExportable } from './export/csv';
import { Assign } from './phases/Assign';
import { AutoAssign, NoLink } from './phases/Remote';
import { RemoteResearcher } from './phases/RemoteResearcher';
import { linkId, markSent, REMOTE, type RemoteError, submitSession, wasSent } from './remote';
import { Consent } from './phases/Consent';
import { Done, type SendState } from './phases/Done';
import { Intake } from './phases/Intake';
import { Lesson } from './phases/Lesson';
import { Practice } from './phases/Practice';
import { Setup } from './phases/Setup';
import { TestPhase } from './phases/TestPhase';
import {
  loadResearcherOpen,
  loadSession,
  loadStudySessions,
  mergeSessions,
  saveResearcherOpen,
  saveSession,
  saveStudySessions,
} from './state/persist';
import { type Action, newSession, type Phase, reducer, type Session } from './state/session';

// Student-facing names for the six steps (Daksh slide 8, plus consent).
const STEPS: { phase: Phase; label: string }[] = [
  { phase: 'consent', label: 'Consent' },
  { phase: 'intake', label: 'About you' },
  { phase: 'baseline', label: 'Warm-up' },
  { phase: 'lesson', label: 'Lesson' },
  { phase: 'practice', label: 'Practice' },
  { phase: 'final', label: 'Final test' },
];

function Progress({ s }: { s: Session }) {
  if (s.phase === 'setup') return null;
  const phase = s.phase === 'assign' ? 'lesson' : s.phase;
  const at = phase === 'done' ? STEPS.length : STEPS.findIndex((x) => x.phase === phase);
  const bank = BANK[s.phase as keyof typeof BANK];
  const detail = bank && s.index >= 0 ? `, problem ${s.index + 1} of ${bank.length}` : '';
  return (
    <nav aria-label={`Step ${Math.min(at + 1, STEPS.length)} of ${STEPS.length}${detail}`}>
      <ol className="steps">
        {STEPS.map((x, i) => (
          <li key={x.phase} className={i < at ? 'done' : i === at ? 'now' : ''} aria-current={i === at ? 'step' : undefined}>
            {x.label}
          </li>
        ))}
      </ol>
    </nav>
  );
}

interface ScreenProps {
  s: Session;
  dispatch: Dispatch<Action>;
  sessions: Session[];
  onSessions: (list: Session[]) => void;
  saved: boolean | null;
  send: SendState | null;
  sendError: string;
  onRetry: () => void;
}

function Screen({ s, dispatch, sessions, onSessions, saved, send, sendError, onRetry }: ScreenProps) {
  switch (s.phase) {
    case 'setup':
      return REMOTE ? <NoLink /> : <Setup dispatch={dispatch} sessions={sessions} onSessions={onSessions} />;
    case 'assign':
      return REMOTE ? <AutoAssign s={s} dispatch={dispatch} /> : <Assign s={s} dispatch={dispatch} />;
    case 'consent':
      return <Consent dispatch={dispatch} study={!s.prototype} />;
    case 'intake':
      return <Intake dispatch={dispatch} />;
    case 'baseline':
    case 'final':
      return <TestPhase s={s} dispatch={dispatch} />;
    case 'lesson':
      return <Lesson dispatch={dispatch} />;
    case 'practice':
      return <Practice s={s} dispatch={dispatch} />;
    case 'done':
      return <Done s={s} saved={saved} send={send} sendError={sendError} onRetry={onRetry} dispatch={dispatch} />;
  }
}

const hash = () => (typeof location !== 'undefined' ? location.hash : '');

/**
 * Where a page load starts. In person: the session in progress, else researcher setup.
 * Remote: the personal link decides. The same ID resumes its own session; a new ID starts fresh.
 */
function initialSession(): Session {
  const saved = loadSession();
  if (!REMOTE) return saved ?? newSession('A', Date.now(), true);
  const id = linkId();
  if (!id) return newSession('A', Date.now(), true);
  if (saved && !saved.prototype && saved.learnerId === id) return saved;
  return reducer(newSession('A', Date.now(), true), { type: 'setup', learnerId: id, now: Date.now() });
}

export default function App() {
  const [s, dispatch] = useReducer(reducer, null, initialSession);
  const [researcher, setResearcher] = useState(loadResearcherOpen);
  const [where, setWhere] = useState(hash);
  const [sessions, setSessions] = useState(loadStudySessions);
  const [saved, setSaved] = useState<boolean | null>(null);
  const [send, setSend] = useState<SendState | null>(null);
  const [sendError, setSendError] = useState('');
  const [retry, setRetry] = useState(0);
  const team = !REMOTE && where === '#team';

  useEffect(() => saveSession(s), [s]);
  useEffect(() => saveResearcherOpen(researcher), [researcher]);
  useEffect(() => {
    const on = () => setWhere(hash());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  // Remote: on load, quietly resend any finished session in this browser the server never got
  // (e.g. a dropped connection before another student used the same computer).
  useEffect(() => {
    if (!REMOTE) return;
    for (const old of loadStudySessions()) {
      if (isExportable(old) && !wasSent(old) && old.learnerId !== s.learnerId) {
        submitSession(old).then(() => markSent(old), () => undefined);
      }
    }
    // Once per page load.
  }, []);

  // Remote: send the finished session; it stays in this browser until the server has it.
  useEffect(() => {
    if (!REMOTE || !isExportable(s)) return setSend(null);
    if (wasSent(s)) return setSend('sent');
    setSend('sending');
    setSendError('');
    let live = true;
    submitSession(s)
      .then(() => {
        markSent(s);
        if (live) setSend('sent');
      })
      .catch((e: RemoteError) => {
        if (!live) return;
        setSend(e.status === 409 ? 'duplicate' : 'failed');
        setSendError(e.message);
      });
    return () => {
      live = false;
    };
  }, [s, retry]);

  function updateSessions(list: Session[]) {
    setSessions(list);
    return saveStudySessions(list);
  }

  // A finished study session joins the list kept on this laptop (once; refreshes are harmless).
  // Remote too, as a local copy in case sending fails.
  useEffect(() => {
    if (!isExportable(s)) return setSaved(null);
    const stored = loadStudySessions();
    const already = stored.some((x) => x.learnerId === s.learnerId && x.startedAt === s.startedAt);
    setSaved(already ? true : updateSessions(mergeSessions(stored, [s])));
  }, [s]);

  // The tutor "types" for a moment before its scripted reply appears.
  const typing = s.current?.tutorTyping ?? false;
  useEffect(() => {
    if (!typing) return;
    const id = setTimeout(() => dispatch({ type: 'tutor_reply', now: Date.now() }), 700 + Math.random() * 600);
    return () => clearTimeout(id);
  }, [typing]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [s.phase, s.index]);

  return (
    <div className={`app ${researcher ? 'with-panel' : ''}`}>
      {team && <PrototypeBar group={s.group} researcher={researcher} onResearcher={setResearcher} dispatch={dispatch} />}
      <div className="study">
        <header className="study-head">
          <div className="study-name">
            Learning with an AI tutor
            <span>DS4101 study session · Plaksha University</span>
          </div>
          {!(REMOTE && where === '#researcher') && <Progress s={s} />}
        </header>
        <main className="stage">
          {REMOTE && where === '#researcher' ? (
            <RemoteResearcher />
          ) : (
            <Screen
              s={s}
              dispatch={dispatch}
              sessions={sessions}
              onSessions={updateSessions}
              saved={saved}
              send={send}
              sendError={sendError}
              onRetry={() => setRetry((n) => n + 1)}
            />
          )}
        </main>
      </div>
      {team && researcher && <ResearcherPanel s={s} onClose={() => setResearcher(false)} />}
    </div>
  );
}
