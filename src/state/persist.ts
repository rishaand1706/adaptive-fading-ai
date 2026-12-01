import type { Group } from '../engine/bkt';
import type { Session } from './session';

// The session in progress lives in this browser, so a refresh resumes where the student
// was. Finished study sessions are kept in a second list on the same laptop until the
// researcher downloads them (observations.csv, results.csv, or a JSON backup that another
// laptop can import).

const SESSION_KEY = 'adaptive-fading.session.v2';
const STUDY_KEY = 'adaptive-fading.study-sessions.v2';
const RESEARCHER_KEY = 'adaptive-fading.researcher';

export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Session;
    return s.v === 2 ? s : null;
  } catch {
    return null;
  }
}

export function saveSession(s: Session): void {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(s));
  } catch {
    // Storage blocked or full: the session still works, it just won't survive a refresh.
  }
}

/** Finished study sessions on this laptop, one per learner ID. */
export function loadStudySessions(): Session[] {
  try {
    const raw = localStorage.getItem(STUDY_KEY);
    const list = raw ? (JSON.parse(raw) as Session[]) : [];
    return Array.isArray(list) ? list.filter((s) => s && s.v === 2) : [];
  } catch {
    return [];
  }
}

/** Saves the list. Returns false if the browser refused (storage blocked or full). */
export function saveStudySessions(list: Session[]): boolean {
  try {
    localStorage.setItem(STUDY_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

/** Adds or replaces sessions by learner ID; a newer copy of the same learner wins. */
export function mergeSessions(into: Session[], add: Session[]): Session[] {
  const byId = new Map(into.map((s) => [s.learnerId, s]));
  for (const s of add) {
    if (!s || s.v !== 2 || !s.learnerId) continue;
    const old = byId.get(s.learnerId);
    if (!old || s.startedAt >= old.startedAt) byId.set(s.learnerId, s);
  }
  return [...byId.values()];
}

export function loadResearcherOpen(): boolean {
  try {
    return localStorage.getItem(RESEARCHER_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveResearcherOpen(open: boolean): void {
  try {
    localStorage.setItem(RESEARCHER_KEY, open ? '1' : '0');
  } catch {
    // ignore
  }
}

export function randomGroup(): Group {
  return (['A', 'B', 'C'] as const)[Math.floor(Math.random() * 3)];
}

/** A plausible desk-card code, so reviewers can click straight through consent. */
export function exampleParticipantCode(): string {
  return `P-${String(Math.floor(Math.random() * 45) + 1).padStart(3, '0')}`;
}

export function randomId(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

// A salt shipped in front-end code is public, so anyone could still hash P-001..P-045
// and match the IDs. The real app must hash on the server with a secret salt; this
// only shows the shape of the record.
const STUDY_SALT = 'ds4101-adaptive-fading-2026';

/**
 * The participant code never leaves this function: only a salted SHA-256 prefix is
 * stored (Daksh slide 12, "hashed session IDs").
 */
export async function hashParticipantCode(code: string): Promise<string> {
  const text = `${STUDY_SALT}:${code.trim().toUpperCase()}`;
  if (globalThis.crypto?.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
  }
  // No Web Crypto (an insecure http origin): fall back to FNV-1a. Fine for a prototype only.
  let h = 0x811c9dc5;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0;
  return `fnv-${h.toString(16).padStart(8, '0')}`;
}
