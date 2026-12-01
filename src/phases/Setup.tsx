import { type ChangeEvent, type Dispatch, type FormEvent, useRef, useState } from 'react';
import { BANK } from '../content/problems';
import { isExportable, sortSessions, studyCsvs } from '../export/csv';
import { mergeSessions } from '../state/persist';
import type { Action, Session } from '../state/session';

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const stamp = () => new Date().toISOString().slice(0, 10);

interface Props {
  dispatch: Dispatch<Action>;
  sessions: Session[];
  onSessions: (list: Session[]) => void;
}

/** Researcher screen before each participant: the study ID, then the data kept on this laptop. */
export function Setup({ dispatch, sessions, onSessions }: Props) {
  const [id, setId] = useState('');
  const [note, setNote] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const finished = sortSessions(sessions.filter(isExportable));
  const taken = finished.some((s) => s.learnerId === id.trim());

  function start(e: FormEvent) {
    e.preventDefault();
    if (id.trim()) dispatch({ type: 'setup', learnerId: id.trim(), now: Date.now() });
  }

  function csvs() {
    const { observations, results } = studyCsvs(finished);
    download('observations.csv', observations, 'text/csv');
    download('results.csv', results, 'text/csv');
  }

  function backup() {
    const body = { app: 'adaptive-fading-ai', v: 2, exportedAt: new Date().toISOString(), sessions: finished };
    download(`adaptive-fading-sessions-${stamp()}.json`, JSON.stringify(body, null, 2), 'application/json');
  }

  async function restore(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    let added: Session[] = [];
    try {
      for (const f of files) {
        const parsed = JSON.parse(await f.text());
        added = added.concat(Array.isArray(parsed) ? parsed : (parsed.sessions ?? []));
      }
    } catch {
      return setNote('That file is not a session backup from this app.');
    }
    const merged = mergeSessions(sessions, added.filter((s) => s && s.v === 2 && s.phase === 'done'));
    onSessions(merged);
    setNote(`Imported. ${merged.filter(isExportable).length} finished sessions on this laptop now.`);
  }

  function remove(learnerId: string) {
    onSessions(sessions.filter((s) => s.learnerId !== learnerId));
    setConfirmDelete(null);
  }

  return (
    <div className="sheet narrow stack">
      <form className="stack" onSubmit={start}>
        <div className="stack-sm">
          <p className="eyebrow">Researcher</p>
          <h1>New session</h1>
          <p className="lead">Type the participant's study ID, then hand the laptop over. Their group is set after the warm-up.</p>
        </div>
        <div className="field">
          <label htmlFor="learner-id">Study ID</label>
          <input
            id="learner-id"
            className="input"
            value={id}
            onChange={(e) => setId(e.target.value)}
            placeholder="p-001"
            autoComplete="off"
            spellCheck={false}
            style={{ maxWidth: '12rem' }}
          />
          {taken && (
            <span className="help">
              {id.trim()} already has a finished session on this laptop. Finishing this one replaces it.
            </span>
          )}
        </div>
        <div className="row">
          <button className="btn" type="submit" disabled={!id.trim()}>
            Start and hand over
          </button>
        </div>
      </form>

      <hr className="divider" />

      <section className="stack-sm">
        <h2>Data on this laptop</h2>
        <p className="help">
          {finished.length} finished {finished.length === 1 ? 'session' : 'sessions'}. Each laptop keeps its own. To get one
          file for the whole study, import the other laptops' backups here, then download the CSVs.
        </p>
        <div className="row">
          <button className="btn small" onClick={csvs} disabled={finished.length === 0}>
            Download observations.csv and results.csv
          </button>
          <button className="btn quiet small" onClick={backup} disabled={finished.length === 0}>
            Download backup (.json)
          </button>
          <button className="btn quiet small" onClick={() => file.current?.click()}>
            Import backup
          </button>
          <input ref={file} type="file" accept=".json,application/json" multiple hidden onChange={restore} />
        </div>
        {note && <p className="help">{note}</p>}
        {finished.length > 0 && (
          <div className="table-wrap">
            <table className="rtable">
              <thead>
                <tr>
                  <th>Study ID</th>
                  <th>Group</th>
                  <th className="num">Warm-up</th>
                  <th className="num">Final</th>
                  <th>Started</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {finished.map((s) => (
                  <tr key={s.learnerId}>
                    <td className="mono">{s.learnerId}</td>
                    <td>{s.group}</td>
                    <td className="num">
                      {s.baseline.filter((a) => a.correct).length}/{BANK.baseline.length}
                    </td>
                    <td className="num">
                      {s.final.filter((a) => a.correct).length}/{BANK.final.length}
                    </td>
                    <td>{new Date(s.startedAt).toLocaleString()}</td>
                    <td>
                      {confirmDelete === s.learnerId ? (
                        <span className="row">
                          <button className="link-btn" onClick={() => remove(s.learnerId!)}>
                            Delete for good
                          </button>
                          <button className="link-btn" onClick={() => setConfirmDelete(null)}>
                            Keep
                          </button>
                        </span>
                      ) : (
                        <button className="link-btn" onClick={() => setConfirmDelete(s.learnerId)}>
                          Delete
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
