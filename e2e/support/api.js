// Cliente de la API para preparar datos de prueba rápido (sin pasar por la interfaz).
// Todos los datos son ficticios; cada escenario usa nombres únicos para no chocar con otras pruebas.
export const API = process.env.API_URL || 'http://api:8000/api/v1';
export const ADMIN = { correo: 'admin@local.qaflow360', password: 'admin12345' };
export const PASSWORD = 'clave12345';

let n = 0;
export const unico = (p = 'e2e') => `${p}-${Date.now().toString(36)}${(n++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

export async function llamar(method, path, { token, body, form } = {}) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: form || (body ? JSON.stringify(body) : undefined),
  });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(`${method} ${path} → ${res.status} ${JSON.stringify(data)}`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const login = (correo, password = PASSWORD) => llamar('POST', '/auth/login', { body: { correo, password } });

// Sesión de un usuario: token + helpers del tenant.
export async function sesion(correo, password = PASSWORD) {
  const tokens = await login(correo, password);
  const t = tokens.accessToken;
  return {
    tokens,
    usuario: tokens.usuario,
    get: (p) => llamar('GET', p, { token: t }),
    post: (p, body) => llamar('POST', p, { token: t, body }),
    patch: (p, body) => llamar('PATCH', p, { token: t, body }),
    del: (p) => llamar('DELETE', p, { token: t }),
    form: (p, form) => llamar('POST', p, { token: t, form }),
  };
}

let adminCache;
export const admin = async () => (adminCache ??= await sesion(ADMIN.correo, ADMIN.password));

// Escenario base: un proyecto nuevo con su admin de proyecto y un QA miembro.
//   opciones.version: crea una versión "en pruebas" (por defecto sí)
export async function escenario({ version = true, qa = true, nombre } = {}) {
  const a = await admin();
  const id = unico();
  const proyecto = await a.post('/proyectos', { nombre: nombre || `Proyecto ${id}`, descripcion: 'Proyecto de prueba E2E (datos ficticios)' });
  const lider = { nombre: `Líder ${id}`, correo: `lider-${id}@e2e.test`, password: PASSWORD };
  await a.post('/usuarios', { ...lider, rol: 'admin_proyecto', proyectoId: proyecto.id });
  const sLider = await sesion(lider.correo);
  let cuentaQa = null;
  if (qa) {
    cuentaQa = { nombre: `QA ${id}`, correo: `qa-${id}@e2e.test`, password: PASSWORD };
    await a.post('/usuarios', { ...cuentaQa, rol: 'qa', proyectoId: proyecto.id });
  }
  const T = `/t/${proyecto.slug}`;
  const v = version ? await sLider.post(`${T}/versiones`, { nombre: 'v1.0', estado: 'en_pruebas' }) : null;
  return { id, proyecto, slug: proyecto.slug, T, lider, qa: cuentaQa, api: sLider, version: v };
}

// Constructores de datos del dominio sobre un escenario.
export const HU_OK = {
  titulo: 'Inicio de sesión',
  historia: 'Como usuario registrado quiero iniciar sesión para acceder a mis proyectos',
  criterios: ['Dado un usuario activo cuando ingresa credenciales válidas entonces ve el tablero'],
  prioridad: 'alta',
};
export const crearHu = (e, datos = {}) => e.api.post(`${e.T}/requerimientos`, { ...HU_OK, ...(e.version ? { versionId: e.version.id } : {}), ...datos });
export const crearCaso = (e, huId, datos = {}) => e.api.post(`${e.T}/casos`, {
  requerimientoId: huId, titulo: 'Login con credenciales válidas', pasos: [{ accion: 'Abrir /login' }, { accion: 'Ingresar correo y contraseña' }],
  resultadoEsperado: 'Se muestra el tablero', prioridad: 'media', ...datos,
});
export const ejecutar = (e, casoId, resultado = 'aprobado', datos = {}) => e.api.post(`${e.T}/ejecuciones`, { casoPruebaId: casoId, versionId: e.version.id, resultado, ...datos });
export const crearDefecto = (e, ejecucionId, datos = {}) => e.api.post(`${e.T}/defectos`, { ejecucionId, titulo: 'Falla de prueba', severidad: 'media', prioridad: 'media', ...datos });

// HU → caso → ejecución (resultado) [→ defecto]
export async function flujo(e, { resultado = 'aprobado', defecto } = {}) {
  const hu = await crearHu(e);
  const caso = await crearCaso(e, hu.id);
  const ej = await ejecutar(e, caso.id, resultado);
  const def = defecto ? await crearDefecto(e, ej.id, defecto) : null;
  return { hu, caso, ej, def };
}
