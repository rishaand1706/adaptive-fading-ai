// The study server's rules, kept free of HTTP so they can be tested directly.
//
// - Group assignment happens after the warm-up, by minimisation (Pocock and Simon):
//   each new learner goes to the group that keeps A, B and C most alike on group size,
//   warm-up score band, year and programme. Ties are broken at random.
// - One finished session per study ID. Re-sending the same session is fine (network
//   retries); a second, different run for the same ID is refused.
// - Reading or deleting data needs the researcher key (ADMIN_KEY), compared in
//   constant time.

import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import type { Group } from '../src/engine/bkt';
import type { Assignment } from '../src/remote';
import type { Session } from '../src/state/session';
import type { Store } from './store.js';

export const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/;
const GROUPS: readonly Group[] = ['A', 'B', 'C'];
const MAX_BODY = 600_000;

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const assignPath = (id: string) => `assign/${id}.json`;
const sessionPath = (id: string) => `sessions/${id}.json`;

export const scoreBand = (score: number) => (score <= 2 ? '0-2' : score <= 4 ? '3-4' : '5-7');

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const shortText = (x: unknown, max = 60) => typeof x === 'string' && x.length <= max;

function learnerId(x: unknown): string {
  if (typeof x !== 'string' || !ID_PATTERN.test(x)) throw new HttpError(400, 'invalid study ID');
  return x;
}

/** The group that leaves the groups most balanced if this learner joins it. */
export function minimise(existing: Assignment[], f: Assignment['factors'], pick = randomInt): Group {
  const matchers: ((a: Assignment) => boolean)[] = [
    () => true,
    (a) => a.factors.band === f.band,
    (a) => a.factors.year === f.year,
    (a) => a.factors.major === f.major,
  ];
  const imbalance = (g: Group) =>
    matchers.reduce((total, match) => {
      const counts = GROUPS.map((k) => existing.filter((a) => a.group === k && match(a)).length + (k === g ? 1 : 0));
      return total + Math.max(...counts) - Math.min(...counts);
    }, 0);
  const scores = GROUPS.map(imbalance);
  const best = Math.min(...scores);
  const tied = GROUPS.filter((_, i) => scores[i] === best);
  return tied[pick(tied.length)];
}

async function readAll<T>(store: Store, prefix: string): Promise<T[]> {
  const files = await store.list(prefix);
  const items = await Promise.all(files.map((f) => store.read(f.pathname)));
  return items.filter((x): x is T => x !== null);
}

export async function assign(store: Store, body: unknown): Promise<{ group: Group }> {
  if (!isObj(body)) throw new HttpError(400, 'expected JSON');
  const id = learnerId(body.learnerId);
  const score = body.baselineScore;
  if (typeof score !== 'number' || !Number.isInteger(score) || score < 0 || score > 7) {
    throw new HttpError(400, 'invalid warm-up score');
  }
  if (!shortText(body.year, 10) || !shortText(body.major)) throw new HttpError(400, 'invalid background answers');
  if (await store.read(sessionPath(id))) throw new HttpError(409, 'This study ID has already completed the study.');

  const existing = (await store.read(assignPath(id))) as Assignment | null;
  if (existing) return { group: existing.group };

  const factors = { band: scoreBand(score), year: body.year as string, major: body.major as string };
  const all = await readAll<Assignment>(store, 'assign/');
  const a: Assignment = { learnerId: id, group: minimise(all, factors), at: new Date().toISOString(), factors };
  await store.write(assignPath(id), a);
  return { group: a.group };
}

