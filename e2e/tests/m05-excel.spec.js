// M05 · Validación de datos: comparación de dos Excel por clave (RF06, AUT02)
import { expect, test } from '@playwright/test';
import { crearCaso, crearHu, escenario } from '../support/api.js';
import { CLIENTES_A, CLIENTES_B, xlsx } from '../support/excel.js';
import { entrar, modal } from '../support/ui.js';

const cargar = async (page, a, b) => {
  await page.locator('#f-a').setInputFiles(a);
  await page.locator('#f-b').setInputFiles(b);
  await page.getByRole('button', { name: 'Leer columnas' }).click();
};
const comparar = async (page, clave = 'id') => {
  await page.locator('#v-clave').selectOption(clave);
  await page.getByRole('button', { name: 'Comparar' }).click();
};
const pestana = (page, nombre) => page.getByRole('tab', { name: new RegExp(nombre) });

test.describe('M05 · Comparación Excel', () => {
  test.beforeEach(async ({ page }, info) => {
    info.e = await escenario();
    await entrar(page, info.e.qa.correo, `/t/${info.e.slug}/validaciones`);
  });

  test('M05-01 · detecta las claves duplicadas en cada archivo (AUT02, RF06)', async ({ page }) => {
    await cargar(page, await xlsx('clientes-a.xlsx', CLIENTES_A), await xlsx('clientes-b.xlsx', CLIENTES_B));
    await comparar(page);
    await expect(page.locator('.qf-pill', { hasText: 'Con diferencias' }).first()).toBeVisible();
    await pestana(page, 'Duplicados').click();
    await expect(pestana(page, 'Duplicados')).toContainText('2');
    const filas = page.locator('.qf-fade table tbody tr');
    await expect(filas.filter({ hasText: /^A\s*2/ })).toHaveCount(1);
    await expect(filas.filter({ hasText: /^B\s*5/ })).toHaveCount(1);
  });

  test('M05-02 · informa los registros que faltan en B y en A', async ({ page }) => {
    await cargar(page, await xlsx('a.xlsx', CLIENTES_A), await xlsx('b.xlsx', CLIENTES_B));
    await comparar(page);
    await pestana(page, 'Faltan en B').click();
    const tabla = page.locator('.qf-fade table tbody');
    await expect(tabla).toContainText('2');
    await expect(tabla).toContainText('4');
    await pestana(page, 'Faltan en A').click();
    await expect(page.locator('.qf-fade table tbody')).toContainText('5');
  });

  test('M05-03 · muestra cada diferencia por columna con el valor de A y de B', async ({ page }) => {
    await cargar(page, await xlsx('a.xlsx', CLIENTES_A), await xlsx('b.xlsx', CLIENTES_B));
    await comparar(page);
    const fila = page.locator('.qf-fade table tbody tr', { hasText: 'saldo' });
    await expect(fila).toHaveCount(1);
    await expect(fila).toContainText('1');
    await expect(fila.locator('td.text-danger')).toHaveText('100');
    await expect(fila.locator('td.text-success')).toHaveText('150');
  });

  test('M05-04 · dos archivos idénticos dan resultado "Iguales"', async ({ page }) => {
    const filas = [['codigo', 'valor'], ['A1', 10], ['A2', 20]];
    await cargar(page, await xlsx('a.xlsx', filas), await xlsx('b.xlsx', filas));
    await comparar(page, 'codigo');
    await expect(page.locator('.qf-pill', { hasText: 'Iguales' }).first()).toBeVisible();
    await expect(page.getByText('Sin diferencias en las columnas comparadas.')).toBeVisible();
  });

  test('M05-05 · archivos sin columnas en común: aviso y no se puede comparar', async ({ page }) => {
    await cargar(page, await xlsx('a.xlsx', [['id', 'x'], [1, 2]]), await xlsx('b.xlsx', [['codigo', 'y'], [1, 2]]));
    await expect(page.getByText('Los archivos no tienen columnas en común.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Comparar' })).toHaveCount(0);
  });

  test('M05-06 · un archivo que no es Excel muestra el error del servidor', async ({ page }) => {
    const falso = { name: 'notas.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from('esto no es un excel') };
    await cargar(page, falso, await xlsx('b.xlsx', CLIENTES_B));
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.locator('#v-clave')).toHaveCount(0);
  });

  test('M05-07 · un archivo de más de 2 MB se rechaza antes de enviarlo', async ({ page }) => {
    const grande = { name: 'grande.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.alloc(2 * 1024 * 1024 + 10, 1) };
    await page.locator('#f-a').setInputFiles(grande);
    await expect(page.getByRole('alert')).toContainText('grande.xlsx supera 2 MB');
    await expect(page.getByRole('button', { name: 'Leer columnas' })).toBeDisabled();
  });

  test('M05-08 · la validación queda en el historial y se puede volver a abrir (solo el resumen)', async ({ page }) => {
    await cargar(page, await xlsx('origen.xlsx', CLIENTES_A), await xlsx('destino.xlsx', CLIENTES_B));
    await comparar(page);
    const item = page.locator('.list-group-item', { hasText: 'origen.xlsx vs destino.xlsx' });
    await expect(item).toBeVisible();
    await page.reload();
    await page.locator('.list-group-item', { hasText: 'origen.xlsx vs destino.xlsx' }).click();
    const m = modal(page);
    await expect(m.locator('.modal-title')).toContainText(/Validación VAL-\d+/);
    await expect(m).toContainText('clave id');
    await expect(m.getByRole('tab', { name: /Duplicados/ })).toContainText('2');
  });

  test('M05-09 · las filas sin clave y las columnas que solo están en un archivo se informan', async ({ page }) => {
    await cargar(page, await xlsx('a.xlsx', CLIENTES_A), await xlsx('b.xlsx', CLIENTES_B));
    await comparar(page);
    await expect(page.getByText(/Columnas no comparadas/)).toContainText('segmento');
    await pestana(page, 'Sin clave').click();
    await expect(page.getByText(/Filas con la clave vacía · A: 7/)).toBeVisible();
  });

  test('M05-10 · la validación se puede asociar a un caso de prueba como evidencia', async ({ page }, info) => {
    const e = info.e;
    const caso = await crearCaso(e, (await crearHu(e)).id, { titulo: 'Migración de clientes' });
    await page.reload();
    await cargar(page, await xlsx('a.xlsx', CLIENTES_A), await xlsx('b.xlsx', CLIENTES_B));
    await page.locator('#v-caso').selectOption({ label: `${caso.codigo} · Migración de clientes` });
    await comparar(page);
    await expect(page.locator('.list-group-item').first()).toBeVisible();
    const [v] = await e.api.get(`${e.T}/validaciones`);
    expect(v.casoPruebaId).toBe(caso.id);
  });
});
