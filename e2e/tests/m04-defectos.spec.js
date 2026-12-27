// M04 · Gestión de defectos (RF05)
import { expect, test } from '@playwright/test';
import { crearCaso, crearDefecto, crearHu, ejecutar, escenario, flujo } from '../support/api.js';
import { entrar, guardarModal, modal, avisoOk } from '../support/ui.js';

const abrirDefecto = async (page, e, def) => {
  await entrar(page, e.qa.correo, `/t/${e.slug}/defectos`);
  await page.getByRole('row', { name: new RegExp(def.codigo) }).click();
  await expect(modal(page).locator('.modal-title')).toContainText(def.codigo);
  return modal(page);
};
const estado = (m, nombre) => m.locator('.d-flex.flex-wrap.gap-2.mb-3').getByRole('button', { name: nombre, exact: true });

test.describe('M04 · Defectos', () => {
  test('M04-01 · registrar un defecto desde la ejecución fallida con severidad y prioridad (RF05)', async ({ page }) => {
    const e = await escenario();
    const caso = await crearCaso(e, (await crearHu(e)).id);
    const ej = await ejecutar(e, caso.id, 'fallido', { observaciones: 'El botón no responde' });
    await entrar(page, e.qa.correo, `/t/${e.slug}/casos`);
    await page.getByRole('row', { name: new RegExp(caso.codigo) }).getByRole('button', { name: /Abrir/ }).click();
    await modal(page).getByText(ej.codigo, { exact: true }).click();
    await modal(page).getByRole('button', { name: 'Registrar defecto' }).click();
    const m = modal(page);
    await m.locator('#d-sev').selectOption('alta');
    await m.locator('#d-prio').selectOption('alta');
    await guardarModal(page, 'Registrar defecto');
    await expect(avisoOk(page)).toContainText(/Defecto DEF-\d+ registrado/);
    await entrar(page, e.qa.correo, `/t/${e.slug}/defectos`);
    const fila = page.getByRole('row', { name: new RegExp(`Falla en ${caso.codigo}`) });
    await expect(fila).toContainText('Alta');
    await expect(fila).toContainText('Abierto');
    await expect(fila).toContainText('v1.0');
  });

  test('M04-02 · un defecto sin título no se registra (UI01)', async ({ page }) => {
    const e = await escenario();
    const caso = await crearCaso(e, (await crearHu(e)).id);
    await entrar(page, e.qa.correo, `/t/${e.slug}/casos`);
    await page.getByRole('row', { name: new RegExp(caso.codigo) }).getByRole('button', { name: /Abrir/ }).click();
    await modal(page).getByRole('button', { name: 'Ejecutar' }).click();
    await modal(page).getByRole('button', { name: 'Fallido', exact: true }).click();
    await modal(page).getByRole('button', { name: 'Registrar ejecución' }).click();
    await modal(page).locator('#d-titulo').fill('');
    await guardarModal(page, 'Registrar defecto');
    await expect(modal(page).locator('#d-titulo')).toHaveClass(/is-invalid/);
  });

  test('M04-03 · flujo abierto → en progreso → resuelto queda en el historial', async ({ page }) => {
    const e = await escenario();
    const { def } = await flujo(e, { resultado: 'fallido', defecto: { severidad: 'media' } });
    const m = await abrirDefecto(page, e, def);
    await m.getByRole('textbox', { name: 'Comentario del cambio' }).fill('Lo tomo yo');
    await estado(m, 'En progreso').click();
    await expect(m.locator('.qf-pill', { hasText: 'En progreso' }).first()).toBeVisible();
    await estado(m, 'Resuelto').click();
    await expect(m.getByText(/Pendiente de reprueba del caso/)).toBeVisible();
    const historial = m.locator('.qf-timeline li');
    await expect(historial).toHaveCount(3);
    await expect(historial.nth(1)).toContainText('Abierto → En progreso');
    await expect(historial.nth(1)).toContainText('Lo tomo yo');
    await expect(historial.first()).toContainText('En progreso → Resuelto');
  });

  test('M04-04 · "Solo comentar" agrega una nota sin cambiar el estado', async ({ page }) => {
    const e = await escenario();
    const { def } = await flujo(e, { resultado: 'fallido', defecto: {} });
    const m = await abrirDefecto(page, e, def);
    // Sin texto: la validación del navegador marca el campo y no envía nada.
    await m.getByRole('button', { name: 'Solo comentar' }).click();
    await expect(m.getByRole('textbox', { name: 'Comentario del cambio' })).toHaveClass(/is-invalid/);
    await expect(m.getByText('Escribe el comentario.')).toBeVisible();
    await m.getByRole('textbox', { name: 'Comentario del cambio' }).fill('Se reproduce en Firefox');
    await m.getByRole('button', { name: 'Solo comentar' }).click();
    await expect(m.locator('.qf-timeline li').first()).toContainText('Comentario');
    await expect(m.locator('.qf-timeline li').first()).toContainText('Se reproduce en Firefox');
    await expect(m.locator('.qf-pill', { hasText: 'Abierto' }).first()).toBeVisible();
  });

  test('M04-05 · cambiar la severidad y la prioridad de un defecto (se guardan al elegir)', async ({ page }) => {
    const e = await escenario();
    const { def } = await flujo(e, { resultado: 'fallido', defecto: { severidad: 'baja', prioridad: 'baja' } });
    const m = await abrirDefecto(page, e, def);
    await m.locator('#dd-sev').selectOption('critica');
    await expect(avisoOk(page)).toContainText(`Severidad de ${def.codigo}: crítica.`);
    await m.locator('#dd-prio').selectOption('alta');
    await expect(avisoOk(page)).toContainText(`Prioridad de ${def.codigo}: alta.`);
    await expect(m.locator('.qf-pill', { hasText: 'Crítica' })).toBeVisible();
    await expect(m.getByText('Prioridad alta')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.qf-stat', { hasText: 'Críticos abiertos' })).toContainText('1');
  });

  test('M04-06 · la reprueba aprobada cierra sola el defecto resuelto (RF05)', async ({ page }) => {
    const e = await escenario();
    const { caso, def } = await flujo(e, { resultado: 'fallido', defecto: {} });
    await e.api.patch(`${e.T}/defectos/${def.id}`, { estado: 'resuelto' });
    await entrar(page, e.qa.correo, `/t/${e.slug}/casos`);
    await page.getByRole('row', { name: new RegExp(caso.codigo) }).getByRole('button', { name: /Abrir/ }).click();
    await modal(page).getByRole('button', { name: 'Ejecutar' }).click();
    await modal(page).getByRole('button', { name: 'Registrar ejecución' }).click();
    await expect(avisoOk(page)).toContainText(`Se cerraron automáticamente: ${def.codigo}`);
    await entrar(page, e.qa.correo, `/t/${e.slug}/defectos`);
    await expect(page.getByRole('row', { name: new RegExp(def.codigo) })).toContainText('Cerrado');
  });

  test('M04-07 · solo se ofrecen las transiciones permitidas (cerrado → solo reabrir)', async ({ page }) => {
    const e = await escenario();
    const { def } = await flujo(e, { resultado: 'fallido', defecto: {} });
    await e.api.patch(`${e.T}/defectos/${def.id}`, { estado: 'resuelto' });
    await e.api.patch(`${e.T}/defectos/${def.id}`, { estado: 'cerrado' });
    const m = await abrirDefecto(page, e, def);
    const botones = m.locator('.d-flex.flex-wrap.gap-2.mb-3 button');
    await expect(botones).toHaveText([/Abierto/, /Solo comentar/]);
  });

  test('M04-08 · filtrar defectos por estado y severidad', async ({ page }) => {
    const e = await escenario();
    const caso = await crearCaso(e, (await crearHu(e)).id);
    const ej = await ejecutar(e, caso.id, 'fallido');
    await crearDefecto(e, ej.id, { titulo: 'Defecto crítico', severidad: 'critica' });
    const baja = await crearDefecto(e, ej.id, { titulo: 'Defecto menor', severidad: 'baja' });
    await e.api.patch(`${e.T}/defectos/${baja.id}`, { estado: 'rechazado' });
    await entrar(page, e.qa.correo, `/t/${e.slug}/defectos`);
    const filas = page.locator('table.qf-table tbody tr');
    await expect(filas).toHaveCount(2);
    await page.getByRole('combobox', { name: 'Severidad' }).selectOption('critica');
    await expect(filas).toHaveCount(1);
    await expect(filas.first()).toContainText('Defecto crítico');
    await page.getByRole('combobox', { name: 'Severidad' }).selectOption('');
    await page.getByRole('combobox', { name: 'Estado' }).selectOption('rechazado');
    await expect(filas).toHaveCount(1);
    await expect(filas.first()).toContainText('Defecto menor');
  });

  test('M04-09 · el defecto tiene su dirección /defectos/DEF-n (desde la matriz) y se abre en un panel', async ({ page }) => {
    const e = await escenario();
    const { def } = await flujo(e, { resultado: 'fallido', defecto: { titulo: 'Botón pagar no responde' } });
    await entrar(page, e.qa.correo, `/t/${e.slug}/trazabilidad`);
    await page.getByRole('link', { name: new RegExp(def.codigo) }).click();
    await expect(page).toHaveURL(new RegExp(`/t/${e.slug}/defectos/${def.codigo}$`));
    await expect(page.locator('.modal.qf-panel .modal-title')).toContainText('Botón pagar no responde');
    await expect(page.getByRole('navigation', { name: 'Ruta de navegación' })).toContainText(def.codigo);
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(new RegExp(`/t/${e.slug}/defectos$`));
  });

  test('M04-10 · el detalle muestra el caso, la ejecución y quién lo reportó', async ({ page }) => {
    const e = await escenario();
    const { caso, ej, def } = await flujo(e, { resultado: 'fallido', defecto: { descripcion: 'Pasos: abrir y pagar' } });
    const m = await abrirDefecto(page, e, def);
    await expect(m).toContainText(`Caso ${caso.codigo}`);
    await expect(m).toContainText(`ejecución ${ej.codigo}`);
    await expect(m).toContainText(`reportado por ${e.lider.nombre}`);
    await expect(m).toContainText('Pasos: abrir y pagar');
  });
});
