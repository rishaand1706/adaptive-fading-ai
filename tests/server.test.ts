import { beforeEach, describe, expect, it } from 'vitest';
import admin from '../api/admin';
import assignApi from '../api/assign';
import sessionsApi from '../api/sessions';
import { answerPercent } from '../src/content/bayes';
import type { Group } from '../src/engine/bkt';
import type { Assignment } from '../src/remote';
import { currentProblem, newSession, reducer, type Session } from '../src/state/session';
import { clearMemoryStore } from '../server/store';
import { minimise } from '../server/study';

process.env.STUDY_STORE = 'memory';
const KEY = 'test-key-0123456789';

const post = (path: string, body: unknown) =>
  new Request(`https://study.test${path}`, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) });
const asResearcher = (method = 'GET', query = '', key = KEY) =>
  new Request(`https://study.test/api/admin${query}`, { method, headers: { authorization: `Bearer ${key}` } });

async function call(handler: { fetch: (r: Request) => Promise<Response> }, req: Request) {
  const res = await handler.fetch(req);
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
}

/** A student's run through the real reducer; the group comes from the server, as in the app. */
async function run(id: string, opts: { warmupRight?: number; year?: string; major?: string } = {}): Promise<Session> {
  let t = 1_000;
  let s: Session = newSession('A', t, true);
  const d = (a: object, dt = 1_000) => (s = reducer(s, { ...a, now: (t += dt) } as never));
  d({ type: 'setup', learnerId: id });
  d({ type: 'consent' });
  d({ type: 'intake', intake: { major: opts.major ?? 'CSAI', year: opts.year ?? '2', cgpa: '8', aiHours: '3' } });
  d({ type: 'start_phase' });
  for (let i = 0; i < 7; i++) {
    const right = i < (opts.warmupRight ?? 3) ? answerPercent(currentProblem(s)!).toFixed(1) : '99';
    d({ type: 'test_answer', value: right, skipped: false }, 30_000);
  }
  const r = await call(
    assignApi,
    post('/api/assign', { learnerId: id, baselineScore: s.baseline.filter((a) => a.correct).length, year: s.intake!.year, major: s.intake!.major }),
  );
  expect(r.status).toBe(200);
  d({ type: 'assign', group: r.body.group as Group });
  d({ type: 'lesson_done' });
  d({ type: 'start_phase' });
  for (let i = 0; i < 12; i++) {
    d({ type: 'attempt', value: answerPercent(currentProblem(s)!).toFixed(1) }, 50_000);
    d({ type: 'next' });
  }
  d({ type: 'start_phase' });
  for (let i = 0; i < 10; i++) d({ type: 'test_answer', value: answerPercent(currentProblem(s)!).toFixed(1), skipped: false }, 30_000);
  expect(s.phase).toBe('done');
  return s;
}

beforeEach(() => {
  clearMemoryStore();
  process.env.ADMIN_KEY = KEY;
});

describe('group assignment', () => {
  it('keeps the groups equal in size for similar students', async () => {
    const groups: string[] = [];
    for (let i = 1; i <= 9; i++) {
      const r = await call(assignApi, post('/api/assign', { learnerId: `t-${i}`, baselineScore: 3, year: '2', major: 'CSAI' }));
      groups.push(r.body.group as string);
    }
    expect(['A', 'B', 'C'].map((g) => groups.filter((x) => x === g).length)).toEqual([3, 3, 3]);
  });

  it('gives the same group if asked again (page refresh)', async () => {
    const a = await call(assignApi, post('/api/assign', { learnerId: 't-1', baselineScore: 5, year: '3', major: 'DSEB' }));
    const b = await call(assignApi, post('/api/assign', { learnerId: 't-1', baselineScore: 5, year: '3', major: 'DSEB' }));
    expect(b.body.group).toBe(a.body.group);
  });

  it('balances warm-up score bands, not just totals', () => {
    const f = (band: string): Assignment['factors'] => ({ band, year: '2', major: 'CSAI' });
    const existing: Assignment[] = [
      { learnerId: 'x1', group: 'A', at: '', factors: f('5-7') },
      { learnerId: 'x2', group: 'B', at: '', factors: f('0-2') },
      { learnerId: 'x3', group: 'C', at: '', factors: f('0-2') },
    ];
    // A has no low scorer yet, so the next low scorer goes to A.
    expect(minimise(existing, f('0-2'), () => 0)).toBe('A');
  });

  it('rejects bad input', async () => {
    expect((await call(assignApi, post('/api/assign', { learnerId: '../etc', baselineScore: 3, year: '2', major: 'X' }))).status).toBe(400);
    expect((await call(assignApi, post('/api/assign', { learnerId: 't-1', baselineScore: 9, year: '2', major: 'X' }))).status).toBe(400);
    expect((await call(assignApi, post('/api/assign', 'not json'))).status).toBe(400);
  });
});

