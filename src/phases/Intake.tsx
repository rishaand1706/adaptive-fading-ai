import { type Dispatch, type FormEvent, useState } from 'react';
import type { Action } from '../state/session';

// Programme codes as they appear in the data. "Other" lets the student type their own.
const MAJORS = ['CSAI', 'DSEB', 'RAS', 'BSE'];
const OTHER = 'Other';
const YEARS = [
  { value: '1', label: '1st year' },
  { value: '2', label: '2nd year' },
  { value: '3', label: '3rd year' },
  { value: '4', label: '4th year' },
];

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

function Choices({
  name,
  options,
  value,
  onChange,
}: {
  name: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="choices">
      {options.map((o) => (
        <label key={o.value} className="choice">
          <input
            type="radio"
            name={name}
            id={`${name}-${slug(o.value)}`}
            value={o.value}
            checked={value === o.value}
            onChange={() => onChange(o.value)}
          />
          <span>{o.label}</span>
        </label>
      ))}
    </div>
  );
}

/** Daksh slide 9: what we collect so the groups can be balanced and checked. */
export function Intake({ dispatch }: { dispatch: Dispatch<Action> }) {
  const [major, setMajor] = useState('');
  const [otherMajor, setOtherMajor] = useState('');
  const [year, setYear] = useState('');
  const [cgpa, setCgpa] = useState('');
  const [skipCgpa, setSkipCgpa] = useState(false);
  const [aiHours, setAiHours] = useState('');
  const [error, setError] = useState('');

  function submit(e: FormEvent) {
    e.preventDefault();
    const programme = major === OTHER ? otherMajor.trim() : major;
    const g = Number(cgpa);
    const h = Number(aiHours);
    if (!programme || !year || aiHours.trim() === '') return setError('Please answer every question.');
    if (!skipCgpa && (cgpa.trim() === '' || Number.isNaN(g) || g < 0 || g > 10)) {
      return setError('Enter a CGPA between 0 and 10, or tick "Prefer not to say".');
    }
    if (Number.isNaN(h) || h < 0 || h > 100) return setError('Enter your weekly AI use in hours, between 0 and 100.');
    dispatch({
      type: 'intake',
      intake: { major: programme, year, cgpa: skipCgpa ? '' : cgpa.trim(), aiHours: aiHours.trim() },
      now: Date.now(),
    });
  }

  return (
    <form className="sheet narrow stack" onSubmit={submit} noValidate>
      <div className="stack-sm">
        <p className="eyebrow">Background questions</p>
        <h1>About you</h1>
        <p className="lead">Four quick questions. We use them to make sure the groups in the study are alike.</p>
      </div>

      <fieldset className="field">
        <legend>Your programme</legend>
        <Choices
          name="major"
          options={[...MAJORS, OTHER].map((m) => ({ value: m, label: m }))}
          value={major}
          onChange={setMajor}
        />
        {major === OTHER && (
          <>
            <label htmlFor="major-other" className="sr-only">
              Your programme
            </label>
            <input
              id="major-other"
              className="input"
              value={otherMajor}
              onChange={(e) => setOtherMajor(e.target.value)}
              placeholder="Type your programme"
              style={{ maxWidth: '18rem' }}
            />
          </>
        )}
      </fieldset>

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

      <div className="field">
        <label htmlFor="ai-hours">About how many hours a week do you use AI tools like ChatGPT for studying?</label>
        <input
          id="ai-hours"
          className="input"
          inputMode="decimal"
          value={aiHours}
          onChange={(e) => setAiHours(e.target.value)}
          placeholder="e.g. 3"
          style={{ maxWidth: '9rem' }}
        />
        <span className="help">Hours per week. Decimals are fine.</span>
      </div>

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
