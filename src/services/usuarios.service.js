import { api } from './api.js';

export const listUsuarios = ({ limit = 20, cursor } = {}) => {
  const qs = new URLSearchParams({ limit: String(limit), ...(cursor ? { cursor } : {}) });
  return api.get(`/usuarios?${qs}`);
};

export const createUsuario = (data) => api.post('/usuarios', data);

export const updateUsuario = (id, data) => api.patch(`/usuarios/${id}`, data);
