import { type Dispatch, useState } from 'react';
import type { Group } from '../engine/bkt';
import { GROUP_NAME } from '../labels';
import { randomId } from '../state/persist';
import type { Action, JumpTarget } from '../state/session';

const JUMPS: { target: JumpTarget; label: string }[] = [
  { target: 'consent', label: 'Consent' },
  { target: 'intake', label: 'About you' },
  { target: 'baseline', label: 'Warm-up test' },
  { target: 'lesson', label: 'Lesson' },
  { target: 'practice', label: 'Practice, problem 1' },
  { target: 'practice-hint', label: 'Practice, problem 5 (C on hints)' },
  { target: 'practice-none', label: 'Practice, problem 9 (C with AI off)' },
  { target: 'final', label: 'Final test' },
  { target: 'done', label: 'Thank-you screen' },
];

interface Props {
  group: Group;
  researcher: boolean;
  onResearcher: (open: boolean) => void;
  dispatch: Dispatch<Action>;
}

/**
 * Study-team controls, shown only with #team in the address. Runs started from here are
 * prototype runs and never land in the study data. "Study setup" goes back to the real flow.
 */
export function PrototypeBar({ group, researcher, onResearcher, dispatch }: Props) {
  const [pending, setPending] = useState<Group | null>(null);

  function restart(g: Group) {
    dispatch({ type: 'restart', group: g, now: Date.now() });
    setPending(null);
  }

  return (
    <div className="proto" role="region" aria-label="Prototype controls">
      <div className="proto-inner">
        <div className="proto-id">
          <span className="proto-tag">Prototype</span>
          <span className="proto-note">Study-team controls. Participants never see this bar.</span>
        </div>
        <div className="proto-controls">
          <div className="proto-field">
            <span id="group-label">Group</span>
            <div className="seg" role="group" aria-labelledby="group-label">
              {(['A', 'B', 'C'] as const).map((g) => (
                <button key={g} aria-pressed={g === group} title={GROUP_NAME[g]} onClick={() => g !== group && setPending(g)}>
                  {g}
                  <span className="seg-name"> · {GROUP_NAME[g]}</span>
                </button>
              ))}
            </div>
          </div>
          <label className="proto-field" htmlFor="jump">
            Jump to
            <select
              id="jump"
              value=""
              onChange={(e) => {
                const target = e.target.value as JumpTarget;
                if (target) dispatch({ type: 'jump', target, sessionId: `proto-${randomId().slice(0, 10)}`, now: Date.now() });
              }}
            >
              <option value="">Choose a screen</option>
              {JUMPS.map((j) => (
                <option key={j.target} value={j.target}>
                  {j.label}
                </option>
              ))}
            </select>
          </label>
          <button className="proto-btn" aria-pressed={researcher} onClick={() => onResearcher(!researcher)}>
            Researcher view
          </button>
          <button className="proto-btn" onClick={() => setPending(group)}>
            Restart
          </button>
          <button className="proto-btn" onClick={() => dispatch({ type: 'new_participant', now: Date.now() })}>
            Study setup
          </button>
        </div>
      </div>
      {pending && (
        <div className="proto-confirm" role="alert">
          <span>
            Restart as group {pending}, {GROUP_NAME[pending].toLowerCase()}? This clears the current run.
          </span>
          <button className="proto-btn" aria-pressed="true" onClick={() => restart(pending)}>
            Restart
          </button>
          <button className="proto-btn" onClick={() => setPending(null)}>
            Cancel
          </button>
        </div>
      )}
    </div>
  );
}
