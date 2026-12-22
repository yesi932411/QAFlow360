// Cliente HTTP sobre fetch. Adjunta el access token y, ante un 401, intenta renovarlo una vez
// con el refresh token antes de cerrar la sesión.
import { tokenStorage } from './tokenStorage.js';

const BASE_URL = (import.meta.env.VITE_API_URL || '/api/v1').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error?.message || (status === 0 ? 'No hay conexión con el servidor' : `Error HTTP ${status}`));
    this.status = status;
    this.code = body?.error?.code;
    this.details = body?.error?.details || [];
  }

  // { campo: mensaje } para mostrar errores del servidor junto a cada campo del formulario.
  fieldErrors() {
    return Object.fromEntries(this.details.map((d) => [d.campo, d.mensaje]));
  }
}

let onSessionExpired = () => {};
export const setSessionExpiredHandler = (fn) => { onSessionExpired = fn; };

async function rawRequest(path, { method = 'GET', body, token, blob = false } = {}) {
  // FormData (carga de archivos): el navegador pone el Content-Type con su boundary.
  const esForm = typeof FormData !== 'undefined' && body instanceof FormData;
  let res;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: {
        ...(body !== undefined && !esForm ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: esForm ? body : (body !== undefined ? JSON.stringify(body) : undefined),
    });
  } catch {
    throw new ApiError(0, null);
  }
  if (blob && res.ok) return res.blob();
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

// Un solo refresh en curso aunque fallen varias solicitudes a la vez.
let refreshing = null;
async function refreshTokens() {
  const refreshToken = tokenStorage.getRefresh();
  if (!refreshToken) throw new ApiError(401, null);
  refreshing ??= rawRequest('/auth/refresh', { method: 'POST', body: { refreshToken } })
    .then((tokens) => { tokenStorage.save(tokens); return tokens; })
    .finally(() => { refreshing = null; });
  return refreshing;
}

export async function request(path, { method = 'GET', body, auth = true, blob = false } = {}) {
  try {
    return await rawRequest(path, { method, body, blob, token: auth ? tokenStorage.getAccess() : undefined });
  } catch (err) {
    if (!auth || err.status !== 401) throw err;
    try {
      await refreshTokens();
    } catch {
      tokenStorage.clear();
      onSessionExpired();
      throw err;
    }
    return rawRequest(path, { method, body, blob, token: tokenStorage.getAccess() });
  }
}

export const api = {
  get: (p, o) => request(p, { ...o, method: 'GET' }),
  post: (p, body, o) => request(p, { ...o, method: 'POST', body }),
  put: (p, body, o) => request(p, { ...o, method: 'PUT', body }),
  patch: (p, body, o) => request(p, { ...o, method: 'PATCH', body }),
  delete: (p, o) => request(p, { ...o, method: 'DELETE' }),
};
