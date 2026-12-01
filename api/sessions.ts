// POST /api/sessions: a finished session from a participant's browser. Write-only: nothing
// here returns stored data.
import { HttpError, respond, saveSession } from '../server/study.js';
import { getStore } from '../server/store.js';

export default {
  fetch(request: Request) {
    return respond(async () => {
      if (request.method !== 'POST') throw new HttpError(405, 'use POST');
      return saveSession(getStore(), await request.text());
    });
  },
};
