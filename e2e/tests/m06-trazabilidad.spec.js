// M06 · Trazabilidad e indicadores (RF07, RF08, AUT03, AUT04)
import { expect, test } from '@playwright/test';
import { admin, ADMIN, crearCaso, crearHu, ejecutar, escenario, flujo, unico } from '../support/api.js';
import { entrar } from '../support/ui.js';

const gate = async (page, e, version = e.version) => {
  await entrar(page, e.qa.correo, `/t/${e.slug}/trazabilidad`);
  await page.getByRole('combobox', { name: 'Versión' }).selectOption({ label: `Versión ${version.nombre}` });
  const g = page.locator('.qf-gate');
  await expect(g).toBeVisible();
  return g;
};

test.describe('M06 · Trazabilidad, Quality Gate y tableros', () => {
  test('M06-01 · la matriz muestra las HU sin casos con su aviso (RF07)', async ({ page }) => {
    const e = await escenario();
    const hu = await crearHu(e, { titulo: 'Recuperar contraseña' });
    await entrar(page, e.qa.correo, `/t/${e.slug}/trazabilidad`);
    const fila = page.locator('table.qf-matrix tbody tr', { hasText: hu.codigo });
    await expect(fila).toContainText('Sin casos');
    await expect(fila.getByRole('link', { name: 'Crea un caso de prueba' })).toBeVisible();
    await expect(page.locator('.qf-stat', { hasText: 'Historias sin casos' })).toContainText('1');
  });

  test('M06-02 · la matriz relaciona HU → caso → última ejecución → defecto (RF07)', async ({ page }) => {
    const e = await escenario();
    const { hu, caso, ej, def } = await flujo(e, { resultado: 'fallido', defecto: { severidad: 'alta' } });
    await entrar(page, e.qa.correo, `/t/${e.slug}/trazabilidad`);
    const fila = page.locator('table.qf-matrix tbody tr', { hasText: caso.codigo });
    await expect(fila).toContainText(hu.codigo);
    await expect(fila).toContainText('Fallido');
    await expect(fila).toContainText(ej.codigo);
    await expect(fila.getByRole('link', { name: new RegExp(def.codigo) })).toContainText('Abierto');
  });

  test('M06-03 · una versión sin pruebas queda Pendiente (AUT04, RF08)', async ({ page }) => {
    const e = await escenario();
    const g = await gate(page, e);
    await expect(g).toContainText('Pendiente');
    await expect(g).toContainText('no tiene ejecuciones registradas');
    await expect(page.getByText('N/A').first()).toBeVisible();
  });

  test('M06-04 · un defecto crítico abierto bloquea la versión (AUT03, RF08)', async ({ page }) => {
    const e = await escenario();
    await flujo(e, { resultado: 'fallido', defecto: { severidad: 'critica' } });
    const g = await gate(page, e);
    await expect(g).toContainText('Bloqueada');
    await expect(g).toContainText('1 defecto(s) crítico(s) abierto(s)');
  });

  test('M06-05 · un defecto alto abierto deja la versión en "Requiere revisión" (RF08)', async ({ page }) => {
    const e = await escenario();
    const { caso, def } = await flujo(e, { resultado: 'fallido', defecto: { severidad: 'alta' } });
    // La reprueba aprobada deja el éxito en 100 %: solo queda el defecto alto abierto.
    await ejecutar(e, caso.id, 'aprobado');
    expect((await e.api.get(`${e.T}/defectos/${def.id}`)).estado).toBe('abierto');
    const g = await gate(page, e);
    await expect(g).toContainText('Requiere revisión');
    await expect(g).toContainText('1 defecto(s) de severidad alta abierto(s)');
  });

  test('M06-06 · cobertura por debajo del 90 % pide revisión (RF08)', async ({ page }) => {
    const e = await escenario();
    await flujo(e, { resultado: 'aprobado' });
    await crearHu(e, { titulo: 'Historia sin cubrir' });
    const g = await gate(page, e);
    await expect(g).toContainText('Requiere revisión');
    await expect(g).toContainText('Cobertura 50 % por debajo del umbral de 90 %');
  });

  test('M06-07 · todo aprobado y sin defectos: "Candidata a liberar" con la nota de decisión humana (RF08)', async ({ page }) => {
    const e = await escenario();
    await flujo(e, { resultado: 'aprobado' });
    const g = await gate(page, e);
    await expect(g).toContainText('Candidata a liberar');
    await expect(g).toContainText('la decisión final de liberar es humana');
    await expect(page.getByText('100 %').first()).toBeVisible();
  });

  test('M06-08 · el tablero del proyecto refleja los datos guardados (RF07)', async ({ page }) => {
    const e = await escenario();
    const hu = await crearHu(e);
    const c1 = await crearCaso(e, hu.id);
    const c2 = await crearCaso(e, hu.id, { titulo: 'Segundo caso' });
    await ejecutar(e, c1.id, 'aprobado');
    await ejecutar(e, c2.id, 'fallido');
    await entrar(page, e.qa.correo, `/t/${e.slug}`);
    const kpi = (nombre) => page.locator('.qf-stat', { hasText: nombre }).first();
    await expect(kpi('Cobertura')).toContainText('100 %');
    await expect(kpi('Avance')).toContainText('100 %');
    await expect(kpi('Éxito')).toContainText('50 %');
    await expect(page.locator('.qf-gate')).toContainText('Requiere revisión');
  });

  test('M06-09 · el tablero de plataforma cuenta los proyectos y avisa de los que no tienen admin', async ({ page }) => {
    const a = await admin();
    await a.post('/proyectos', { nombre: `Huérfano ${unico()}` });
    const { totales } = await a.get('/plataforma/resumen');
    await entrar(page, ADMIN.correo, '/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Hola, Administrador');
    // Otras pruebas crean proyectos en paralelo: el tablero muestra al menos los que había.
    const valor = Number(await page.locator('.qf-stat', { hasText: 'Proyectos' }).first().locator('.qf-stat-value').textContent());
    expect(valor).toBeGreaterThanOrEqual(totales.proyectos);
    await expect(page.locator('.alert-warning')).toContainText(/sin administrador/);
  });

  test('M06-10 · el enlace del Quality Gate abre la matriz filtrada por versión (deep link)', async ({ page }) => {
    const e = await escenario();
    await flujo(e, { resultado: 'aprobado' });
    await entrar(page, e.lider.correo, `/t/${e.slug}/proyecto`);
    await page.getByRole('tab', { name: /Versiones/ }).click();
    await page.getByRole('link', { name: /Quality Gate/ }).click();
    await expect(page).toHaveURL(new RegExp(`/t/${e.slug}/trazabilidad\\?versionId=${e.version.id}`));
    await expect(page.locator('.qf-gate')).toContainText('Candidata a liberar');
    await page.reload();
    await expect(page.locator('.qf-gate')).toContainText('Candidata a liberar');
  });
});
