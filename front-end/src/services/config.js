const env = import.meta.env;

export const API_URL = (env.VITE_API_URL || '').replace(/\/+$/, '');

/** Mock mode when explicitly requested, or by default when no API URL is configured. */
export const USE_MOCK =
  env.VITE_USE_MOCK === 'true' || (env.VITE_USE_MOCK !== 'false' && !API_URL);

export const MOCK_LATENCY_MS = Number(env.VITE_MOCK_LATENCY_MS ?? 450);
export const MOCK_FAIL_DECISIONS = env.VITE_MOCK_FAIL_DECISIONS === 'true';

/** Result shown on the host dashboard (the one users can verify). */
export const DEFAULT_RESULT_ID = env.VITE_RESULT_ID || 'EXPO-CDB-2026-11';
