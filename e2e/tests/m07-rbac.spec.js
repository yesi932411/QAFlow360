// M07 · RBAC: roles y permisos por proyecto, sincronizados desde los endpoints del backend.
import { expect, test } from '@playwright/test';
import { ADMIN, admin, crearCaso, crearDefecto, crearHu, ejecutar, escenario, PASSWORD, sesion, unico } from '../support/api.js';
import { confirmar, avisoOk, entrar, guardarModal, modal } from '../support/ui.js';

const QA_POR_DEFECTO = [
  'historias:ver', 'historias:crear', 'historias:editar', 'historias:revisar', 'casos:ver', 'casos:crear', 'casos:editar',
  'ejecuciones:registrar', 'evidencias:agregar', 'defectos:ver', 'defectos:crear', 'defectos:editar', 'defectos:cambiar_estado',
  'defectos:comentar', 'validaciones:ver', 'validaciones:comparar', 'trazabilidad:ver',
];
const casilla = (page, clave) => modal(page).locator(`[id="perm-${clave}"]`);
const menu = (page) => page.locator('.qf-sidebar nav');

// Una cuenta nueva agregada al proyecto con un rol (por la API, como haría el líder).
async function miembroCon(e, rolId) {
  const cuenta = { correo: `m-${unico()}@e2e.test`, nombre: `Miembro ${unico()}`, password: PASSWORD };
  await e.api.post(`${e.T}/miembros`, { ...cuenta, rol: rolId });
  return cuenta;
}
const rolGlobal = async (nombre, permisos) => (await admin()).post('/roles', { nombre: `${nombre} ${unico()}`, permisos });

