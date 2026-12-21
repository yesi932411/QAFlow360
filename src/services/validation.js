// Mismas reglas que el backend (validación cliente/servidor).
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PASSWORD_RE = /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/;
export const PASSWORD_HINT = 'Mínimo 8 caracteres, al menos una letra y un número.';
