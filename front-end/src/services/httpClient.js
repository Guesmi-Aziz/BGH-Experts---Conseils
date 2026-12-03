import { API_URL } from './config';

export class ApiError extends Error {
  constructor(message, { status, details } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

/**
 * Minimal fetch wrapper. Any non-2xx response or network failure is thrown as
 * an ApiError — callers must never treat a failed request as a success.
 */
export async function request(path, { method = 'GET', body, signal } = {}) {
  if (!API_URL) {
    throw new ApiError('VITE_API_URL n’est pas configurée.');
  }

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      signal,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError('Impossible de joindre le serveur. Vérifiez votre connexion ou que le backend est démarré.');
  }

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const message = data?.message || data?.error || `Erreur serveur (${response.status}).`;
    throw new ApiError(message, { status: response.status, details: data });
  }
  return data;
}
