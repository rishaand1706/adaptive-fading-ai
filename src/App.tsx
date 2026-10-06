import { type Dispatch, useEffect, useReducer, useState } from 'react';
import { PrototypeBar } from './components/PrototypeBar';
import { ResearcherPanel } from './components/ResearcherPanel';
import { BANK } from './content/problems';
import { Consent } from './phases/Consent';
import { Done } from './phases/Done';
import { Intake } from './phases/Intake';
import { Lesson } from './phases/Lesson';
import { Practice } from './phases/Practice';
import { TestPhase } from './phases/TestPhase';
import { loadResearcherOpen, loadSession, randomGroup, saveResearcherOpen, saveSession } from './state/persist';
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
  const at = s.phase === 'done' ? STEPS.length : STEPS.findIndex((x) => x.phase === s.phase);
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

function Screen({ s, dispatch }: { s: Session; dispatch: Dispatch<Action> }) {
  switch (s.phase) {
    case 'consent':
      return <Consent dispatch={dispatch} />;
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
      return <Done s={s} />;
  }
}

export default function App() {
  const [s, dispatch] = useReducer(reducer, null, () => loadSession() ?? newSession(randomGroup(), Date.now()));
  const [researcher, setResearcher] = useState(loadResearcherOpen);

  useEffect(() => saveSession(s), [s]);
  useEffect(() => saveResearcherOpen(researcher), [researcher]);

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
      <PrototypeBar group={s.group} researcher={researcher} onResearcher={setResearcher} dispatch={dispatch} />
      <div className="study">
        <header className="study-head">
          <div className="study-name">
            Learning with an AI tutor
            <span>DS4101 study session · Plaksha University</span>
          </div>
          <Progress s={s} />
        </header>
        <main className="stage">
          <Screen s={s} dispatch={dispatch} />
        </main>
      </div>
      {researcher && <ResearcherPanel s={s} onClose={() => setResearcher(false)} />}
    </div>
  );
}