test.describe('M07 · Roles y permisos (RBAC)', () => {
  test('RBAC-01 · el admin de plataforma ve el catálogo sincronizado: admin del proyecto fijo con todos los permisos', async ({ page }) => {
    const catalogo = await (await admin()).get('/permisos');
    const total = catalogo.reduce((n, m) => n + m.permisos.length, 0);
    await entrar(page, ADMIN.correo, '/roles');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Roles y permisos');
    const fila = page.getByRole('row', { name: /Admin del proyecto/ });
    await expect(fila).toContainText(`${total} de ${total}`);
    await expect(fila).toContainText('Del sistema');
    await fila.getByRole('button', { name: 'Ver Admin del proyecto' }).click();
    // Cada módulo del catálogo con sus permisos; en solo lectura, todo marcado y deshabilitado.
    await expect(modal(page).locator('fieldset')).toHaveCount(catalogo.length);
    await expect(modal(page).locator('input[type=checkbox]')).toHaveCount(total);
    await expect(casilla(page, 'versiones:crear')).toBeChecked();
    await expect(casilla(page, 'versiones:crear')).toBeDisabled();
    // El título de cada permiso lista los endpoints que lo exigen.
    await expect(modal(page).locator('[title*="POST /api/v1/t/:slug/versiones"]')).toHaveCount(1);
  });

  test('RBAC-02 · crear un rol global con casillas y asignarlo al crear una cuenta', async ({ page }) => {
    const nombre = `Desarrollador ${unico()}`;
    await entrar(page, ADMIN.correo, '/roles');
    await page.getByRole('button', { name: 'Nuevo rol global' }).click();
    await modal(page).locator('#r-nombre').fill(nombre);
    await modal(page).locator('#r-desc').fill('Corrige defectos');
    await casilla(page, 'defectos:ver').check();
    await casilla(page, 'defectos:cambiar_estado').check();
    await modal(page).getByRole('button', { name: 'Marcar todos los permisos de Casos de prueba' }).click();
    await guardarModal(page, 'Guardar');
    await expect(avisoOk(page)).toContainText(`Rol ${nombre} guardado.`);
    const fila = page.getByRole('row', { name: new RegExp(nombre) });
    await expect(fila).toContainText('Global');
    await expect(fila).toContainText('6 de');

    // El rol global aparece como tipo de cuenta al crear usuarios.
    const e = await escenario({ qa: false });
    const correo = `dev-${unico()}@e2e.test`;
    await page.goto('/usuarios');
    await page.getByRole('button', { name: /Nuevo usuario/ }).click();
    await page.locator('#u-nombre').fill('Dev de prueba');
    await page.locator('#u-correo').fill(correo);
    await page.locator('#u-password').fill(PASSWORD);
    await page.getByRole('radio', { name: new RegExp(nombre) }).check();
    await page.locator('#u-proyecto').selectOption({ label: e.proyecto.nombre });
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect(avisoOk(page)).toContainText(correo);
    await page.getByRole('searchbox', { name: 'Buscar usuarios' }).fill(correo);
    await expect(page.getByRole('row', { name: new RegExp(correo) })).toContainText(`${e.proyecto.nombre} · ${nombre}`);
  });

  test('RBAC-03 · un rol con pocos permisos solo ve sus módulos y sus acciones', async ({ page }) => {
    const e = await escenario();
    const rol = await rolGlobal('Desarrollador', ['casos:ver', 'defectos:ver', 'defectos:cambiar_estado', 'defectos:comentar']);
    const caso = await crearCaso(e, (await crearHu(e)).id);
    const def = await crearDefecto(e, (await ejecutar(e, caso.id, 'fallido')).id);
    const dev = await miembroCon(e, rol.id);

    await entrar(page, dev.correo, `/t/${e.slug}`);
    await expect(page.getByText(`Tu rol: ${rol.nombre}`)).toBeVisible();
    await expect(menu(page).getByRole('link', { name: 'Casos y ejecuciones' })).toBeVisible();
    await expect(menu(page).getByRole('link', { name: 'Defectos' })).toBeVisible();
    await expect(menu(page).getByRole('link', { name: 'Comparación Excel' })).toHaveCount(0);
    await expect(menu(page).getByRole('link', { name: 'Trazabilidad' })).toHaveCount(0);

    // Casos: ve el caso, pero no crea, no edita ni ejecuta.
    await page.goto(`/t/${e.slug}/casos`);
    await expect(page.getByRole('button', { name: 'Nuevo caso' })).toHaveCount(0);
    await page.getByRole('row', { name: new RegExp(caso.codigo) }).getByRole('button', { name: /Abrir/ }).click();
    await expect(modal(page).getByRole('button', { name: 'Ejecutar' })).toHaveCount(0);
    await expect(modal(page).getByRole('button', { name: 'Editar' })).toHaveCount(0);
    await page.keyboard.press('Escape');

    // Defectos: cambia el estado y comenta, pero no cambia la severidad ni elimina.
    // Enlace antiguo (?id=uuid): redirige a la dirección por código.
    await page.goto(`/t/${e.slug}/defectos?id=${def.id}`);
    await expect(page).toHaveURL(new RegExp(`/defectos/${def.codigo}$`));
    const m = modal(page);
    await m.getByRole('textbox', { name: 'Comentario del cambio' }).fill('Lo tomo');
    await m.locator('.d-flex.flex-wrap.gap-2.mb-3').getByRole('button', { name: 'En progreso', exact: true }).click();
    await expect(m.locator('.qf-pill', { hasText: 'En progreso' }).first()).toBeVisible();
    await expect(m.getByRole('button', { name: 'Solo comentar' })).toBeVisible();
    await expect(m.locator('#dd-sev, #dd-prio')).toHaveCount(0);
    await expect(m.getByRole('button', { name: 'Eliminar' })).toHaveCount(0);
  });

  test('RBAC-04 · entrar por URL a un módulo sin permiso muestra un aviso (y la API responde 403)', async ({ page }) => {
    const e = await escenario();
    const rol = await rolGlobal('Lector', ['defectos:ver']);
    const lector = await miembroCon(e, rol.id);
    await entrar(page, lector.correo, `/t/${e.slug}/validaciones`);
    await expect(page.locator('.alert-warning')).toContainText(`no tiene acceso a Comparación Excel`);
    await expect(page.getByRole('heading', { name: 'Comparación Excel' })).toHaveCount(0);
    const s = await sesion(lector.correo);
    await expect(s.get(`${e.T}/validaciones`)).rejects.toMatchObject({ status: 403 });
  });

  test('RBAC-05 · el líder crea un rol propio del proyecto y lo asigna en Miembros', async ({ page }) => {
    const e = await escenario();
    const nombre = `Observador ${unico()}`;
    await entrar(page, e.lider.correo, `/t/${e.slug}/proyecto`);
    await page.getByRole('tab', { name: /Roles/ }).click();
    await page.getByRole('button', { name: 'Nuevo rol' }).click();
    await modal(page).locator('#r-nombre').fill(nombre);
    await casilla(page, 'trazabilidad:ver').check();
    await casilla(page, 'historias:ver').check();
    await guardarModal(page, 'Guardar');
    await expect(page.getByRole('row', { name: new RegExp(nombre) })).toContainText('De este proyecto');

    await page.getByRole('tab', { name: /Miembros/ }).click();
    const fila = page.getByRole('row', { name: new RegExp(e.qa.nombre) });
    await fila.getByRole('combobox', { name: `Rol de ${e.qa.nombre}` }).selectOption({ label: nombre });
    await expect(avisoOk(page)).toContainText(`Rol de ${e.qa.nombre} actualizado.`);
    await expect(fila).toContainText(nombre);

    // El rol propio no existe en otro proyecto.
    const otro = await escenario({ qa: false, version: false });
    const roles = await otro.api.get(`${otro.T}/roles`);
    expect(roles.map((r) => r.nombre)).not.toContain(nombre);
  });

  test('RBAC-06 · tope: quien gestiona por delegación no otorga permisos que no tiene', async ({ page }) => {
    const e = await escenario();
    const coordinador = await e.api.post(`${e.T}/roles`, { nombre: `Coordinador ${unico()}`, permisos: ['miembros:gestionar', 'roles:gestionar', 'casos:ver'] });
    const coord = await miembroCon(e, coordinador.id);

    await entrar(page, coord.correo, `/t/${e.slug}/proyecto`);
    // Sin historias:ver no ve la pestaña Historias; sí Versiones, Miembros y Roles.
    await expect(page.getByRole('tab')).toHaveText([/Versiones/, /Miembros/, /Roles/]);
    await page.getByRole('tab', { name: /Roles/ }).click();
    await page.getByRole('button', { name: 'Nuevo rol' }).click();
    await expect(casilla(page, 'casos:ver')).toBeEnabled();
    await expect(casilla(page, 'casos:eliminar')).toBeDisabled();
    await expect(modal(page)).toContainText('Solo puedes otorgar los permisos que tú tienes');
    await page.keyboard.press('Escape');

    // En Miembros, al líder (más permisos) no lo puede tocar y solo asigna roles de su tope.
    await page.getByRole('tab', { name: /Miembros/ }).click();
    await expect(page.getByRole('row', { name: new RegExp(e.lider.nombre) })).toContainText('Su rol tiene permisos que tú no tienes');
    await page.getByRole('button', { name: 'Agregar miembro' }).click();
    const opciones = await modal(page).locator('#m-rol option').allTextContents();
    expect(opciones.some((o) => o.startsWith('QA'))).toBe(false);
    expect(opciones.some((o) => o.startsWith('Admin del proyecto'))).toBe(false);
    expect(opciones.some((o) => o.startsWith(coordinador.nombre))).toBe(true);
  });

  test('RBAC-07 · un rol en uso no se elimina (409) y uno sin uso sí', async ({ page }) => {
    const e = await escenario();
    const usado = await e.api.post(`${e.T}/roles`, { nombre: `Usado ${unico()}`, permisos: ['casos:ver'] });
    const libre = await e.api.post(`${e.T}/roles`, { nombre: `Libre ${unico()}`, permisos: [] });
    await miembroCon(e, usado.id);
    await entrar(page, e.lider.correo, `/t/${e.slug}/proyecto`);
    await page.getByRole('tab', { name: /Roles/ }).click();
    await page.getByRole('button', { name: `Eliminar ${usado.nombre}` }).click();
    await confirmar(page);
    await expect(page.locator('.alert-danger')).toContainText('está asignado a 1 miembro(s)');
    await page.getByRole('button', { name: `Eliminar ${libre.nombre}` }).click();
    await confirmar(page);
    await expect(avisoOk(page)).toContainText(`Rol ${libre.nombre} eliminado.`);
    await expect(page.getByRole('row', { name: new RegExp(libre.nombre) })).toHaveCount(0);
  });

  test('RBAC-08 · el QA no ve Roles ni gestiona miembros; los roles del sistema no se editan en el proyecto', async ({ page }) => {
    const e = await escenario();
    await entrar(page, e.qa.correo, `/t/${e.slug}/proyecto`);
    await expect(page.getByRole('tab')).toHaveText([/Historias/, /Versiones/, /Miembros/]);
    await page.getByRole('tab', { name: /Miembros/ }).click();
    await expect(page.getByRole('button', { name: 'Agregar miembro' })).toHaveCount(0);

    await entrar(page, e.lider.correo, `/t/${e.slug}/proyecto`);
    await page.getByRole('tab', { name: /Roles/ }).click();
    await expect(page.getByRole('button', { name: 'Ver QA' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Editar QA' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Eliminar QA' })).toHaveCount(0);
  });

  test('RBAC-09 · al editar los permisos del rol QA, cambia lo que ve un QA en todos los proyectos', async ({ page }) => {
    const a = await admin();
    const e = await escenario({ version: false });
    try {
      await entrar(page, ADMIN.correo, '/roles');
      await page.getByRole('button', { name: 'Editar QA' }).click();
      await expect(modal(page).locator('#r-nombre')).toHaveCount(0); // del QA solo se editan los permisos
      await casilla(page, 'versiones:crear').check();
      await guardarModal(page, 'Guardar');
      await expect(avisoOk(page)).toContainText('Rol QA guardado.');

      await entrar(page, e.qa.correo, `/t/${e.slug}/proyecto`);
      await page.getByRole('tab', { name: /Versiones/ }).click();
      await page.getByRole('button', { name: 'Nueva versión' }).click();
      await modal(page).locator('#v-nombre').fill('v-qa');
      await guardarModal(page, 'Guardar');
      await expect(avisoOk(page)).toContainText('Versión v-qa guardada');
    } finally {
      await a.patch('/roles/qa', { permisos: QA_POR_DEFECTO });
    }
  });
});
