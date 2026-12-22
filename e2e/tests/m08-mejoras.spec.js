// M08 · Mejoras de uso: imágenes pegadas (S3), reprueba desde el defecto, "pendiente de reprueba",
// validación por campo en el navegador, mensajes de éxito y confirmación propia.
import { expect, test } from '@playwright/test';
import { crearCaso, crearHu, escenario, flujo } from '../support/api.js';
import { avisoOk, cancelarConfirmacion, confirmar, dialogo, entrar, guardarModal, modal } from '../support/ui.js';

// PNG de 1×1 px (datos ficticios).
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

// Pega una captura como lo hace Ctrl+V (el portapapeles trae un archivo "image.png").
const pegarCaptura = (locator) => locator.evaluate((el, b64) => {
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const dt = new DataTransfer();
  dt.items.add(new File([bytes], 'image.png', { type: 'image/png' }));
  el.focus();
  el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
}, PNG);

const abrirCaso = async (page, codigo) => {
  await page.getByRole('row', { name: new RegExp(codigo) }).getByRole('button', { name: /Abrir/ }).click();
  await expect(modal(page).locator('.modal-title')).toContainText(codigo);
};
const abrirDefecto = async (page, e, def) => {
  await entrar(page, e.qa.correo, `/t/${e.slug}/defectos`);
  await page.getByRole('row', { name: new RegExp(def.codigo) }).click();
  await expect(modal(page).locator('.modal-title')).toContainText(def.codigo);
  return modal(page);
};
// La miniatura muestra la imagen real que sirve la API (no un recuadro vacío).
const imagenCargada = async (img) => {
  await expect(img).toBeVisible();
  await expect.poll(() => img.evaluate((el) => el.complete && el.naturalWidth)).toBe(1);
};

