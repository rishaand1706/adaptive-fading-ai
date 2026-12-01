// Remote mode: the hosted build (VITE_REMOTE=1) for students taking the study on their own
// computers. Students open a personal link (?id=p-031); the server assigns the group after
// the warm-up and stores the finished session privately. Only the researcher key reads it.

import type { Group } from './engine/bkt';
import type { Session } from './state/session';

export const REMOTE = import.meta.env.VITE_REMOTE === '1';

export interface Assignment {
  learnerId: string;
  group: Group;
  at: string;
  factors: { band: string; year: string; major: string };
}

export interface StudyData {
  sessions: { receivedAt: string; session: Session }[];
  assignments: Assignment[];
}

export class RemoteError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let r: Response;
  try {
    r = await fetch(path, init);
  } catch {
    throw new RemoteError(0, "Couldn't reach the study server. Check your internet connection.");
  }
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new RemoteError(r.status, (body as { error?: string }).error ?? `Server error ${r.status}`);
  return body as T;
}

const json = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

export async function requestGroup(s: Session): Promise<Group> {
  const { group } = await call<{ group: Group }>(
    '/api/assign',
    json({
      learnerId: s.learnerId,
      baselineScore: s.baseline.filter((a) => a.correct).length,
      year: s.intake?.year ?? '',
      major: s.intake?.major ?? '',
    }),
  );
  return group;
}

export function submitSession(s: Session): Promise<{ ok: true }> {
  return call('/api/sessions', json(s));
}

const auth = (key: string) => ({ authorization: `Bearer ${key}` });

export function fetchStudy(key: string): Promise<StudyData> {
  return call('/api/admin', { headers: auth(key) });
}

export function deleteLearnerRemote(key: string, id: string): Promise<{ ok: true }> {
  return call(`/api/admin?id=${encodeURIComponent(id)}`, { method: 'DELETE', headers: auth(key) });
}

/** The study ID in a personal link, if any. */
export function linkId(): string | null {
  if (typeof location === 'undefined') return null;
  const id = new URLSearchParams(location.search).get('id')?.trim();
  return id ? id : null;
}

// Finished sessions wait in this browser until the server confirms it has them, so a
// dropped connection never loses a participant's work.
const SENT_KEY = 'adaptive-fading.sent.v2';
const sentKey = (s: Session) => `${s.learnerId}@${s.startedAt}`;

export function wasSent(s: Session): boolean {
  try {
    return (JSON.parse(localStorage.getItem(SENT_KEY) ?? '[]') as string[]).includes(sentKey(s));
  } catch {
    return false;
  }
}

export function markSent(s: Session): void {
  try {
    const list = JSON.parse(localStorage.getItem(SENT_KEY) ?? '[]') as string[];
    localStorage.setItem(SENT_KEY, JSON.stringify([...new Set([...list, sentKey(s)])]));
  } catch {
    // storage blocked: the server copy is what matters
  }
}
