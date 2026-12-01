// Researcher only, behind ADMIN_KEY.
//   GET    /api/admin           every finished session and every group assignment
//   DELETE /api/admin?id=p-031  removes that learner's assignment and session
import { deleteLearner, HttpError, listStudy, requireKey, respond } from '../server/study.js';
import { getStore } from '../server/store.js';

export default {
  fetch(request: Request) {
    return respond(async () => {
      requireKey(request);
      if (request.method === 'GET') return listStudy(getStore());
      if (request.method === 'DELETE') return deleteLearner(getStore(), new URL(request.url).searchParams.get('id'));
      throw new HttpError(405, 'use GET or DELETE');
    });
  },
};
