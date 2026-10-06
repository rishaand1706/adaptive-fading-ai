import { type Dispatch, type FormEvent, useState } from 'react';
import type { Action } from '../state/session';

const YEARS = ['1st year', '2nd year', '3rd year', '4th year', 'Postgraduate'];
const AI_USE = ['Never', '1–2 times a week', '3–5 times a week', 'Every day', 'Several times a day'];

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

function Choices({ name, options, value, onChange }: { name: string; options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="choices">
      {options.map((o) => (
        <label key={o} className="choice">
          <input type="radio" name={name} id={`${name}-${slug(o)}`} value={o} checked={value === o} onChange={() => onChange(o)} />
          <span>{o}</span>
        </label>
      ))}
    </div>
  );
}

/** Daksh slide 9: what we collect so the groups can be balanced and checked. */
export function Intake({ dispatch }: { dispatch: Dispatch<Action> }) {
  const [major, setMajor] = useState('');
  const [year, setYear] = useState('');
  const [cgpa, setCgpa] = useState('');
  const [skipCgpa, setSkipCgpa] = useState(false);
  const [aiUse, setAiUse] = useState('');
  const [error, setError] = useState('');

  function submit(e: FormEvent) {
    e.preventDefault();
    const g = Number(cgpa);
    if (!major.trim() || !year || !aiUse) return setError('Please answer every question.');
    if (!skipCgpa && (cgpa.trim() === '' || Number.isNaN(g) || g < 0 || g > 10)) {
      return setError('Enter a CGPA between 0 and 10, or tick "Prefer not to say".');
    }
    dispatch({ type: 'intake', intake: { major: major.trim(), year, cgpa: skipCgpa ? '' : cgpa.trim(), aiUse }, now: Date.now() });
  }

  return (
    <form className="sheet narrow stack" onSubmit={submit} noValidate>
      <div className="stack-sm">
        <p className="eyebrow">Background questions</p>
        <h1>About you</h1>
        <p className="lead">Four quick questions. We use them to make sure the groups in the study are alike.</p>
      </div>

      <div className="field">
        <label htmlFor="major">What's your major?</label>
        <input id="major" className="input" value={major} onChange={(e) => setMajor(e.target.value)} placeholder="e.g. Computer Science and AI" />
      </div>

      <fieldset className="field">
        <legend>Year of study</legend>
        <Choices name="year" options={YEARS} value={year} onChange={setYear} />
      </fieldset>

      <div className="field">
        <label htmlFor="cgpa">CGPA, out of 10</label>
        <input
          id="cgpa"
          className="input"
          inputMode="decimal"
          value={cgpa}
          onChange={(e) => setCgpa(e.target.value)}
          disabled={skipCgpa}
          placeholder="e.g. 8.2"
          style={{ maxWidth: '9rem' }}
        />
        <label className="check" htmlFor="cgpa-skip">
          <input id="cgpa-skip" type="checkbox" checked={skipCgpa} onChange={(e) => setSkipCgpa(e.target.checked)} />
          <span>Prefer not to say</span>
        </label>
      </div>

      <fieldset className="field">
        <legend>How often do you use AI tools like ChatGPT for studying?</legend>
        <Choices name="ai-use" options={AI_USE} value={aiUse} onChange={setAiUse} />
      </fieldset>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <div className="row">
        <button className="btn" type="submit">
          Continue
        </button>
      </div>
    </form>
  );
}
