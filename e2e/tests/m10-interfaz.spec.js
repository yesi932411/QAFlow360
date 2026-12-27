// M10 · Mejoras de interfaz (inspiradas en Jira y ClickUp): panel lateral con dirección propia,
// filtros visibles, tablero Kanban de defectos, búsqueda Ctrl+K, creación en línea, menú
// colapsable, avisos con enlace y "Requiere tu atención" en el Dashboard.
import { expect, test } from '@playwright/test';
import { crearCaso, crearHu, escenario, flujo } from '../support/api.js';
import { avisoOk, entrar, modal } from '../support/ui.js';

const columna = (page, nombre) => page.getByRole('list', { name: 'Tablero de defectos por estado' }).getByRole('listitem', { name: nombre, exact: true });
const tarjeta = (page, codigo) => page.locator('.qf-tarjeta', { hasText: codigo });

test.describe('M10 · Interfaz', () => {
  test('M10-01 · el caso abre en un panel lateral con su dirección /casos/CP-n, que sobrevive a recargar', async ({ page }) => {
    const e = await escenario();
    const { caso } = await flujo(e);
    await entrar(page, e.qa.correo, `/t/${e.slug}/casos`);
    await page.getByRole('row', { name: new RegExp(caso.codigo) }).getByRole('button', { name: /Abrir/ }).click();
    await expect(page).toHaveURL(new RegExp(`/t/${e.slug}/casos/${caso.codigo}$`));
    const panel = page.locator('.modal.qf-panel');
    await expect(panel.locator('.modal-title')).toContainText(caso.codigo);
    await expect(panel.getByRole('button', { name: 'Copiar enlace' })).toBeVisible();
    await page.reload();
    await expect(page.locator('.modal.qf-panel .modal-title')).toContainText(caso.codigo);
    await expect(page.getByRole('navigation', { name: 'Ruta de navegación' })).toContainText(caso.codigo);
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(new RegExp(`/t/${e.slug}/casos$`));
  });

  test('M10-02 · los filtros activos se ven como chips y se quitan uno a uno o todos', async ({ page }) => {
    const e = await escenario();
    await flujo(e, { resultado: 'fallido', defecto: { severidad: 'critica' } });
    await entrar(page, e.qa.correo, `/t/${e.slug}/defectos`);
    await page.getByRole('combobox', { name: 'Severidad' }).selectOption('baja');
    await expect(page.locator('.qf-filtro-chip')).toHaveText(['Severidad: Baja']);
    await expect(page.getByText('Ningún defecto coincide con los filtros')).toBeVisible();
    await page.getByRole('button', { name: 'Quitar filtro Severidad: Baja' }).click();
    await expect(page.locator('.qf-filtro-chip')).toHaveCount(0);
    await expect(page.locator('table.qf-table tbody tr')).toHaveCount(1);
    await page.getByRole('combobox', { name: 'Estado' }).selectOption('abierto');
    await page.getByRole('combobox', { name: 'Severidad' }).selectOption('critica');
    await expect(page.locator('.qf-filtro-chip')).toHaveCount(2);
    await page.getByRole('button', { name: 'Limpiar filtros' }).click();
    await expect(page.locator('.qf-filtro-chip')).toHaveCount(0);
  });

  test('M10-03 · tablero: arrastrar un defecto a otra columna pide un comentario opcional y apaga las columnas no permitidas', async ({ page }) => {
    const e = await escenario();
    const { def } = await flujo(e, { resultado: 'fallido', defecto: { titulo: 'Total mal calculado' } });
    await entrar(page, e.qa.correo, `/t/${e.slug}/defectos?vista=tablero`);
    await expect(columna(page, 'Abierto')).toContainText(def.codigo);
    await expect(columna(page, 'Abierto').locator('.qf-columna-n')).toHaveText('1');

    const dt = await page.evaluateHandle(() => new DataTransfer());
    await tarjeta(page, def.codigo).dispatchEvent('dragstart', { dataTransfer: dt });
    // abierto → en progreso, resuelto o rechazado; cerrado no.
    await expect(columna(page, 'Cerrado')).toHaveClass(/is-bloqueada/);
    await expect(columna(page, 'Resuelto')).toHaveClass(/is-destino/);
    await columna(page, 'Resuelto').dispatchEvent('dragover', { dataTransfer: dt });
    await columna(page, 'Resuelto').dispatchEvent('drop', { dataTransfer: dt });

    const m = modal(page);
    await expect(m.locator('.modal-title')).toHaveText(`Mover ${def.codigo} a Resuelto`);
    await m.getByRole('textbox', { name: 'Comentario (opcional)' }).fill('Corregido en el build 42');
    await m.getByRole('button', { name: 'Mover a resuelto' }).click();
    await expect(avisoOk(page)).toContainText(`${def.codigo} pasó a resuelto.`);
    await expect(columna(page, 'Resuelto')).toContainText(def.codigo);
    await expect(columna(page, 'Cerrado')).not.toHaveClass(/is-bloqueada/);

    // El aviso trae el enlace al defecto, que abre su panel con el comentario en el historial.
    await avisoOk(page).getByRole('link', { name: `Ver ${def.codigo}` }).click();
    await expect(page).toHaveURL(new RegExp(`/defectos/${def.codigo}\\?vista=tablero$|/defectos/${def.codigo}$`));
    await expect(page.locator('.modal.qf-panel .qf-timeline')).toContainText('Corregido en el build 42');
  });

  test('M10-04 · tablero sin mouse: "Mover a…" ofrece solo los estados permitidos; cerrar un resuelto ofrece la reprueba', async ({ page }) => {
    const e = await escenario();
    const { def } = await flujo(e, { resultado: 'fallido', defecto: {} });
    await e.api.patch(`${e.T}/defectos/${def.id}`, { estado: 'resuelto' });
    await entrar(page, e.qa.correo, `/t/${e.slug}/defectos?vista=tablero`);
    const mover = page.getByRole('combobox', { name: `Mover ${def.codigo} a` });
    await expect(mover.locator('option')).toHaveText(['Mover a…', 'Cerrado', 'Abierto']);
    await mover.selectOption('cerrado');
    const m = modal(page);
    await expect(m.getByRole('button', { name: 'Registrar reprueba' })).toBeVisible();
    await m.getByRole('button', { name: 'Cerrar sin reprueba' }).click();
    await expect(avisoOk(page)).toContainText(`${def.codigo} pasó a cerrado.`);
    await expect(columna(page, 'Cerrado')).toContainText(def.codigo);

    // Rechazar pide confirmación explícita en el diálogo.
    await page.getByRole('combobox', { name: `Mover ${def.codigo} a` }).selectOption('abierto');
    await modal(page).getByRole('button', { name: 'Mover a abierto' }).click();
    await expect(columna(page, 'Abierto')).toContainText(def.codigo);
    await page.getByRole('combobox', { name: `Mover ${def.codigo} a` }).selectOption('rechazado');
    await expect(modal(page).locator('.alert-warning')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(columna(page, 'Abierto')).toContainText(def.codigo);
  });

  test('M10-05 · el tablero no desborda la página en móvil (las columnas se desplazan dentro)', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const e = await escenario();
    await flujo(e, { resultado: 'fallido', defecto: {} });
    await entrar(page, e.qa.correo, `/t/${e.slug}/defectos?vista=tablero`);
    await expect(page.locator('.qf-columna')).toHaveCount(5);
    const ancho = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(ancho).toBeLessThanOrEqual(375);
  });

  test('M10-06 · Ctrl+K busca casos, defectos e historias del proyecto y navega a ellos', async ({ page }) => {
    const e = await escenario();
    const { hu, caso, def } = await flujo(e, { resultado: 'fallido', defecto: { titulo: 'Botón pagar no responde' } });
    await entrar(page, e.qa.correo, `/t/${e.slug}`);

    await page.keyboard.press('Control+k');
    const buscar = page.getByRole('combobox', { name: 'Buscar' });
    await buscar.fill('boton pagar');
    await expect(page.getByRole('option', { name: new RegExp(def.codigo) })).toBeVisible();
    await buscar.press('Enter');
    await expect(page).toHaveURL(new RegExp(`/defectos/${def.codigo}$`));
    await expect(page.locator('.modal.qf-panel .modal-title')).toContainText('Botón pagar no responde');
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: 'Buscar (Ctrl+K)' }).click();
    await page.getByRole('combobox', { name: 'Buscar' }).fill(caso.codigo);
    await page.getByRole('option', { name: new RegExp(caso.codigo) }).click();
    await expect(page).toHaveURL(new RegExp(`/casos/${caso.codigo}$`));
    await page.keyboard.press('Escape');

    await page.keyboard.press('Control+k');
    await page.getByRole('combobox', { name: 'Buscar' }).fill(hu.codigo);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`/t/${e.slug}/proyecto`));
    await expect(modal(page).locator('.modal-title')).toContainText(hu.codigo);
  });

  test('M10-07 · Ctrl+K "Nueva historia de usuario" abre el formulario; Esc cierra la búsqueda', async ({ page }) => {
    const e = await escenario();
    await entrar(page, e.lider.correo, `/t/${e.slug}/casos`);
    await page.keyboard.press('Control+k');
    await expect(page.getByRole('dialog', { name: 'Búsqueda rápida' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Búsqueda rápida' })).toHaveCount(0);
    await page.keyboard.press('Control+k');
    await page.getByRole('combobox', { name: 'Buscar' }).fill('nueva historia');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`/t/${e.slug}/proyecto`));
    await expect(modal(page).locator('.modal-title')).toHaveText(/Nueva historia/);
  });

  test('M10-08 · "+ Nueva historia" en línea la crea con el título (y la versión del filtro)', async ({ page }) => {
    const e = await escenario();
    await entrar(page, e.lider.correo, `/t/${e.slug}/proyecto`);
    await page.getByRole('combobox', { name: 'Filtrar por versión' }).selectOption({ label: 'v1.0' });
    await expect(page.locator('.qf-filtro-chip')).toHaveText(['Versión: v1.0']);
    const linea = page.getByRole('textbox', { name: 'Nueva historia' });
    await linea.fill('ab');
    await linea.press('Enter');
    await expect(page.getByText('El título debe tener entre 3 y 150 caracteres.')).toBeVisible();
    await linea.fill('Pago con tarjeta');
    await linea.press('Enter');
    await expect(avisoOk(page)).toContainText(/HU-\d+ creada/);
    const fila = page.getByRole('row', { name: /Pago con tarjeta/ });
    await expect(fila).toContainText('v1.0');
    await expect(linea).toHaveValue('');
    await avisoOk(page).getByRole('link', { name: /Ver HU-\d+/ }).click();
    await expect(modal(page).locator('.modal-title')).toContainText('Pago con tarjeta');
  });

  test('M10-09 · "+ Nuevo caso" en línea abre el formulario con el título y la historia del filtro', async ({ page }) => {
    const e = await escenario();
    await crearHu(e, { titulo: 'Inicio de sesión' });
    const hu2 = await crearHu(e, { titulo: 'Carrito de compras' });
    await crearCaso(e, hu2.id);
    await entrar(page, e.lider.correo, `/t/${e.slug}/casos`);
    await page.getByRole('combobox', { name: 'Filtrar por historia' }).selectOption(hu2.id);
    await page.getByRole('textbox', { name: 'Nuevo caso' }).fill('Vaciar el carrito');
    await page.keyboard.press('Enter');
    const m = modal(page);
    await expect(m.locator('.modal-title')).toHaveText('Nuevo caso de prueba');
    await expect(m.locator('#c-titulo')).toHaveValue('Vaciar el carrito');
    await expect(m.locator('select').first()).toHaveValue(hu2.id);
  });

  test('M10-10 · el menú lateral se colapsa a íconos y lo recuerda al recargar', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 900 });
    const e = await escenario();
    await entrar(page, e.qa.correo, `/t/${e.slug}`);
    await page.getByRole('button', { name: 'Colapsar menú' }).click();
    await expect(page.locator('.qf-shell')).toHaveClass(/qf-colapsado/);
    await expect(page.locator('.qf-nav-text', { hasText: 'Defectos' })).toBeHidden();
    await page.reload();
    await expect(page.locator('.qf-shell')).toHaveClass(/qf-colapsado/);
    // Sin texto, el enlace conserva su nombre accesible (y el título al pasar el mouse).
    await expect(page.getByRole('complementary', { name: 'Menú principal' }).getByRole('link', { name: 'Defectos' })).toBeVisible();
    await page.getByRole('button', { name: 'Expandir menú' }).click();
    await expect(page.locator('.qf-shell')).not.toHaveClass(/qf-colapsado/);
  });

  test('M10-11 · el Dashboard muestra "Requiere tu atención" con enlace a cada pendiente', async ({ page }) => {
    const e = await escenario();
    const { def } = await flujo(e, { resultado: 'fallido', defecto: { titulo: 'Caída al pagar', severidad: 'critica' } });
    const huSola = await crearHu(e, { titulo: 'Historia sin casos' });
    await entrar(page, e.lider.correo, `/t/${e.slug}`);
    const bloque = page.getByRole('region', { name: 'Requiere tu atención' });
    await expect(bloque.getByTestId('atencion-criticos')).toContainText(def.codigo);
    await expect(bloque.getByTestId('atencion-sin-casos')).toContainText(huSola.codigo);
    await bloque.getByRole('link', { name: new RegExp(def.codigo) }).click();
    await expect(page).toHaveURL(new RegExp(`/defectos/${def.codigo}$`));
  });
});
