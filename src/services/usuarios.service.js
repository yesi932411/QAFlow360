import { api } from './api.js';

// q: búsqueda por nombre o correo en el servidor (devuelve las primeras coincidencias, sin cursor).
export const listUsuarios = ({ limit = 20, cursor, q } = {}) => {
  const qs = new URLSearchParams({ limit: String(limit), ...(cursor ? { cursor } : {}), ...(q ? { q } : {}) });
  return api.get(`/usuarios?${qs}`);
};

export const createUsuario = (data) => api.post('/usuarios', data);

export const updateUsuario = (id, data) => api.patch(`/usuarios/${id}`, data);
