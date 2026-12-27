// Endpoints de M02–M06. Cada función devuelve el JSON del backend.
// Multi-tenant (ADR-004 del backend): todo lo de un proyecto vive bajo /t/{slug}; solo listar y
// crear proyectos es global. El primer argumento de cada función de tenant es el slug.
import { api } from './api.js';

const qs = (params = {}) => {
  const p = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '');
  return p.length ? `?${new URLSearchParams(p)}` : '';
};
const t = (slug, path = '') => `/t/${encodeURIComponent(slug)}${path}`;

export const proyectos = {
  list: () => api.get('/proyectos'),
  create: (data) => api.post('/proyectos', data),
  get: (slug) => api.get(t(slug)),
  update: (slug, data) => api.patch(t(slug), data),
  remove: (slug) => api.delete(t(slug)),
  miembros: (slug) => api.get(t(slug, '/miembros')),
  addMiembro: (slug, data) => api.post(t(slug, '/miembros'), data),
  updateMiembro: (slug, usuarioId, data) => api.patch(t(slug, `/miembros/${usuarioId}`), data),
  removeMiembro: (slug, usuarioId) => api.delete(t(slug, `/miembros/${usuarioId}`)),
  trazabilidad: (slug, versionId) => api.get(t(slug, `/trazabilidad${qs({ versionId })}`)),
  resumen: (slug) => api.get(t(slug, '/resumen')),
};

export const versiones = {
  list: (slug) => api.get(t(slug, '/versiones')),
  create: (slug, data) => api.post(t(slug, '/versiones'), data),
  update: (slug, id, data) => api.patch(t(slug, `/versiones/${id}`), data),
  remove: (slug, id) => api.delete(t(slug, `/versiones/${id}`)),
  qualityGate: (slug, id) => api.get(t(slug, `/versiones/${id}/quality-gate`)),
};

export const historias = {
  list: (slug, versionId) => api.get(t(slug, `/requerimientos${qs({ versionId })}`)),
  create: (slug, data) => api.post(t(slug, '/requerimientos'), data),
  update: (slug, id, data) => api.patch(t(slug, `/requerimientos/${id}`), data),
  revisar: (slug, id, comentario) => api.post(t(slug, `/requerimientos/${id}/revision`), comentario ? { comentario } : {}),
  remove: (slug, id) => api.delete(t(slug, `/requerimientos/${id}`)),
};

export const casos = {
  list: (slug, filtros) => api.get(t(slug, `/casos${qs(filtros)}`)),
  get: (slug, id) => api.get(t(slug, `/casos/${id}`)),
  create: (slug, data) => api.post(t(slug, '/casos'), data),
  update: (slug, id, data) => api.patch(t(slug, `/casos/${id}`), data),
  remove: (slug, id) => api.delete(t(slug, `/casos/${id}`)),
};

export const ejecuciones = {
  list: (slug, filtros) => api.get(t(slug, `/ejecuciones${qs(filtros)}`)),
  get: (slug, id) => api.get(t(slug, `/ejecuciones/${id}`)),
  create: (slug, data) => api.post(t(slug, '/ejecuciones'), data),
};

// Imágenes (S3): se suben una a una y se leen con la sesión (el bucket no es público).
export const imagenes = {
  subir: (slug, archivo, nombre) => {
    const fd = new FormData();
    fd.append('imagen', archivo, nombre || archivo.name || 'imagen.png');
    return api.post(t(slug, '/imagenes'), fd);
  },
  blob: (slug, id) => api.get(t(slug, `/imagenes/${id}`), { blob: true }),
};

export const evidencias = {
  create: (slug, data) => api.post(t(slug, '/evidencias'), data),
  remove: (slug, id) => api.delete(t(slug, `/evidencias/${id}`)),
};

export const defectos = {
  list: (slug, filtros) => api.get(t(slug, `/defectos${qs(filtros)}`)),
  get: (slug, id) => api.get(t(slug, `/defectos/${id}`)),
  create: (slug, data) => api.post(t(slug, '/defectos'), data),
  update: (slug, id, data) => api.patch(t(slug, `/defectos/${id}`), data),
  remove: (slug, id) => api.delete(t(slug, `/defectos/${id}`)),
  reprueba: (slug, id, data) => api.post(t(slug, `/defectos/${id}/reprueba`), data),
};

// Importar desde un documento (.md, .txt, .pdf, .xlsx, .csv). tipo: historias | casos | ejecucion.
// El servidor solo lee el archivo y devuelve la vista previa; se guarda con los create de siempre.
export const importar = {
  leer: (slug, tipo, archivo) => {
    const fd = new FormData();
    fd.append('archivo', archivo, archivo.name);
    return api.post(t(slug, `/importar/${tipo}`), fd);
  },
};

const archivos = (a, b, campos = {}) => {
  const fd = new FormData();
  Object.entries(campos).forEach(([k, v]) => v && fd.append(k, v));
  fd.append('archivoA', a);
  fd.append('archivoB', b);
  return fd;
};

export const validaciones = {
  columnas: (slug, a, b) => api.post(t(slug, '/validaciones/columnas'), archivos(a, b)),
  comparar: (slug, a, b, campos) => api.post(t(slug, '/validaciones/comparar'), archivos(a, b, campos)),
  list: (slug) => api.get(t(slug, '/validaciones')),
  get: (slug, id) => api.get(t(slug, `/validaciones/${id}`)),
  remove: (slug, id) => api.delete(t(slug, `/validaciones/${id}`)),
};

// Tablero del administrador de plataforma: cifras agregadas de todos los proyectos.
export const plataforma = {
  resumen: () => api.get('/plataforma/resumen'),
};

// RBAC (ADR-006 del backend). Catálogo de permisos sincronizado desde los endpoints.
export const permisos = {
  catalogo: () => api.get('/permisos'),
};

// Roles del sistema y globales (admin de plataforma) y roles de cada proyecto (/t/{slug}/roles).
export const roles = {
  listGlobales: () => api.get('/roles'),
  createGlobal: (data) => api.post('/roles', data),
  updateGlobal: (id, data) => api.patch(`/roles/${encodeURIComponent(id)}`, data),
  removeGlobal: (id) => api.delete(`/roles/${encodeURIComponent(id)}`),
  list: (slug) => api.get(t(slug, '/roles')),
  create: (slug, data) => api.post(t(slug, '/roles'), data),
  update: (slug, id, data) => api.patch(t(slug, `/roles/${encodeURIComponent(id)}`), data),
  remove: (slug, id) => api.delete(t(slug, `/roles/${encodeURIComponent(id)}`)),
};
