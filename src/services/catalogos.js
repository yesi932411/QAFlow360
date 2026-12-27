// Etiquetas y colores de los catálogos del dominio (espejo de ADR-005 en el backend).
// Los estados de calidad usan la paleta de estado (bueno / advertencia / serio / crítico)
// y siempre van con texto o ícono: el color nunca es la única señal.
export const STATUS = { good: '#0aac23', warning: '#fbb315', serious: '#f18a59', critical: '#dc3c3d', neutral: '#a3a6bf' };

export const RESULTADOS = {
  aprobado: { label: 'Aprobado', accent: STATUS.good, icon: 'bi-check-circle-fill' },
  fallido: { label: 'Fallido', accent: STATUS.critical, icon: 'bi-x-circle-fill' },
  bloqueado: { label: 'Bloqueado', accent: STATUS.warning, icon: 'bi-slash-circle-fill' },
};

// Caso con la última ejecución fallida y sus defectos ya resueltos: falta la reprueba.
export const PENDIENTE_REPRUEBA = { label: 'Pendiente de reprueba', accent: '#a55eea', icon: 'bi-hourglass-split' };

export const SEVERIDADES = {
  critica: { label: 'Crítica', accent: STATUS.critical, icon: 'bi-exclamation-octagon-fill' },
  alta: { label: 'Alta', accent: STATUS.serious, icon: 'bi-exclamation-triangle-fill' },
  media: { label: 'Media', accent: STATUS.warning, icon: 'bi-exclamation-circle-fill' },
  baja: { label: 'Baja', accent: STATUS.neutral, icon: 'bi-info-circle-fill' },
};

export const PRIORIDADES = {
  alta: { label: 'Alta', accent: '#ff5c7a', icon: 'bi-chevron-double-up' },
  media: { label: 'Media', accent: '#ffb020', icon: 'bi-chevron-up' },
  baja: { label: 'Baja', accent: '#4facfe', icon: 'bi-chevron-down' },
};

export const ESTADOS_DEFECTO = {
  abierto: { label: 'Abierto', accent: '#ff5c7a', icon: 'bi-circle' },
  en_progreso: { label: 'En progreso', accent: '#4facfe', icon: 'bi-arrow-repeat' },
  resuelto: { label: 'Resuelto', accent: '#a55eea', icon: 'bi-wrench-adjustable' },
  cerrado: { label: 'Cerrado', accent: '#22c55e', icon: 'bi-check-circle-fill' },
  rechazado: { label: 'Rechazado', accent: '#a3a6bf', icon: 'bi-x-circle' },
};

export const TRANSICIONES_DEFECTO = {
  abierto: ['en_progreso', 'resuelto', 'rechazado'],
  en_progreso: ['abierto', 'resuelto', 'rechazado'],
  resuelto: ['cerrado', 'abierto'],
  cerrado: ['abierto'],
  rechazado: ['abierto'],
};

export const ESTADOS_VERSION = {
  planificada: { label: 'Planificada', accent: '#a3a6bf', icon: 'bi-calendar' },
  en_pruebas: { label: 'En pruebas', accent: '#4facfe', icon: 'bi-play-circle-fill' },
  liberada: { label: 'Liberada', accent: '#22c55e', icon: 'bi-rocket-takeoff-fill' },
};

export const ROLES_PROYECTO = {
  admin_proyecto: { label: 'Admin del proyecto', accent: '#6c5ce7', icon: 'bi-shield-lock-fill' },
  qa: { label: 'QA', accent: '#00c2a8', icon: 'bi-person-check-fill' },
  admin: { label: 'Admin de plataforma', accent: '#fd79a8', icon: 'bi-stars' },
};

// Etiqueta de cualquier rol de proyecto: los del sistema tienen la suya; los creados, su nombre.
export const rolTag = (id, nombre) => ROLES_PROYECTO[id] || { label: nombre || 'Rol personalizado', accent: '#8b5cf6', icon: 'bi-person-badge-fill' };

export const QUALITY_GATE = {
  candidata: { label: 'Candidata a liberar', accent: STATUS.good, icon: 'bi-patch-check-fill', bg: '#e9f8ec' },
  requiere_revision: { label: 'Requiere revisión', accent: STATUS.warning, icon: 'bi-exclamation-triangle-fill', bg: '#fff8e6' },
  bloqueada: { label: 'Bloqueada', accent: STATUS.critical, icon: 'bi-sign-stop-fill', bg: '#fdecec' },
  pendiente: { label: 'Pendiente', accent: STATUS.neutral, icon: 'bi-hourglass-split', bg: '#f3f4f9' },
};

export const opciones = (catalogo) => Object.entries(catalogo).map(([value, v]) => ({ value, ...v }));

export const fecha = (iso, conHora = false) => (iso ? new Date(iso).toLocaleString('es-CO', {
  day: '2-digit', month: 'short', year: 'numeric', ...(conHora ? { hour: '2-digit', minute: '2-digit' } : {}),
}) : '—');

// Fechas de calendario (p. ej. la fecha objetivo de una versión): se guardan a medianoche UTC, así que se
// muestran en UTC. Con la zona local, en Colombia (UTC−5) el 28 de diciembre se vería como el 27.
export const dia = (iso) => (iso ? new Date(iso).toLocaleDateString('es-CO', {
  day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC',
}) : '—');

export const pct = (v) => (v === null || v === undefined ? 'N/A' : `${v} %`);

// Total de permisos del catálogo del RBAC (agrupado por módulo, como lo entrega GET /permisos).
export const totalPermisos = (catalogo) => (catalogo || []).reduce((n, m) => n + m.permisos.length, 0);
