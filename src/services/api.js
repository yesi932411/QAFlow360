// Cliente HTTP mínimo sobre fetch. Todas las llamadas a la API pasan por aquí.
const BASE_URL = (import.meta.env.VITE_API_URL || '/api/v1').replace(/\/$/, '');

let accessToken = null;
export const setAccessToken = (token) => { accessToken = token; };

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error?.message || `Error HTTP ${status}`);
    this.status = status;
    this.body = body;
  }
}

export async function request(path, { method = 'GET', body, headers = {}, ...rest } = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    ...rest,
  });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

export const api = {
  get: (p, o) => request(p, { ...o, method: 'GET' }),
  post: (p, body, o) => request(p, { ...o, method: 'POST', body }),
  put: (p, body, o) => request(p, { ...o, method: 'PUT', body }),
  patch: (p, body, o) => request(p, { ...o, method: 'PATCH', body }),
  delete: (p, o) => request(p, { ...o, method: 'DELETE' }),
};
