// Replays exported study data through the app's real reducer and compares the app's own
// export with the files, cell by cell. It checks whether a data set is one this app could
// have produced: every rule column (help level, clean observation, BKT values, scores) is
// recomputed by the engine from the learner's raw actions, not copied.
//
//   npx vite-node scripts/replay.ts -- <folder with observations.csv and results.csv> [out folder]
//
// The raw actions are rebuilt from each row: answers right or wrong, help requests before
// or after the first try, and timestamps that give the recorded times. Participant data is
// read from the folder given, never from this repo.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { answerPercent } from '../src/content/bayes';
import { BANK, type Problem } from '../src/content/problems';
import { type Group, levelForMastery } from '../src/engine/bkt';
import {
  OBSERVATION_COLUMNS,
  observationRows,
  RESULT_COLUMNS,
  resultRow,
  toCsv,
} from '../src/export/csv';
import { type Action, newSession, reducer, type Session } from '../src/state/session';

type Row = Record<string, string>;

function parseCsv(text: string): Row[] {
  const lines = text.replace(/\r\n/g, '\n').split('\n').filter((l) => l.length > 0);
  const split = (line: string) => {
    const out: string[] = [];
    let cur = '';
    let q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (q) {
        if (ch === '"' && line[i + 1] === '"') (cur += '"'), i++;
        else if (ch === '"') q = false;
        else cur += ch;
      } else if (ch === '"') q = true;
      else if (ch === ',') out.push(cur), (cur = '');
      else cur += ch;
    }
    out.push(cur);
    return out;
  };
  const head = split(lines[0]);
  return lines.slice(1).map((l) => {
    const v = split(l);
    return Object.fromEntries(head.map((h, i) => [h, v[i] ?? '']));
  });
}

const ms = (seconds: string) => Math.round(Number(seconds) * 1000);
const right = (p: Problem) => answerPercent(p).toFixed(1);
const wrong = (p: Problem) => (answerPercent(p) > 50 ? '1' : '99');

/** One learner's session, rebuilt from their rows. `prior` overrides the app's starting mastery. */
function replay(obs: Row[], res: Row, prior: number | null): Session {
  let t = 1_767_225_600_000;
  let s: Session = newSession('A', t, true);
  const go = (a: Action) => (s = reducer(s, a));
  const phase = (name: string) => obs.filter((r) => r.phase === name);

  go({ type: 'setup', learnerId: res.learner_id, now: (t += 1_000) });
  go({ type: 'consent', now: (t += 1_000) });
  go({
    type: 'intake',
    intake: { major: res.major, year: res.year, cgpa: res.cgpa, aiHours: res.weekly_ai_use_hours },
    now: (t += 1_000),
  });

  const test = (name: 'baseline' | 'final') => {
    go({ type: 'start_phase', now: (t += 1_000) });
    phase(name).forEach((r, i) => {
      const p = BANK[name][i];
      t += ms(r.response_time_seconds);
      go({ type: 'test_answer', value: r.first_try_correct === 'True' ? right(p) : wrong(p), skipped: false, now: t });
    });
  };

  test('baseline');
  go({ type: 'assign', group: res.group as Group, now: (t += 1_000) });
  if (prior !== null) s = { ...s, pLearned: prior, fadeLevel: levelForMastery(prior) };
  go({ type: 'lesson_done', now: (t += 1_000) });
  go({ type: 'start_phase', now: (t += 1_000) });

  phase('practice').forEach((r, i) => {
    const p = BANK.practice[i];
    const t0 = t;
    const rt = ms(r.response_time_seconds);
    const total = ms(r.total_time_seconds);
    const attempts = Number(r.attempts);
    const solved = r.solved === 'True';
    const requests = Number(r.help_requests);
    let before = r.help_before_first_try === 'True' ? 1 : 0;
    // With one try and no time after it, every request has to come before the answer.
    if (attempts === 1 && total <= rt && before) before = requests;
    const after = requests - before;

    for (let k = 0; k < before; k++) {
      go({ type: 'ask', text: "I'm stuck", now: t0 + 1_000 + 2_000 * k });
      go({ type: 'tutor_reply', now: t0 + 2_000 + 2_000 * k });
    }
    go({ type: 'attempt', value: r.first_try_correct === 'True' ? right(p) : wrong(p), now: t0 + rt });

    // Later tries, then later requests, spread so the last one ends at the recorded total.
    const later = [...Array(attempts - 1).fill('attempt'), ...Array(after).fill('ask')] as ('attempt' | 'ask')[];
    let tries = 1;
    later.forEach((kind, j) => {
      const at = t0 + rt + Math.round(((total - rt) * (j + 1)) / later.length);
      if (kind === 'attempt') {
        tries++;
        go({ type: 'attempt', value: tries === attempts && solved ? right(p) : wrong(p), now: at });
      } else {
        go({ type: 'ask', text: 'Can you explain?', now: at - 1 });
        go({ type: 'tutor_reply', now: at });
      }
    });
    t = t0 + Math.max(rt, later.length ? total : rt);
    go({ type: 'next', now: t });
  });

  test('final');
  if (s.phase !== 'done') throw new Error(`${res.learner_id}: replay ended at ${s.phase}`);
  return s;
}

