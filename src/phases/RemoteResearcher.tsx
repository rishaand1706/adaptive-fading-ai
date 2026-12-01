import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { BANK } from '../content/problems';
import { sortSessions, studyCsvs } from '../export/csv';
import { deleteLearnerRemote, fetchStudy, RemoteError, type StudyData } from '../remote';

const KEY = 'adaptive-fading.researcher-key';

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

const readKey = () => {
  try {
    return sessionStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
};

/**
 * The researcher's page in the hosted build (#researcher). Nothing loads without the
 * researcher key; the key stays in this tab only and is forgotten when the tab closes.
 */
export function RemoteResearcher() {
  const [key, setKey] = useState(readKey);
  const [typed, setTyped] = useState('');
  const [data, setData] = useState<StudyData | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<string | null>(null);

  async function load(k = key) {
    setBusy(true);
    setError('');
    try {
      setData(await fetchStudy(k));
      setKey(k);
      try {
        sessionStorage.setItem(KEY, k);
      } catch {
        // fine: the key just won't survive a refresh
      }
    } catch (e) {
      const err = e as RemoteError;
      setData(null);
      setError(err.status === 401 ? 'That key is not right.' : err.message);
      if (err.status === 401) signOut();
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (key) load(key);
  }, []);

  function signOut() {
    setKey('');
    setData(null);
    try {
      sessionStorage.removeItem(KEY);
    } catch {
      // ignore
    }
  }

  async function remove(id: string) {
    setConfirm(null);
    try {
      await deleteLearnerRemote(key, id);
      await load();
    } catch (e) {
      setError((e as RemoteError).message);
    }
  }

  if (!key || !data) {
    return (
      <form
        className="sheet narrow stack"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          if (typed.trim()) load(typed.trim());
        }}
      >
        <div className="stack-sm">
          <p className="eyebrow">Researcher</p>
          <h1>Study data</h1>
          <p className="lead">Enter the researcher key to see and download the results.</p>
        </div>
        <div className="field">
          <label htmlFor="researcher-key">Researcher key</label>
          <input
            id="researcher-key"
            className="input"
            type="password"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="current-password"
          />
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="row">
          <button className="btn" type="submit" disabled={busy || !typed.trim()}>
            {busy ? 'Checking…' : 'Open'}
          </button>
        </div>
      </form>
    );
  }

  return <Dashboard data={data} busy={busy} error={error} confirm={confirm} onConfirm={setConfirm} onRemove={remove} onRefresh={() => load()} onSignOut={signOut} />;
}

interface DashProps {
  data: StudyData;
  busy: boolean;
  error: string;
  confirm: string | null;
  onConfirm: (id: string | null) => void;
  onRemove: (id: string) => void;
  onRefresh: () => void;
  onSignOut: () => void;
}

