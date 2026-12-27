// Ayudas de interfaz compartidas por las pruebas.
import { expect } from '@playwright/test';
import { ADMIN, login, PASSWORD } from './api.js';

const claveDe = (correo) => (correo === ADMIN.correo ? ADMIN.password : PASSWORD);

// Abre la app con la sesión de una cuenta ya iniciada (tokens en localStorage, como tras el login).
// El login por la interfaz se prueba aparte (M01); aquí se ahorra tiempo.
export async function entrar(page, correo, ruta = '/', password = claveDe(correo)) {
  const tokens = await login(correo, password);
  await page.goto('/login');
  await page.evaluate((t) => {
    localStorage.clear();
    localStorage.setItem('qaflow360.accessToken', t.accessToken);
    localStorage.setItem('qaflow360.refreshToken', t.refreshToken);
  }, tokens);
  await page.goto(ruta);
  await page.waitForLoadState('networkidle');
  return tokens.usuario;
}

// Login completo por la interfaz.
export async function loginUI(page, correo, password = claveDe(correo)) {
  await page.goto('/login');
  await page.locator('#correo').fill(correo);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: /Entrar/ }).click();
}

export const modal = (page) => page.locator('.modal.d-block').last();
export const guardarModal = (page, nombre = /Guardar|Crear|Registrar|Agregar/) => modal(page).locator('.modal-footer').getByRole('button', { name: nombre }).click();
export const avisoOk = (page) => page.locator('.alert-success').first();
export const avisoError = (page) => page.locator('.alert-danger').first();

// Sin desborde horizontal de la página (UI02).
export async function sinDesborde(page) {
  const { doc, vista } = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, vista: window.innerWidth }));
  expect(doc, `ancho de la página ${doc}px > ventana ${vista}px`).toBeLessThanOrEqual(vista + 1);
}

// Ningún select deja su texto debajo de la flecha: la derecha queda libre para ella (≥ 28 px: la
// flecha mide 16 px y está a 12 px del borde), y el texto que no cabe termina en "…".
export async function selectsLegibles(page) {
  const malos = await page.locator('select.form-select:visible').evaluateAll((sels) => sels.map((s) => {
    const cs = getComputedStyle(s);
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const texto = s.options[s.selectedIndex]?.text || '';
    const libre = s.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const cabe = ctx.measureText(texto).width <= libre + 1;
    const nombre = s.getAttribute('aria-label') || s.id || texto;
    if (parseFloat(cs.paddingRight) < 28) return `"${nombre}": la flecha tapa el texto (padding-right ${cs.paddingRight})`;
    if (!cabe && cs.textOverflow !== 'ellipsis') return `"${nombre}": el texto "${texto}" se corta sin "…"`;
    return null;
  }).filter(Boolean));
  expect(malos, malos.join('\n')).toEqual([]);
}

// Diálogo de confirmación propio (borrados y acciones que no se deshacen): confirmar o cancelar.
export const dialogo = (page) => page.locator('.modal.d-block').filter({ has: page.locator('.qf-confirmar') });
export async function confirmar(page) {
  await dialogo(page).locator('.qf-confirmar').click();
  await expect(dialogo(page)).toHaveCount(0);
}
export async function cancelarConfirmacion(page) {
  await dialogo(page).getByRole('button', { name: 'Cancelar' }).click();
  await expect(dialogo(page)).toHaveCount(0);
}