test.describe('M08 · Mejoras de uso', () => {
  test('M08-01 · pegar una captura (Ctrl+V) al ejecutar un caso fallido; pasa sola al defecto', async ({ page }) => {
    const e = await escenario();
    const caso = await crearCaso(e, (await crearHu(e)).id);
    await entrar(page, e.qa.correo, `/t/${e.slug}/casos`);
    await abrirCaso(page, caso.codigo);
    await modal(page).getByRole('button', { name: 'Ejecutar' }).click();
    const m = modal(page);
    await m.getByRole('button', { name: 'Fallido', exact: true }).click();
    await m.locator('#e-evi').fill('Error 500 al guardar');
    await pegarCaptura(m.locator('#e-evi'));
    await imagenCargada(m.locator('#e-img img').first());
    // El texto del campo no se pierde al pegar una imagen.
    await expect(m.locator('#e-evi')).toHaveValue('Error 500 al guardar');
    await m.getByRole('button', { name: 'Registrar ejecución' }).click();

    // El formulario del defecto se abre con la captura de la ejecución ya adjunta.
    const d = modal(page);
    await expect(d.locator('.modal-title')).toContainText('Registrar defecto');
    await expect(d.locator('#d-img .qf-thumb')).toHaveCount(1);
    await pegarCaptura(d.locator('#d-desc'));
    await expect(d.locator('#d-img .qf-thumb')).toHaveCount(2);
    await guardarModal(page, 'Registrar defecto');
    await expect(avisoOk(page)).toContainText(/Defecto DEF-\d+ registrado/);

    // La ejecución guarda la captura como evidencia y el defecto muestra sus dos capturas.
    await modal(page).locator('.border.rounded-3').first().locator('.qf-click').click();
    await imagenCargada(modal(page).getByRole('button', { name: /Ver Imagen 1/ }).locator('img'));
    await entrar(page, e.qa.correo, `/t/${e.slug}/defectos`);
    await page.getByRole('row', { name: new RegExp(`Falla en ${caso.codigo}`) }).click();
    await expect(modal(page).getByText('Capturas (2)')).toBeVisible();
    await modal(page).getByRole('button', { name: 'Ver Imagen 1' }).click();
    await imagenCargada(modal(page).locator('.qf-visor img'));
  });

  test('M08-02 · agregar una captura a una ejecución ya registrada; un archivo que no es imagen se rechaza', async ({ page }) => {
    const e = await escenario();
    const { caso, ej } = await flujo(e, { resultado: 'fallido' });
    await entrar(page, e.qa.correo, `/t/${e.slug}/casos`);
    await abrirCaso(page, caso.codigo);
    await modal(page).getByText(ej.codigo, { exact: true }).click();
    const zona = modal(page).locator(`#ev-img-${ej.id}`);
    await modal(page).getByTestId(`ev-img-${ej.id}-archivo`).setInputFiles({ name: 'notas.txt', mimeType: 'text/plain', buffer: Buffer.from('no es imagen') });
    await expect(modal(page).getByText('Solo se aceptan imágenes PNG, JPG, GIF o WEBP.')).toBeVisible();
    await modal(page).getByTestId(`ev-img-${ej.id}-archivo`).setInputFiles({ name: 'pantalla.png', mimeType: 'image/png', buffer: Buffer.from(PNG, 'base64') });
    await expect(avisoOk(page)).toContainText(`Imagen agregada como evidencia de ${ej.codigo}`);
    await expect(modal(page).getByText('Capturas (1)')).toBeVisible();
    await expect(zona.locator('.qf-thumb')).toHaveCount(0);
  });

  test('M08-03 · al resolver el defecto el caso queda "Pendiente de reprueba"', async ({ page }) => {
    const e = await escenario();
    const { caso, def } = await flujo(e, { resultado: 'fallido', defecto: {} });
    await e.api.patch(`${e.T}/defectos/${def.id}`, { estado: 'resuelto' });
    await entrar(page, e.qa.correo, `/t/${e.slug}/casos`);
    const fila = page.getByRole('row', { name: new RegExp(caso.codigo) });
    await expect(fila).toContainText('Fallido');
    await expect(fila).toContainText('Pendiente de reprueba');
    await expect(page.locator('.qf-stat', { hasText: 'Pendientes de reprueba' })).toContainText('1');
    await expect(page.locator('.qf-stat', { hasText: 'Fallidos' })).toContainText('0');
    await abrirCaso(page, caso.codigo);
    await expect(modal(page).getByText(/Pendiente de reprueba\./)).toBeVisible();
  });

  test('M08-04 · reprueba desde el defecto: fallida lo reabre, aprobada lo cierra y el caso queda aprobado', async ({ page }) => {
    const e = await escenario();
    const { caso, def } = await flujo(e, { resultado: 'fallido', defecto: {} });
    await e.api.patch(`${e.T}/defectos/${def.id}`, { estado: 'resuelto' });
    let m = await abrirDefecto(page, e, def);

    await test.step('fallida: se reabre', async () => {
      await m.getByRole('button', { name: 'Registrar reprueba' }).click();
      const r = modal(page);
      // Sin elegir el resultado, la validación del navegador lo pide.
      await guardarModal(page, 'Registrar reprueba');
      await expect(r.getByText('Indica si la reprueba fue aprobada o fallida.')).toBeVisible();
      await r.getByRole('button', { name: 'Fallida' }).click();
      await r.locator('#r-obs').fill('Sigue sin guardar');
      await guardarModal(page, 'Registrar reprueba');
      await expect(avisoOk(page)).toContainText(`fallida: ${def.codigo} se reabrió`);
      await expect(m.locator('.qf-pill', { hasText: 'Abierto' }).first()).toBeVisible();
      await expect(m.locator('.qf-timeline li').first()).toContainText(/Reabierto: la reprueba EJ-\d+ falló/);
    });

    await test.step('aprobada con captura: se cierra solo', async () => {
      await e.api.patch(`${e.T}/defectos/${def.id}`, { estado: 'resuelto' });
      m = await abrirDefecto(page, e, def);
      await m.getByRole('button', { name: 'Registrar reprueba' }).click();
      const r = modal(page);
      await r.getByRole('button', { name: 'Aprobada' }).click();
      await pegarCaptura(r.locator('#r-evi'));
      await expect(r.locator('#r-img .qf-thumb img')).toHaveCount(1);
      await guardarModal(page, 'Registrar reprueba');
      await expect(avisoOk(page)).toContainText(`aprobada: ${def.codigo} quedó cerrado`);
      await expect(m.locator('.qf-pill', { hasText: 'Cerrado' }).first()).toBeVisible();
    });

    await entrar(page, e.qa.correo, `/t/${e.slug}/casos`);
    const fila = page.getByRole('row', { name: new RegExp(caso.codigo) });
    await expect(fila).toContainText('Aprobado');
    await expect(fila).not.toContainText('Pendiente de reprueba');
  });

  test('M08-05 · la validación del navegador marca cada campo y no envía nada al servidor', async ({ page }) => {
    const e = await escenario();
    await entrar(page, e.lider.correo, `/t/${e.slug}/proyecto`);
    await page.getByRole('tab', { name: /Versiones/ }).click();
    await page.getByRole('button', { name: 'Nueva versión' }).click();
    const envios = [];
    page.on('request', (r) => { if (r.method() === 'POST' && r.url().includes('/versiones')) envios.push(r.url()); });
    await guardarModal(page, 'Guardar');
    const m = modal(page);
    await expect(m.locator('#v-nombre')).toHaveClass(/is-invalid/);
    await expect(m.getByText('Escribe el nombre de la versión (p. ej. v1.0).')).toBeVisible();
    await expect(m.getByRole('alert')).toContainText('Revisa los campos marcados');
    // Al corregir el campo, su mensaje desaparece.
    await m.locator('#v-nombre').fill('v9');
    await expect(m.locator('#v-nombre')).not.toHaveClass(/is-invalid/);
    expect(envios).toEqual([]);
    await guardarModal(page, 'Guardar');
    await expect(avisoOk(page)).toContainText('Versión v9 guardada');
  });

  test('M08-06 · eliminar pide confirmación en un diálogo propio: cancelar no borra, confirmar sí', async ({ page }) => {
    const e = await escenario();
    const hu = await crearHu(e, { titulo: 'Historia para borrar' });
    await entrar(page, e.lider.correo, `/t/${e.slug}/proyecto`);
    await page.getByRole('button', { name: `Eliminar ${hu.codigo}` }).click();
    await expect(dialogo(page)).toContainText('¿Eliminar la historia "Historia para borrar"?');
    await cancelarConfirmacion(page);
    await expect(page.getByRole('row', { name: new RegExp(hu.codigo) })).toBeVisible();
    await page.getByRole('button', { name: `Eliminar ${hu.codigo}` }).click();
    await confirmar(page);
    await expect(avisoOk(page)).toContainText(`${hu.codigo} eliminada.`);
    await expect(page.getByRole('row', { name: new RegExp(hu.codigo) })).toHaveCount(0);
  });

  test('M08-07 · cerrar un defecto a mano pide confirmación y muestra el mensaje de éxito', async ({ page }) => {
    const e = await escenario();
    const { def } = await flujo(e, { resultado: 'fallido', defecto: {} });
    await e.api.patch(`${e.T}/defectos/${def.id}`, { estado: 'resuelto' });
    const m = await abrirDefecto(page, e, def);
    await m.locator('.d-flex.flex-wrap.gap-2.mb-3').getByRole('button', { name: 'Cerrado', exact: true }).click();
    await expect(dialogo(page)).toContainText('sin una reprueba registrada');
    await confirmar(page);
    await expect(avisoOk(page)).toContainText(`${def.codigo} pasó a cerrado.`);
    await expect(m.locator('.qf-pill', { hasText: 'Cerrado' }).first()).toBeVisible();
    // Con la ejecución aún fallida, el caso no muestra "pendiente": el defecto ya no está resuelto.
    const caso = await e.api.get(`${e.T}/casos/${def.casoPruebaId}`);
    expect(caso.pendienteReprueba).toBe(false);
  });
});
