import type { CertificateRecord, CertificateSummary, PublicKeyInfo, ScoreResponse } from './types';

export class ApiError extends Error {
  status: number;
  code: string;
  retryAfter?: number;
  field?: string;

  constructor(status: number, code: string, message: string, extra?: { retry_after?: number; field?: string }) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.retryAfter = extra?.retry_after;
    this.field = extra?.field;
  }
}

export function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  return new ApiError(0, 'unknown', 'Something unexpected went wrong. Try again.');
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch {
    throw new ApiError(0, 'network', 'Couldn\u2019t reach the Mergemark server. Check your connection and try again.');
  }
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    const body = (data ?? {}) as { error?: string; message?: string; retry_after?: number; field?: string };
    throw new ApiError(
      res.status,
      body.error ?? 'server_error',
      body.message ?? 'Something went wrong on our side. Try again.',
      body,
    );
  }
  if (data === null || typeof data !== 'object') {
    throw new ApiError(res.status, 'bad_response', 'The server sent a response we couldn\u2019t read. Try again.');
  }
  return data as T;
}

export const api = {
  score: (login: string, refresh = false) =>
    request<ScoreResponse>(`/api/score?username=${encodeURIComponent(login)}${refresh ? '&refresh=1' : ''}`),

  certificate: (id: string) => request<CertificateRecord>(`/api/certificates?id=${encodeURIComponent(id)}`),

  certificatesFor: (login: string) =>
    request<{ certificates: CertificateSummary[] }>(`/api/certificates?login=${encodeURIComponent(login)}`),

  registry: (q: string, limit = 50) =>
    request<{ certificates: CertificateSummary[]; total: number }>(
      `/api/certificates?limit=${limit}${q ? `&q=${encodeURIComponent(q)}` : ''}`,
    ),

  issue: (username: string, issueUrl: string) =>
    request<{ certificate: CertificateRecord; existing: boolean }>('/api/certificates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, issue_url: issueUrl }),
    }),

  publicKey: () => request<PublicKeyInfo>('/api/public-key'),
};
