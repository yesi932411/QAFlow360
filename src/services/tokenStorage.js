// Tokens en localStorage (decisión del proyecto). El access token dura 15 min y el refresh 7 días;
// al cambiar la contraseña o desactivar la cuenta, el backend invalida el refresh token.
const ACCESS = 'qaflow360.accessToken';
const REFRESH = 'qaflow360.refreshToken';

export const tokenStorage = {
  getAccess: () => localStorage.getItem(ACCESS),
  getRefresh: () => localStorage.getItem(REFRESH),
  save: ({ accessToken, refreshToken }) => {
    localStorage.setItem(ACCESS, accessToken);
    localStorage.setItem(REFRESH, refreshToken);
  },
  clear: () => {
    localStorage.removeItem(ACCESS);
    localStorage.removeItem(REFRESH);
  },
};
