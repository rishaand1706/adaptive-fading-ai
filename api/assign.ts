// POST /api/assign: after the warm-up, returns the learner's group (same group on repeat calls).
import { assign, HttpError, respond } from '../server/study.js';
import { getStore } from '../server/store.js';

export default {
  fetch(request: Request) {
    return respond(async () => {
      if (request.method !== 'POST') throw new HttpError(405, 'use POST');
      return assign(getStore(), await request.json().catch(() => null));
    });
  },
};
