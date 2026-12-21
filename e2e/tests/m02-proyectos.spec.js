// M02 · Proyectos y requerimientos (RF02, RF03, API01, API03, API04, API05, API10, AUT01, UI01)
import { expect, test } from '@playwright/test';
import { ADMIN, crearCaso, crearHu, escenario, unico } from '../support/api.js';
import { aceptarConfirm, entrar, guardarModal, modal } from '../support/ui.js';

const abrirHistorias = async (page, e, correo = e.lider.correo) => {
  await entrar(page, correo, `/t/${e.slug}/proyecto`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(e.proyecto.nombre);
};
const nuevaHistoria = async (page, { titulo, historia = '', criterios = [] }) => {
  await page.getByRole('button', { name: 'Nueva historia' }).click();
  await modal(page).locator('#hu-titulo').fill(titulo);
  if (historia) await modal(page).locator('#hu-historia').fill(historia);
  for (const [i, c] of criterios.entries()) {
    if (i > 0) await modal(page).getByRole('button', { name: 'Agregar criterio' }).click();
    await modal(page).getByRole('textbox', { name: `Criterio ${i + 1}` }).fill(c);
  }
};

test.describe('M02 · Proyectos y requerimientos', () => {
  test('M02-01 · el admin crea un proyecto y se muestra su dirección /t/{slug} (API01)', async ({ page }) => {
    const nombre = `Portal ${unico()}`;
    await entrar(page, ADMIN.correo, '/proyectos');
    await page.getByRole('button', { name: 'Nuevo proyecto' }).click();
    await modal(page).locator('#p-nombre').fill(nombre);
    await modal(page).locator('#p-desc').fill('Proyecto creado desde la interfaz');
    await guardarModal(page, 'Crear proyecto');
    await expect(page.getByRole('status')).toContainText(`Proyecto ${nombre} creado en /t/portal-`);
    await expect(page.locator('.qf-project-card', { hasText: nombre })).toBeVisible();
  });

  test('M02-02 · crear un proyecto sin nombre marca el campo (UI01)', async ({ page }) => {
    await entrar(page, ADMIN.correo, '/proyectos');
    await page.getByRole('button', { name: 'Nuevo proyecto' }).click();
    await guardarModal(page, 'Crear proyecto');
    await expect(modal(page).locator('#p-nombre')).toHaveClass(/is-invalid/);
    await expect(modal(page).getByRole('alert')).toContainText('Revisa los campos marcados');
  });

  test('M02-03 · dos proyectos con el mismo nombre reciben slugs distintos', async ({ page }) => {
    const nombre = `Gemelo ${unico()}`;
    const a = await escenario({ nombre, version: false, qa: false });
    const b = await escenario({ nombre, version: false, qa: false });
    expect(b.slug).toBe(`${a.slug}-2`);
    await entrar(page, ADMIN.correo, '/proyectos');
    await expect(page.getByText(`/t/${a.slug}`, { exact: true })).toBeVisible();
    await expect(page.getByText(`/t/${b.slug}`, { exact: true })).toBeVisible();
  });

  test('M02-04 · editar el proyecto persiste tras recargar y el slug no cambia (API03)', async ({ page }) => {
    const e = await escenario({ version: false, qa: false });
    await abrirHistorias(page, e);
    await page.getByRole('button', { name: 'Editar' }).first().click();
    await modal(page).locator('#ep-nombre').fill(`${e.proyecto.nombre} editado`);
    await modal(page).locator('#ep-desc').fill('Descripción nueva');
    await guardarModal(page, 'Guardar');
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`${e.proyecto.nombre} editado`);
    await expect(page.getByText('Descripción nueva')).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/t/${e.slug}/proyecto$`));
  });

  test('M02-05 · el admin elimina un proyecto vacío (API04)', async ({ page }) => {
    const e = await escenario({ version: false, qa: false });
    await entrar(page, ADMIN.correo, `/t/${e.slug}/proyecto`);
    aceptarConfirm(page);
    await page.getByRole('button', { name: 'Eliminar' }).click();
    await expect(page).toHaveURL(/\/proyectos$/);
    await expect(page.locator('.qf-project-card', { hasText: e.proyecto.nombre })).toHaveCount(0);
  });

  test('M02-06 · un proyecto con historias no se elimina: mensaje 409 (API10, RF02)', async ({ page }) => {
    const e = await escenario();
    await crearHu(e);
    await entrar(page, ADMIN.correo, `/t/${e.slug}/proyecto`);
    aceptarConfirm(page);
    await page.getByRole('button', { name: 'Eliminar' }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/t/${e.slug}/proyecto$`));
  });

  test('M02-07 · el admin del proyecto crea una versión con fecha objetivo', async ({ page }) => {
    const e = await escenario({ version: false, qa: false });
    await abrirHistorias(page, e);
    await page.getByRole('tab', { name: /Versiones/ }).click();
    await page.getByRole('button', { name: 'Nueva versión' }).click();
    await modal(page).locator('#v-nombre').fill('v2.0');
    await modal(page).locator('#v-estado').selectOption('en_pruebas');
    await modal(page).locator('#v-fecha').fill('2026-12-28');
    await guardarModal(page, 'Guardar');
    await expect(page.getByRole('status')).toContainText('Versión v2.0 guardada');
    const tarjeta = page.locator('.qf-card', { hasText: 'v2.0' });
    await expect(tarjeta).toContainText('En pruebas');
    await expect(tarjeta.getByRole('link', { name: /Quality Gate/ })).toBeVisible();
  });

  test('M02-08 · HU sin criterios: el auditor reporta el hallazgo AUD01 (AUT01, RF03)', async ({ page }) => {
    const e = await escenario();
    await abrirHistorias(page, e);
    await nuevaHistoria(page, { titulo: 'Exportar reporte' });
    await guardarModal(page, 'Guardar y auditar');
    const panel = modal(page);
    await expect(panel.locator('.modal-title')).toContainText('Exportar reporte');
    await expect(panel.getByText('AUD01')).toBeVisible();
    await expect(panel).toContainText('no tiene criterios de aceptación');
    await expect(panel.locator('.qf-pill', { hasText: 'Errores' })).toBeVisible();
  });

  test('M02-09 · HU con título muy corto: 400, campo marcado y no se crea (API05, UI01)', async ({ page }) => {
    const e = await escenario();
    await abrirHistorias(page, e);
    await nuevaHistoria(page, { titulo: 'Ab' });
    await guardarModal(page, 'Guardar y auditar');
    await expect(modal(page).locator('#hu-titulo')).toHaveClass(/is-invalid/);
    await expect(modal(page).getByRole('alert')).toContainText('Revisa los campos marcados');
    expect(await e.api.get(`${e.T}/requerimientos`)).toHaveLength(0);
  });

  test('M02-10 · HU bien escrita: sin hallazgos y el QA la marca como revisada (RF03)', async ({ page }) => {
    const e = await escenario();
    const hu = await crearHu(e);
    await abrirHistorias(page, e, e.qa.correo);
    await page.getByRole('row', { name: new RegExp(hu.codigo) }).locator('td.qf-click').click();
    const panel = modal(page);
    await expect(panel).toContainText('La historia cumple todas las reglas.');
    await panel.getByRole('textbox', { name: 'Comentario' }).fill('Lista para diseñar casos');
    await panel.getByRole('button', { name: 'Marcar como revisada' }).click();
    await expect(panel).toContainText(`Revisada por ${e.qa.nombre}`);
    await expect(panel).toContainText('Lista para diseñar casos');
  });

  test('M02-11 · un criterio con un término ambiguo genera la advertencia AUD06', async ({ page }) => {
    const e = await escenario();
    await abrirHistorias(page, e);
    await nuevaHistoria(page, {
      titulo: 'Buscar productos',
      historia: 'Como cliente quiero buscar productos para comprarlos',
      criterios: ['Dado un catálogo cuando busco entonces la respuesta es rápida'],
    });
    await modal(page).locator('#hu-prio').selectOption('media');
    await modal(page).locator('#hu-version').selectOption({ label: 'v1.0' });
    await guardarModal(page, 'Guardar y auditar');
    const panel = modal(page);
    await expect(panel.getByText('AUD06')).toBeVisible();
    await expect(panel).toContainText('"rápida" es ambiguo');
    await expect(panel.locator('.qf-pill', { hasText: 'Advertencias' })).toBeVisible();
  });

  test('M02-13 · al editar se puede quitar la prioridad de una HU y la fecha objetivo de una versión', async ({ page }) => {
    const e = await escenario({ version: false });
    const v = await e.api.post(`${e.T}/versiones`, { nombre: 'v3.0', estado: 'planificada', fechaObjetivo: '2026-12-28' });
    const hu = await crearHu(e, { versionId: v.id });
    await abrirHistorias(page, e);
    await page.getByRole('button', { name: `Editar ${hu.codigo}` }).click();
    await modal(page).locator('#hu-prio').selectOption('');
    await guardarModal(page, 'Guardar y auditar');
    await expect(modal(page).getByText('AUD08')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByRole('tab', { name: /Versiones/ }).click();
    await page.getByRole('button', { name: 'Editar v3.0' }).click();
    await modal(page).locator('#v-fecha').fill('');
    await guardarModal(page, 'Guardar');
    await expect(page.locator('.qf-card', { hasText: 'v3.0' })).toContainText('Objetivo: —');
    expect((await e.api.get(`${e.T}/requerimientos`))[0]).not.toHaveProperty('prioridad');
  });

  test('M02-12 · una HU con casos no se elimina (RF02) y el QA no ve el botón de borrar', async ({ page }) => {
    const e = await escenario();
    const hu = await crearHu(e);
    await crearCaso(e, hu.id);
    await abrirHistorias(page, e);
    aceptarConfirm(page);
    await page.getByRole('button', { name: `Eliminar ${hu.codigo}` }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.getByRole('row', { name: new RegExp(hu.codigo) })).toBeVisible();
    await abrirHistorias(page, e, e.qa.correo);
    await expect(page.getByRole('button', { name: `Eliminar ${hu.codigo}` })).toHaveCount(0);
    await page.getByRole('tab', { name: /Versiones/ }).click();
    await expect(page.getByRole('button', { name: 'Nueva versión' })).toHaveCount(0);
  });
});
