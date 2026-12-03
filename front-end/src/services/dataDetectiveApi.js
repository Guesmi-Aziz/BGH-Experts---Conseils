/**
 * Single entry point used by hooks/components. Picks the mock or the real
 * backend adapter from environment configuration. In HTTP mode, errors are
 * propagated as-is: there is no silent fallback to mock data.
 */
import { USE_MOCK } from './config';
import { httpDataDetectiveApi } from './httpDataDetectiveApi';
import { mockDataDetectiveApi } from './mockDataDetectiveApi';

export const dataDetectiveApi = USE_MOCK ? mockDataDetectiveApi : httpDataDetectiveApi;
export const isMockApi = USE_MOCK;
export { ApiError } from './httpClient';
