// Multi-tenant (ADR-004) y diseño adaptable (UI02)
import { expect, test } from '@playwright/test';
import { admin, ADMIN, escenario, flujo, PASSWORD, unico } from '../support/api.js';
import { entrar, loginUI, modal, sinDesborde, avisoOk, selectsLegibles } from '../support/ui.js';

test.describe('Proyectos (tenants) por usuario', () => {
  test('TEN-01 · con dos proyectos se elige en /elegir y se entra al elegido', async ({ page }) => {
    const p1 = await escenario({ qa: false, version: false });
    const p2 = await escenario({ qa: false, version: false });
    await p2.api.post(`${p2.T}/miembros`, { correo: p1.lider.correo, rol: 'qa' });
    await loginUI(page, p1.lider.correo);
    await expect(page).toHaveURL(/\/elegir$/);
    await expect(page.locator('.qf-project-card')).toHaveCount(2);
    await page.locator('.qf-project-card', { hasText: p2.proyecto.nombre }).click();
    await expect(page).toHaveURL(new RegExp(`/t/${p2.slug}$`));
  });

  test('TEN-02 · sin proyectos se muestra un aviso en lugar de la lista', async ({ page }) => {
    const id = unico();
    const a = await admin();
    await a.post('/usuarios', { nombre: `Sin Proyecto ${id}`, correo: `solo-${id}@e2e.test`, password: PASSWORD, rol: 'qa' });
    await loginUI(page, `solo-${id}@e2e.test`);
    await expect(page.getByText('Aún no perteneces a ningún proyecto')).toBeVisible();
  });

  test('TEN-03 · el selector de la barra cambia de proyecto conservando el módulo', async ({ page }) => {
    const p1 = await escenario({ version: false });
    const p2 = await escenario({ version: false, qa: false });
    await p2.api.post(`${p2.T}/miembros`, { correo: p1.qa.correo, rol: 'qa' });
    await entrar(page, p1.qa.correo, `/t/${p1.slug}/defectos`);
    await page.locator('.qf-topbar select').selectOption({ label: p2.proyecto.nombre });
    await expect(page).toHaveURL(new RegExp(`/t/${p2.slug}/defectos$`));
    await expect(page.getByRole('heading', { level: 1, name: 'Defectos' })).toBeVisible();
  });

  test('TEN-04 · la URL de un proyecto ajeno muestra un aviso y no sus datos', async ({ page }) => {
    const mio = await escenario({ version: false });
    const ajeno = await escenario({ version: false, qa: false });
    await entrar(page, mio.qa.correo, `/t/${ajeno.slug}/casos`);
    await expect(page.getByText('El proyecto no existe o no eres miembro.')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: 'Casos y ejecuciones' })).toHaveCount(0);
  });

  test('TEN-05 · el admin de plataforma no entra a los módulos de calidad: solo gestiona Miembros y Roles', async ({ page }) => {
    const e = await escenario({ version: false });
    await entrar(page, ADMIN.correo, `/t/${e.slug}/casos`);
    await expect(page).toHaveURL(new RegExp(`/t/${e.slug}/proyecto$`));
    await expect(page.getByRole('tab')).toHaveText([/Miembros/, /Roles/]);
    await expect(page.locator('.qf-sidebar').getByRole('link', { name: 'Casos y ejecuciones' })).toHaveCount(0);
  });

  test('TEN-06 · el admin de plataforma no puede ser miembro de un proyecto', async ({ page }) => {
    const e = await escenario({ version: false });
    await entrar(page, ADMIN.correo, `/t/${e.slug}/proyecto`);
    await page.getByRole('button', { name: 'Agregar miembro' }).click();
    await modal(page).locator('#m-correo').fill(ADMIN.correo);
    await modal(page).getByRole('button', { name: 'Agregar' }).click();
    await expect(modal(page).locator('#m-correo')).toHaveClass(/is-invalid/);
    await expect(modal(page).locator('#m-crear')).not.toBeChecked();
  });

  test('TEN-07 · agregar a alguien sin cuenta pide nombre y contraseña y la crea', async ({ page }) => {
    const e = await escenario({ version: false, qa: false });
    const correo = `${unico('nuevo')}@e2e.test`;
    await entrar(page, e.lider.correo, `/t/${e.slug}/proyecto`);
    await page.getByRole('tab', { name: /Miembros/ }).click();
    await page.getByRole('button', { name: 'Agregar miembro' }).click();
    const m = modal(page);
    await m.locator('#m-correo').fill(correo);
    await m.getByRole('button', { name: 'Agregar' }).click();
    await expect(m.locator('#m-crear')).toBeChecked();
    await expect(m.locator('.alert-info')).toContainText('aún no tiene cuenta');
    await m.locator('#m-nombre').fill('Nueva Persona');
    await m.locator('#m-pass').fill(PASSWORD);
    await m.getByRole('button', { name: 'Crear cuenta y agregar' }).click();
    await expect(avisoOk(page)).toContainText(`Cuenta creada para ${correo}`);
    await expect(page.getByRole('row', { name: /Nueva Persona/ })).toBeVisible();
  });
});

// UI02 · Tres tamaños de pantalla sin desbordamiento horizontal.
const TAMANOS = { escritorio: { width: 1440, height: 900 }, tableta: { width: 768, height: 1024 }, movil: { width: 375, height: 812 } };
const RUTAS = ['', '/proyecto', '/casos', '/defectos', '/validaciones', '/trazabilidad'];

test.describe('UI02 · Diseño adaptable', () => {
  for (const [nombre, viewport] of Object.entries(TAMANOS)) {
    test(`UI02 · ${nombre} (${viewport.width}×${viewport.height}): ninguna pantalla se desborda`, async ({ page }, info) => {
      // Nombre largo: el selector de proyecto de la barra debe mostrarlo sin que la flecha lo tape.
      const e = await escenario({ nombre: `Proyecto con un nombre bastante largo para la barra ${Date.now().toString(36)}-2` });
      await flujo(e, { resultado: 'fallido', defecto: { titulo: 'Un título de defecto bastante largo para probar el ajuste en pantallas pequeñas', severidad: 'alta' } });
      await page.setViewportSize(viewport);
      await page.goto('/login');
      await sinDesborde(page);
      await entrar(page, e.lider.correo, `/t/${e.slug}`);
      for (const r of RUTAS) {
        await page.goto(`/t/${e.slug}${r}`);
        await page.waitForLoadState('networkidle');
        await expect(page.locator('main h1').first()).toBeVisible();
        await sinDesborde(page);
        await selectsLegibles(page);
        await page.screenshot({ path: info.outputPath(`${nombre}${r.replace('/', '-') || '-tablero'}.png`), fullPage: true });
      }
      await entrar(page, ADMIN.correo, '/usuarios');
      await sinDesborde(page);
    });
  }
});