function Dashboard({ data, busy, error, confirm, onConfirm, onRemove, onRefresh, onSignOut }: DashProps) {
  const finished = useMemo(() => sortSessions(data.sessions.map((x) => x.session)), [data]);
  const received = new Map(data.sessions.map((x) => [x.session.learnerId, x.receivedAt]));
  const done = new Set(finished.map((s) => s.learnerId));
  const inProgress = data.assignments.filter((a) => !done.has(a.learnerId)).sort((a, b) => a.at.localeCompare(b.at));
  const perGroup = (['A', 'B', 'C'] as const).map((g) => `${g} ${finished.filter((s) => s.group === g).length}`).join(' · ');

  function csvs() {
    const { observations, results } = studyCsvs(finished);
    download('observations.csv', observations, 'text/csv');
    download('results.csv', results, 'text/csv');
  }

  function backup() {
    const body = { app: 'adaptive-fading-ai', v: 2, exportedAt: new Date().toISOString(), ...data };
    download(`adaptive-fading-server-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(body, null, 2), 'application/json');
  }

  return (
    <div className="sheet stack">
      <div className="stack-sm">
        <p className="eyebrow">Researcher</p>
        <h1>Study data</h1>
        <p className="lead">
          {finished.length} finished ({perGroup}). {inProgress.length} started but not finished.
        </p>
      </div>
      <div className="row">
        <button className="btn small" onClick={csvs} disabled={finished.length === 0}>
          Download observations.csv and results.csv
        </button>
        <button className="btn quiet small" onClick={backup}>
          Download everything (.json)
        </button>
        <button className="btn quiet small" onClick={onRefresh} disabled={busy}>
          {busy ? 'Loading…' : 'Refresh'}
        </button>
        <button className="btn quiet small" onClick={onSignOut}>
          Sign out
        </button>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {finished.length > 0 && (
        <div className="table-wrap">
          <table className="rtable">
            <thead>
              <tr>
                <th>Study ID</th>
                <th>Group</th>
                <th className="num">Warm-up</th>
                <th className="num">Final</th>
                <th>Received</th>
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
                  <td>{new Date(received.get(s.learnerId) ?? s.startedAt).toLocaleString()}</td>
                  <td>
                    <DeleteButton id={s.learnerId!} confirm={confirm} onConfirm={onConfirm} onRemove={onRemove} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {inProgress.length > 0 && (
        <section className="stack-sm">
          <h2>Started, not finished</h2>
          <p className="help">These students finished the warm-up and got a group, but no final session has arrived yet.</p>
          <div className="table-wrap">
            <table className="rtable">
              <thead>
                <tr>
                  <th>Study ID</th>
                  <th>Group</th>
                  <th>Assigned</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {inProgress.map((a) => (
                  <tr key={a.learnerId}>
                    <td className="mono">{a.learnerId}</td>
                    <td>{a.group}</td>
                    <td>{new Date(a.at).toLocaleString()}</td>
                    <td>
                      <DeleteButton id={a.learnerId} confirm={confirm} onConfirm={onConfirm} onRemove={onRemove} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <hr className="divider" />
      <LinkMaker />
    </div>
  );
}

function DeleteButton({ id, confirm, onConfirm, onRemove }: { id: string; confirm: string | null; onConfirm: (id: string | null) => void; onRemove: (id: string) => void }) {
  return confirm === id ? (
    <span className="row">
      <button className="link-btn" onClick={() => onRemove(id)}>
        Delete for good
      </button>
      <button className="link-btn" onClick={() => onConfirm(null)}>
        Keep
      </button>
    </span>
  ) : (
    <button className="link-btn" onClick={() => onConfirm(id)}>
      Delete
    </button>
  );
}

/** Personal links to send to students, one per study ID. */
function LinkMaker() {
  const [prefix, setPrefix] = useState('p-');
  const [from, setFrom] = useState('31');
  const [to, setTo] = useState('45');
  const a = Number(from);
  const b = Number(to);
  const ok = Number.isInteger(a) && Number.isInteger(b) && a >= 0 && b >= a && b - a < 500;
  const links = ok
    ? Array.from({ length: b - a + 1 }, (_, i) => `${location.origin}/?id=${prefix}${String(a + i).padStart(3, '0')}`).join('\n')
    : '';

  return (
    <section className="stack-sm">
      <h2>Links for students</h2>
      <p className="help">
        Send each student their own link. Keep your list of which name got which ID somewhere private: the app never stores
        names.
      </p>
      <div className="row">
        <label className="help" htmlFor="lm-prefix">
          Prefix{' '}
          <input id="lm-prefix" className="input" value={prefix} onChange={(e) => setPrefix(e.target.value)} style={{ width: '5rem' }} />
        </label>
        <label className="help" htmlFor="lm-from">
          From{' '}
          <input id="lm-from" className="input" inputMode="numeric" value={from} onChange={(e) => setFrom(e.target.value)} style={{ width: '5rem' }} />
        </label>
        <label className="help" htmlFor="lm-to">
          To{' '}
          <input id="lm-to" className="input" inputMode="numeric" value={to} onChange={(e) => setTo(e.target.value)} style={{ width: '5rem' }} />
        </label>
      </div>
      {ok && <textarea className="json" readOnly value={links} aria-label="Student links" style={{ minHeight: '10rem' }} />}
    </section>
  );
}