/** Shape checks on a finished session sent by a browser. */
export function checkSession(x: unknown): Session {
  const bad = (why: string): never => {
    throw new HttpError(400, `invalid session: ${why}`);
  };
  if (!isObj(x)) bad('not an object');
  const s = x as Record<string, unknown>;
  if (s.v !== 2 || s.prototype !== false || s.assigned !== true || s.phase !== 'done') bad('not a finished study session');
  const id = learnerId(s.learnerId);
  if (s.sessionId !== `session_${id}`) bad('session id');
  if (!GROUPS.includes(s.group as Group)) bad('group');
  if (typeof s.startedAt !== 'number') bad('start time');
  const intake = s.intake;
  if (!isObj(intake) || !['major', 'year', 'cgpa', 'aiHours'].every((k) => shortText(intake[k]))) bad('background answers');

  const tests = (key: 'baseline' | 'final', prefix: string, n: number) => {
    const list = s[key];
    if (!Array.isArray(list) || list.length !== n) bad(`${key} length`);
    (list as unknown[]).forEach((a, i) => {
      if (!isObj(a) || a.problemId !== `${prefix}${i + 1}` || typeof a.correct !== 'boolean' || typeof a.ms !== 'number') {
        bad(`${key} ${i + 1}`);
      }
    });
  };
  tests('baseline', 'b', 7);
  tests('final', 'f', 10);

  const practice = s.practice;
  if (!Array.isArray(practice) || practice.length !== 12) bad('practice length');
  (practice as unknown[]).forEach((r, i) => {
    const ok =
      isObj(r) &&
      r.problemId === `p${i + 1}` &&
      ['solution', 'worked', 'hint', 'none'].includes(r.help as string) &&
      [1, 2, 3].includes(r.attempts as number) &&
      [0, 1, 2].includes(r.helpRequests as number) &&
      ['solved', 'firstTryCorrect', 'helpBeforeFirstTry', 'clean'].every((k) => typeof r[k] === 'boolean') &&
      ['firstTryMs', 'totalMs', 'pBefore', 'pAfter'].every((k) => typeof r[k] === 'number');
    if (!ok) bad(`practice ${i + 1}`);
  });
  return x as unknown as Session;
}

export async function saveSession(store: Store, text: string): Promise<{ ok: true }> {
  if (text.length > MAX_BODY) throw new HttpError(413, 'session too large');
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new HttpError(400, 'expected JSON');
  }
  const s = checkSession(parsed);
  const id = s.learnerId!;
  const a = (await store.read(assignPath(id))) as Assignment | null;
  // 422, not 409: 409 means "already completed" to the browser.
  if (!a) throw new HttpError(422, 'The server has no group for this study ID. Please contact the research team.');
  if (a.group !== s.group) throw new HttpError(422, 'This session does not match its group. Please contact the research team.');
  const existing = (await store.read(sessionPath(id))) as { session: Session } | null;
  if (existing && existing.session.startedAt !== s.startedAt) {
    throw new HttpError(409, 'This study ID has already completed the study.');
  }
  await store.write(sessionPath(id), { receivedAt: new Date().toISOString(), session: s });
  return { ok: true };
}

export async function listStudy(store: Store) {
  const [sessions, assignments] = await Promise.all([
    readAll<{ receivedAt: string; session: Session }>(store, 'sessions/'),
    readAll<Assignment>(store, 'assign/'),
  ]);
  return { sessions, assignments };
}

export async function deleteLearner(store: Store, raw: string | null): Promise<{ ok: true }> {
  const id = learnerId(raw);
  const files = [...(await store.list(assignPath(id))), ...(await store.list(sessionPath(id)))].filter(
    (f) => f.pathname === assignPath(id) || f.pathname === sessionPath(id),
  );
  await store.remove(files);
  return { ok: true };
}

/** Throws unless the request carries the researcher key. */
export function requireKey(request: Request, key = process.env.ADMIN_KEY): void {
  if (!key) throw new HttpError(500, 'ADMIN_KEY is not set on the server');
  const given = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  const digest = (v: string) => createHash('sha256').update(v).digest();
  if (!given || !timingSafeEqual(digest(given), digest(key))) throw new HttpError(401, 'wrong researcher key');
}

/** Runs a handler and turns the result or HttpError into a JSON response. */
export async function respond(run: () => Promise<unknown>): Promise<Response> {
  const headers = { 'cache-control': 'no-store' };
  try {
    return Response.json(await run(), { headers });
  } catch (e) {
    if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status, headers });
    console.error(e);
    return Response.json({ error: 'server error' }, { status: 500, headers });
  }
}
