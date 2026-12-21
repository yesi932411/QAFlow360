import { api } from './api.js';
import { tokenStorage } from './tokenStorage.js';

export async function login(correo, password) {
  const res = await api.post('/auth/login', { correo, password }, { auth: false });
  tokenStorage.save(res);
  return res.usuario;
}

export const me = () => api.get('/auth/me');

export const logout = () => tokenStorage.clear();

export const hasSession = () => Boolean(tokenStorage.getRefresh());
