import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as authService from '../services/auth.service.js';
import { setSessionExpiredHandler } from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  // Mientras se verifica una sesión guardada no se redirige al login.
  const [cargando, setCargando] = useState(authService.hasSession());

  const logout = useCallback(() => {
    authService.logout();
    setUsuario(null);
  }, []);

  useEffect(() => {
    setSessionExpiredHandler(() => setUsuario(null));
    if (!authService.hasSession()) return;
    authService.me()
      .then(setUsuario)
      .catch(() => logout())
      .finally(() => setCargando(false));
  }, [logout]);

  const login = useCallback(async (correo, password) => {
    const u = await authService.login(correo, password);
    setUsuario(u);
    return u;
  }, []);

  const value = useMemo(() => ({
    usuario,
    cargando,
    esAdmin: usuario?.rol === 'admin',
    login,
    logout,
  }), [usuario, cargando, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
