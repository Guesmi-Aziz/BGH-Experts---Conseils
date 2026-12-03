/** Surf app (national subject) — session logging. Same mock/HTTP switch as Data Detective. */
import { USE_MOCK } from './config';
import { request } from './httpClient';
import { mockSessionsApi } from './mockDataDetectiveApi';

const httpSessionsApi = {
  getSpots: (opts) => request('/spots', opts),
  getSessions: (opts) => request('/sessions', opts),
  addSession: (session) => request('/sessions', { method: 'POST', body: session }),
};

export const sessionsApi = USE_MOCK ? mockSessionsApi : httpSessionsApi;
