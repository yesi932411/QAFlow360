// M01 · Administración y seguridad (RF01, UI01, API07, API08)
import { expect, test } from '@playwright/test';
import { ADMIN, admin, escenario, PASSWORD, unico } from '../support/api.js';
import { entrar, loginUI, confirmar, avisoOk } from '../support/ui.js';

test.describe('M01 · Administración y seguridad', () => {
  test('M01-01 · credenciales válidas: el admin de un solo proyecto entra directo a él (RF01)', async ({ page }) => {
    const e = await escenario();
    await loginUI(page, e.lider.correo);
    await expect(page).toHaveURL(new RegExp(`/t/${e.slug}$`));
    await expect(page.getByRole('heading', { level: 1 })).toContainText(e.lider.nombre.split(' ')[0]);
  });

  test('M01-02 · contraseña errada: se rechaza con un mensaje visible (RF01, UI01)', async ({ page }) => {
    await loginUI(page, ADMIN.correo, 'equivocada1');
    await expect(page.getByRole('alert')).toHaveText(/Correo o contraseña incorrectos/);
    await expect(page).toHaveURL(/\/login$/);
  });

  test('M01-03 · formulario de login vacío o con correo inválido: errores por campo sin llamar a la API (UI01)', async ({ page }) => {
    let llamadas = 0;
    page.on('request', (r) => { if (r.url().includes('/auth/login')) llamadas += 1; });
    await page.goto('/login');
    await page.getByRole('button', { name: /Entrar/ }).click();
    await expect(page.getByText('Ingresa tu correo.')).toBeVisible();
    await expect(page.getByText('Ingresa tu contraseña.')).toBeVisible();
    await page.locator('#correo').fill('no-es-un-correo');
    await page.getByRole('button', { name: /Entrar/ }).click();
    await expect(page.getByText('El correo no es válido.')).toBeVisible();
    expect(llamadas).toBe(0);
  });

  test('M01-04 · el botón del ojo muestra y oculta la contraseña', async ({ page }) => {
    await page.goto('/login');
    await page.locator('#password').fill('secreta123');
    await expect(page.locator('#password')).toHaveAttribute('type', 'password');
    await page.getByRole('button', { name: 'Mostrar contraseña' }).click();
    await expect(page.locator('#password')).toHaveAttribute('type', 'text');
    await page.getByRole('button', { name: 'Ocultar contraseña' }).click();
    await expect(page.locator('#password')).toHaveAttribute('type', 'password');
  });

  test('M01-05 · sin sesión, una ruta protegida lleva al login y luego vuelve a la ruta pedida (API07)', async ({ page }) => {
    const e = await escenario();
    await page.goto(`/t/${e.slug}/defectos`);
    await expect(page).toHaveURL(/\/login$/);
    await page.locator('#correo').fill(e.lider.correo);
    await page.locator('#password').fill(PASSWORD);
    await page.getByRole('button', { name: /Entrar/ }).click();
    await expect(page).toHaveURL(new RegExp(`/t/${e.slug}/defectos$`));
    await expect(page.getByRole('heading', { level: 1, name: 'Defectos' })).toBeVisible();
  });

  test('M01-06 · cerrar sesión borra los tokens y protege las rutas', async ({ page }) => {
    const e = await escenario();
    await entrar(page, e.lider.correo, `/t/${e.slug}`);
    await page.getByRole('button', { name: 'Cerrar sesión' }).first().click();
    await expect(page).toHaveURL(/\/login$/);
    expect(await page.evaluate(() => localStorage.getItem('qaflow360.refreshToken'))).toBeNull();
    await page.goto(`/t/${e.slug}/casos`);
    await expect(page).toHaveURL(/\/login$/);
  });

  test('M01-07 · el rol QA no administra usuarios: sin menú y /usuarios lo devuelve (RF01, API08)', async ({ page }) => {
    const e = await escenario();
    await entrar(page, e.qa.correo, `/t/${e.slug}`);
    await expect(page.locator('.qf-sidebar').getByRole('link', { name: 'Usuarios' })).toHaveCount(0);
    await page.goto('/usuarios');
    await expect(page).not.toHaveURL(/\/usuarios$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Usuarios' })).toHaveCount(0);
  });

  test('M01-08 · el admin crea una cuenta QA sin proyecto y aparece en la lista', async ({ page }) => {
    const id = unico('qa');
    await entrar(page, ADMIN.correo, '/usuarios');
    await page.getByRole('button', { name: 'Nuevo usuario' }).click();
    await page.locator('#u-nombre').fill(`Ana ${id}`);
    await page.locator('#u-correo').fill(`${id}@e2e.test`);
    await page.locator('#u-password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(avisoOk(page)).toContainText(`${id}@e2e.test`);
    await page.getByRole('searchbox', { name: 'Buscar usuarios' }).fill(id);
    const fila = page.getByRole('row', { name: new RegExp(id) });
    await expect(fila).toContainText('Sin proyectos');
    await expect(fila).toContainText('Activo');
  });

  test('M01-09 · un admin de proyecto sin proyecto y una contraseña débil se marcan en el formulario (UI01)', async ({ page }) => {
    await entrar(page, ADMIN.correo, '/usuarios');
    await page.getByRole('button', { name: 'Nuevo usuario' }).click();
    await page.locator('#u-nombre').fill('Pedro Prueba');
    await page.locator('#u-correo').fill(`${unico()}@e2e.test`);
    await page.locator('#u-password').fill('corta');
    await page.getByText('Administrador de proyecto', { exact: true }).click();
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Un administrador de proyecto necesita su proyecto.')).toBeVisible();
    await expect(page.locator('#u-password')).toHaveClass(/is-invalid/);
  });

  test('M01-10 · un correo ya registrado muestra el error del servidor (409)', async ({ page }) => {
    const e = await escenario({ version: false });
    await entrar(page, ADMIN.correo, '/usuarios');
    await page.getByRole('button', { name: 'Nuevo usuario' }).click();
    await page.locator('#u-nombre').fill('Duplicado');
    await page.locator('#u-correo').fill(e.qa.correo);
    await page.locator('#u-password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.locator('form .alert-danger, form .invalid-feedback').first()).toContainText(/correo|registrad|existe/i);
  });

  test('M01-11 · una cuenta desactivada no puede iniciar sesión; al reactivarla sí', async ({ page }) => {
    const e = await escenario({ version: false });
    await entrar(page, ADMIN.correo, '/usuarios');
    await page.getByRole('searchbox', { name: 'Buscar usuarios' }).fill(e.qa.correo);
    await page.getByRole('button', { name: `Desactivar ${e.qa.nombre}` }).click();
    await confirmar(page);
    await expect(avisoOk(page)).toContainText('desactivada');
    const ctx = await page.context().browser().newContext();
    const otra = await ctx.newPage();
    await loginUI(otra, e.qa.correo);
    await expect(otra.getByRole('alert')).toBeVisible();
    await expect(otra).toHaveURL(/\/login$/);
    await page.getByRole('button', { name: `Activar ${e.qa.nombre}` }).click();
    await loginUI(otra, e.qa.correo);
    await expect(otra).toHaveURL(new RegExp(`/t/${e.slug}`));
    await ctx.close();
  });

  test('M01-12 · la sesión sobrevive a recargar y a un access token vencido (refresh)', async ({ page }) => {
    const e = await escenario();
    await entrar(page, e.lider.correo, `/t/${e.slug}/casos`);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Casos y ejecuciones' })).toBeVisible();
    await page.evaluate(() => localStorage.setItem('qaflow360.accessToken', 'token-vencido'));
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Casos y ejecuciones' })).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('qaflow360.accessToken'))).not.toBe('token-vencido');
  });
});

test('M01-13 · si la sesión vence (refresh inválido), el login lo explica', async ({ page }) => {
  const e = await escenario({ version: false });
  await entrar(page, e.qa.correo, `/t/${e.slug}`);
  await page.evaluate(() => {
    localStorage.setItem('qaflow360.accessToken', 'vencido');
    localStorage.setItem('qaflow360.refreshToken', 'vencido');
  });
  await page.reload();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('status')).toContainText('Tu sesión expiró');
  await loginUI(page, e.qa.correo);
  await expect(page).toHaveURL(new RegExp(`/t/${e.slug}`));
});

// El admin de plataforma existe desde la seed: sirve para comprobar la API de prueba.
test('M01-00 · la plataforma de prueba responde (salud de la API y del admin)', async () => {
  const a = await admin();
  expect(a.usuario.rol).toBe('admin');
});