describe('finished sessions', () => {
  it('stores a finished run and lets a retry of the same run through', async () => {
    const s = await run('t-1');
    expect((await call(sessionsApi, post('/api/sessions', s))).status).toBe(200);
    expect((await call(sessionsApi, post('/api/sessions', s))).status).toBe(200);
    const data = await call(admin, asResearcher());
    expect((data.body.sessions as unknown[]).length).toBe(1);
  });

  it('refuses a second, different run for the same ID, and a new group after finishing', async () => {
    const s = await run('t-1');
    await call(sessionsApi, post('/api/sessions', s));
    const again = { ...s, startedAt: s.startedAt + 1 };
    expect((await call(sessionsApi, post('/api/sessions', again))).status).toBe(409);
    expect((await call(assignApi, post('/api/assign', { learnerId: 't-1', baselineScore: 3, year: '2', major: 'CSAI' }))).status).toBe(409);
  });

  it('refuses a run whose group was changed in the browser', async () => {
    const s = await run('t-1');
    const other = (['A', 'B', 'C'] as const).find((g) => g !== s.group)!;
    expect((await call(sessionsApi, post('/api/sessions', { ...s, group: other }))).status).toBe(422);
  });

  it('refuses unfinished, prototype or malformed runs', async () => {
    const s = await run('t-1');
    for (const bad of [{ ...s, phase: 'final' }, { ...s, prototype: true }, { ...s, final: s.final.slice(1) }, { ...s, learnerId: 'zz' }]) {
      expect((await call(sessionsApi, post('/api/sessions', bad))).status).toBeGreaterThanOrEqual(400);
    }
    expect((await call(sessionsApi, post('/api/sessions', 'x'.repeat(700_000)))).status).toBe(413);
  });
});

describe('researcher access', () => {
  it('needs the right key to read or delete', async () => {
    const s = await run('t-1');
    await call(sessionsApi, post('/api/sessions', s));
    expect((await call(admin, asResearcher('GET', '', 'wrong'))).status).toBe(401);
    expect((await call(admin, new Request('https://study.test/api/admin'))).status).toBe(401);
    expect((await call(admin, asResearcher('DELETE', '?id=t-1', 'wrong'))).status).toBe(401);
    const ok = await call(admin, asResearcher());
    expect(ok.status).toBe(200);
    expect((ok.body.sessions as { session: Session }[])[0].session.learnerId).toBe('t-1');
  });

  it('fails closed when no key is configured', async () => {
    delete process.env.ADMIN_KEY;
    expect((await call(admin, asResearcher())).status).toBe(500);
  });

  it('deletes one learner completely', async () => {
    for (const id of ['t-1', 't-2']) await call(sessionsApi, post('/api/sessions', await run(id)));
    expect((await call(admin, asResearcher('DELETE', '?id=t-1'))).status).toBe(200);
    const data = (await call(admin, asResearcher())).body as { sessions: { session: Session }[]; assignments: Assignment[] };
    expect(data.sessions.map((x) => x.session.learnerId)).toEqual(['t-2']);
    expect(data.assignments.map((a) => a.learnerId)).toEqual(['t-2']);
  });

  it('student endpoints never return stored data', async () => {
    await call(sessionsApi, post('/api/sessions', await run('t-1')));
    const r = await call(sessionsApi, post('/api/sessions', await run('t-2')));
    expect(Object.keys(r.body)).toEqual(['ok']);
    expect((await call(sessionsApi, new Request('https://study.test/api/sessions'))).status).toBe(405);
  });
});
