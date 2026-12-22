// Mismas reglas que el backend (validación cliente/servidor).
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PASSWORD_RE = /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/;
export const PASSWORD_HINT = 'Mínimo 8 caracteres, al menos una letra y un número.';

// Validación en el navegador, antes de enviar: los mismos límites que el backend
// (el servidor vuelve a validar). Cada regla devuelve el mensaje de error o ''.
const texto = (v) => String(v ?? '').trim();
export const reglas = {
  requerido: (msg = 'Es obligatorio.') => (v) => ((Array.isArray(v) ? v.length : texto(v)) ? '' : msg),
  largo: (min, max) => (v) => {
    const n = texto(v).length;
    if (!n) return '';
    if (n < min) return `Debe tener al menos ${min} caracteres.`;
    return n > max ? `Debe tener máximo ${max} caracteres.` : '';
  },
  correo: () => (v) => (!texto(v) || EMAIL_RE.test(texto(v)) ? '' : 'El correo no es válido.'),
  clave: () => (v) => (!v || PASSWORD_RE.test(v) ? '' : PASSWORD_HINT),
  url: () => (v) => {
    if (!texto(v)) return '';
    try { return ['http:', 'https:'].includes(new URL(texto(v)).protocol) ? '' : 'Debe ser un enlace http(s).'; } catch { return 'Debe ser un enlace válido (https://…).'; }
  },
};

// { campo: [regla, …] } → { campo: primer mensaje de error }.
export function validar(datos, esquema) {
  const errores = {};
  Object.entries(esquema).forEach(([campo, lista]) => {
    const mensaje = lista.filter(Boolean).map((r) => r(datos[campo], datos)).find(Boolean);
    if (mensaje) errores[campo] = mensaje;
  });
  return errores;
}

// Imágenes que se pueden pegar o adjuntar (el backend comprueba la firma real del archivo).
export const IMAGEN = { tipos: ['image/png', 'image/jpeg', 'image/gif', 'image/webp'], maxBytes: 4 * 1024 * 1024, maxPorRegistro: 10 };
