// M03 · Gestión y ejecución de pruebas (RF04, API09, UI01)
import { expect, test } from '@playwright/test';
import { crearCaso, crearHu, ejecutar, escenario } from '../support/api.js';
import { confirmar, entrar, guardarModal, modal, avisoOk } from '../support/ui.js';

const abrirCaso = async (page, codigo) => {
  await page.getByRole('row', { name: new RegExp(codigo) }).getByRole('button', { name: /Abrir/ }).click();
  await expect(modal(page).locator('.modal-title')).toContainText(codigo);
};
const registrar = async (page, resultado, { obs, evidencia } = {}) => {
  await modal(page).getByRole('button', { name: 'Ejecutar' }).click();
  const m = modal(page);
  await m.getByRole('button', { name: resultado, exact: true }).click();
  if (obs) await m.locator('#e-obs').fill(obs);
  if (evidencia) await m.locator('#e-evi').fill(evidencia);
  await m.getByRole('button', { name: 'Registrar ejecución' }).click();
};

test.describe('M03 · Casos y ejecuciones', () => {
  test('M03-01 · sin historias, "Nuevo caso" está deshabilitado y se explica por qué', async ({ page }) => {
    const e = await escenario();
    await entrar(page, e.lider.correo, `/t/${e.slug}/casos`);
    await expect(page.getByRole('button', { name: 'Nuevo caso' })).toBeDisabled();
    await expect(page.getByText('Primero crea una historia de usuario en el proyecto.')).toBeVisible();
  });

  test('M03-02 · crear un caso asociado a una HU con pasos y resultado esperado (API09, RF04)', async ({ page }) => {
    const e = await escenario();
    const hu = await crearHu(e);
    await entrar(page, e.qa.correo, `/t/${e.slug}/casos`);
    await page.getByRole('button', { name: 'Nuevo caso' }).click();
    const m = modal(page);
    await m.locator('#c-hu').selectOption({ label: `${hu.codigo} · ${hu.titulo}` });
    await m.locator('#c-titulo').fill('Login con correo en mayúsculas');
    await m.getByRole('textbox', { name: 'Acción del paso 1' }).fill('Abrir /login');
    await m.getByRole('button', { name: 'Agregar paso' }).click();
    await m.getByRole('textbox', { name: 'Acción del paso 2' }).fill('Ingresar el correo en mayúsculas');
    await m.getByRole('textbox', { name: 'Datos del paso 2' }).fill('QA@EJEMPLO.TEST');
    await m.locator('#c-res').fill('Inicia sesión igual que en minúsculas');
    await guardarModal(page, 'Guardar');
    const detalle = modal(page);
    await expect(detalle.locator('.modal-title')).toContainText('Login con correo en mayúsculas');
    await expect(detalle.locator('.qf-step-list li')).toHaveCount(2);
    await expect(detalle).toContainText('QA@EJEMPLO.TEST');
    await expect(detalle).toContainText(`${hu.codigo} · ${hu.titulo}`);
  });

  test('M03-03 · caso sin título ni resultado esperado: campos marcados (UI01)', async ({ page }) => {
    const e = await escenario();
    await crearHu(e);
    await entrar(page, e.qa.correo, `/t/${e.slug}/casos`);
    await page.getByRole('button', { name: 'Nuevo caso' }).click();
    await guardarModal(page, 'Guardar');
    const m = modal(page);
    await expect(m.locator('#c-titulo')).toHaveClass(/is-invalid/);
    await expect(m.locator('#c-res')).toHaveClass(/is-invalid/);
    await expect(m.getByRole('alert')).toContainText('Revisa los campos marcados');
  });

  test('M03-04 · una ejecución aprobada queda en el historial con versión, fecha y autor (RF04)', async ({ page }) => {
    const e = await escenario();
    const caso = await crearCaso(e, (await crearHu(e)).id);
    await entrar(page, e.qa.correo, `/t/${e.slug}/casos`);
    await abrirCaso(page, caso.codigo);
    await registrar(page, 'Aprobado', { obs: 'Sin novedad' });
    const m = modal(page);
    await expect(avisoOk(page)).toContainText('registrada como aprobado');
    const fila = m.locator('.border.rounded-3').first();
    await expect(fila).toContainText('Aprobado');
    await expect(fila).toContainText('v1.0');
    await expect(fila).toContainText(e.qa.nombre);
    await expect(fila).toContainText(/\d{4}/);
  });

  test('M03-05 · una ejecución fallida ofrece registrar el defecto de inmediato', async ({ page }) => {
    const e = await escenario();
    const caso = await crearCaso(e, (await crearHu(e)).id);
    await entrar(page, e.qa.correo, `/t/${e.slug}/casos`);
    await abrirCaso(page, caso.codigo);
    await registrar(page, 'Fallido', { obs: 'Muestra error 500' });
    const def = modal(page);
    await expect(def.locator('.modal-title')).toContainText('Registrar defecto');
    await expect(def.locator('#d-titulo')).toHaveValue(new RegExp(`Falla en ${caso.codigo}`));
    await expect(def.locator('#d-desc')).toHaveValue('Muestra error 500');
  });

  test('M03-06 · sin versiones no se puede registrar una ejecución (aviso)', async ({ page }) => {
    const e = await escenario({ version: false });
    const caso = await crearCaso(e, (await crearHu(e)).id);
    await entrar(page, e.qa.correo, `/t/${e.slug}/casos`);
    await abrirCaso(page, caso.codigo);
    await modal(page).getByRole('button', { name: 'Ejecutar' }).click();
    await expect(modal(page)).toContainText('El proyecto no tiene versiones');
    await expect(modal(page).getByRole('button', { name: 'Registrar ejecución' })).toBeDisabled();
  });

  test('M03-07 · se agregan evidencias de tipo enlace y texto a una ejecución', async ({ page }) => {
    const e = await escenario();
    const caso = await crearCaso(e, (await crearHu(e)).id);
    const ej = await ejecutar(e, caso.id, 'fallido');
    await entrar(page, e.qa.correo, `/t/${e.slug}/casos`);
    await abrirCaso(page, caso.codigo);
    await modal(page).getByText(ej.codigo, { exact: true }).click();
    const m = modal(page);
    await m.getByRole('textbox', { name: 'Evidencia' }).fill('https://ejemplo.test/captura-1.png');
    await m.getByRole('button', { name: 'Agregar' }).click();
    await expect(m.getByRole('link', { name: 'https://ejemplo.test/captura-1.png' })).toBeVisible();
    await m.getByRole('combobox', { name: 'Tipo de evidencia' }).selectOption('texto');
    await m.getByRole('textbox', { name: 'Evidencia' }).fill('El mensaje dice Error 500');
    await m.getByRole('button', { name: 'Agregar' }).click();
    await expect(m.getByText('El mensaje dice Error 500')).toBeVisible();
  });

  test('M03-08 · una evidencia de tipo enlace con una URL inválida se rechaza', async ({ page }) => {
    const e = await escenario();
    const caso = await crearCaso(e, (await crearHu(e)).id);
    const ej = await ejecutar(e, caso.id, 'aprobado');
    await entrar(page, e.qa.correo, `/t/${e.slug}/casos`);
    await abrirCaso(page, caso.codigo);
    await modal(page).getByText(ej.codigo, { exact: true }).click();
    const m = modal(page);
    await m.getByRole('textbox', { name: 'Evidencia' }).fill('esto no es una url');
    await m.getByRole('button', { name: 'Agregar' }).click();
    await expect(m.getByRole('textbox', { name: 'Evidencia' })).toHaveClass(/is-invalid/);
    await expect(m.locator('.invalid-feedback')).toBeVisible();
  });

  test('M03-09 · buscar, filtrar por historia y ver la última ejecución de una versión', async ({ page }) => {
    const e = await escenario();
    const hu1 = await crearHu(e, { titulo: 'Carrito de compras' });
    const hu2 = await crearHu(e, { titulo: 'Pagos con tarjeta' });
    const c1 = await crearCaso(e, hu1.id, { titulo: 'Agregar producto al carrito' });
    await crearCaso(e, hu2.id, { titulo: 'Pago rechazado' });
    await ejecutar(e, c1.id, 'aprobado');
    await entrar(page, e.qa.correo, `/t/${e.slug}/casos`);
    const filas = page.locator('table.qf-table tbody tr');
    await expect(filas).toHaveCount(2);
    await page.getByRole('searchbox', { name: 'Buscar caso' }).fill('rechazado');
    await expect(filas).toHaveCount(1);
    await page.getByRole('searchbox', { name: 'Buscar caso' }).fill('');
    await page.getByRole('combobox', { name: 'Filtrar por historia' }).selectOption({ label: `${hu1.codigo} · ${hu1.titulo}` });
    await expect(filas).toHaveCount(1);
    await expect(filas.first()).toContainText('Agregar producto al carrito');
    await page.getByRole('combobox', { name: 'Filtrar por historia' }).selectOption('');
    // La versión no filtra la lista: elige de qué versión se muestra la última ejecución.
    await page.getByRole('combobox', { name: 'Última ejecución en la versión' }).selectOption({ label: 'Ejecución en v1.0' });
    await expect(filas).toHaveCount(2);
    await expect(filas.filter({ hasText: 'Agregar producto al carrito' })).toContainText('Aprobado');
    await expect(filas.filter({ hasText: 'Pago rechazado' })).toContainText('Sin ejecutar');
    await expect(page.locator('.qf-stat', { hasText: 'Aprobados' })).toContainText('1');
    await expect(page.locator('.qf-stat', { hasText: 'Sin ejecutar' })).toContainText('1');
  });

  test('M03-10 · editar un caso persiste los pasos nuevos', async ({ page }) => {
    const e = await escenario();
    const caso = await crearCaso(e, (await crearHu(e)).id);
    await entrar(page, e.qa.correo, `/t/${e.slug}/casos`);
    await abrirCaso(page, caso.codigo);
    await modal(page).getByRole('button', { name: 'Editar' }).click();
    const m = modal(page);
    await m.getByRole('button', { name: 'Agregar paso' }).click();
    await m.getByRole('textbox', { name: 'Acción del paso 3' }).fill('Pulsar Entrar');
    await guardarModal(page, 'Guardar');
    // Al guardar queda abierto en su dirección (/casos/CP-n): al recargar se vuelve a ver.
    await expect(page).toHaveURL(new RegExp(`/casos/${caso.codigo}$`));
    await page.reload();
    await expect(modal(page).locator('.modal-title')).toContainText(caso.codigo);
    await expect(modal(page).locator('.qf-step-list li')).toHaveCount(3);
    await expect(modal(page)).toContainText('Pulsar Entrar');
  });

  test('M03-11 · un caso con ejecuciones no se elimina (RF02); el QA no ve el botón', async ({ page }) => {
    const e = await escenario();
    const caso = await crearCaso(e, (await crearHu(e)).id);
    await ejecutar(e, caso.id);
    await entrar(page, e.qa.correo, `/t/${e.slug}/casos`);
    await expect(page.getByRole('button', { name: `Eliminar ${caso.codigo}` })).toHaveCount(0);
    await entrar(page, e.lider.correo, `/t/${e.slug}/casos`);
    await page.getByRole('button', { name: `Eliminar ${caso.codigo}` }).click();
    await confirmar(page);
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.getByRole('row', { name: new RegExp(caso.codigo) })).toBeVisible();
  });
});