interface Diff {
  cells: number;
  byColumn: Map<string, number>;
  examples: string[];
}

function compare(want: Row[], got: Row[], columns: readonly string[], key: (r: Row) => string): Diff {
  const d: Diff = { cells: 0, byColumn: new Map(), examples: [] };
  want.forEach((w, i) => {
    const g = got[i];
    for (const c of columns) {
      if (w[c] === g?.[c]) continue;
      d.cells++;
      d.byColumn.set(c, (d.byColumn.get(c) ?? 0) + 1);
      if (d.examples.length < 6) d.examples.push(`${key(w)} ${c}: file ${w[c]} | app ${g?.[c]}`);
    }
  });
  return d;
}

function main() {
  const [dir, outDir] = process.argv.slice(2).filter((a) => a !== '--');
  if (!dir) throw new Error('usage: vite-node scripts/replay.ts -- <data folder> [out folder]');
  const obsText = readFileSync(join(dir, 'observations.csv'), 'utf8');
  const resText = readFileSync(join(dir, 'results.csv'), 'utf8');
  const obs = parseCsv(obsText);
  const res = parseCsv(resText);

  for (const mode of ['app', 'file-priors'] as const) {
    const sessions = res.map((r) => {
      const mine = obs.filter((o) => o.learner_id === r.learner_id);
      const firstPractice = mine.find((o) => o.phase === 'practice');
      const prior = mode === 'file-priors' ? Number(firstPractice?.p_learned_before) : null;
      return replay(mine, r, prior);
    });
    const gotObs = sessions.flatMap(observationRows);
    const gotRes = sessions.map(resultRow);
    const outObs = toCsv(OBSERVATION_COLUMNS, gotObs);
    const outRes = toCsv(RESULT_COLUMNS, gotRes);
    if (outDir) {
      mkdirSync(join(outDir, mode), { recursive: true });
      writeFileSync(join(outDir, mode, 'observations.csv'), outObs);
      writeFileSync(join(outDir, mode, 'results.csv'), outRes);
    }
    const dObs = compare(obs, gotObs as Row[], OBSERVATION_COLUMNS, (r) => `${r.learner_id} ${r.phase} ${r.problem_number}`);
    const dRes = compare(res, gotRes as Row[], RESULT_COLUMNS, (r) => r.learner_id);
    const cells = obs.length * OBSERVATION_COLUMNS.length;
    console.log(`\n== ${mode === 'app' ? 'App as built (starting mastery 0.2 for everyone)' : "Diagnostic: each learner's starting mastery taken from the file"}`);
    console.log(`observations.csv: ${obsText === outObs ? 'IDENTICAL' : `${dObs.cells} of ${cells} cells differ`}`);
    for (const [c, n] of dObs.byColumn) console.log(`  ${c}: ${n} rows`);
    dObs.examples.forEach((e) => console.log(`    e.g. ${e}`));
    console.log(`results.csv: ${resText === outRes ? 'IDENTICAL' : `${dRes.cells} of ${res.length * RESULT_COLUMNS.length} cells differ`}`);
    for (const [c, n] of dRes.byColumn) console.log(`  ${c}: ${n} rows`);
    dRes.examples.forEach((e) => console.log(`    e.g. ${e}`));
  }
}

main();
