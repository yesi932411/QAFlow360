// M09 · Importar historias, casos y ejecuciones desde un documento (.md, .txt, .pdf, .xlsx, .csv)
// con plantilla fija, desde los mismos formularios de creación. Se usan las plantillas reales que
// la aplicación ofrece para descargar.
import { expect, test } from '@playwright/test';
import { crearCaso, crearHu, escenario } from '../support/api.js';
import { avisoOk, entrar, guardarModal, modal } from '../support/ui.js';

const plantilla = async (page, nombre, mimeType) => {
  const res = await page.request.get(`/plantillas/${nombre}`);
  expect(res.ok()).toBeTruthy();
  return { name: nombre, mimeType, buffer: await res.body() };
};
const texto = (name, contenido) => ({ name, mimeType: 'text/plain', buffer: Buffer.from(contenido, 'utf8') });
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const abrirNuevaHistoria = async (page, e) => {
  await entrar(page, e.lider.correo, `/t/${e.slug}/proyecto`);
  await page.getByRole('button', { name: 'Nueva historia' }).click();
  return modal(page);
};
const abrirCaso = async (page, codigo) => {
  await page.getByRole('row', { name: new RegExp(codigo) }).getByRole('button', { name: /Abrir/ }).click();
  await expect(modal(page).locator('.modal-title')).toContainText(codigo);
};

test.describe('M09 · Importar desde un documento', () => {
  test('M09-01 · varias historias desde la plantilla Markdown: vista previa, versión y guardado', async ({ page }) => {
    const e = await escenario();
    const m = await abrirNuevaHistoria(page, e);
    await m.getByTestId('importar-historias').setInputFiles(await plantilla(page, 'historias.md', 'text/markdown'));

    const v = modal(page);
    await expect(v.locator('.modal-title')).toHaveText('Importar historias de usuario');
    await expect(v.getByText('historias.md trae 2 historias')).toBeVisible();
    const items = v.getByRole('list', { name: 'Elementos del archivo' }).getByRole('listitem');
    await expect(items).toHaveCount(2);
    await expect(items.first()).toContainText('Prioridad Alta · Versión v1.0 · 2 criterio(s)');
    await expect(v.getByRole('checkbox', { name: 'Consultar el tablero del proyecto' })).toBeChecked();
    // La que no trae versión usa la elegida en la vista previa.
    await v.locator('#imp-version').selectOption({ label: 'v1.0' });
    await v.getByRole('button', { name: 'Importar 2 historias' }).click();
    await expect(avisoOk(page)).toContainText('Se importaron 2 historias.');
    await expect(page.getByRole('row', { name: /Registrar un defecto desde una ejecución fallida/ })).toBeVisible();
    await expect(page.getByRole('row', { name: /Consultar el tablero del proyecto/ })).toBeVisible();

    const hus = await e.api.get(`${e.T}/requerimientos`);
    expect(hus.map((h) => h.versionId)).toEqual([e.version.id, e.version.id]);
    expect(hus.find((h) => h.titulo.startsWith('Registrar')).criterios).toHaveLength(2);
  });

  test('M09-02 · una historia desde .txt llena el formulario y marca lo que hay que corregir', async ({ page }) => {
    const e = await escenario();
    const m = await abrirNuevaHistoria(page, e);
    await m.getByTestId('importar-historias').setInputFiles(texto('hu.txt', [
      'Título: Exportar el reporte de defectos',
      'Historia: Como líder quiero exportar los defectos para compartirlos.',
      'Prioridad: urgente',
      'Criterios:',
      '- Descarga un archivo con todos los defectos',
    ].join('\n')));
    await expect(m.getByText('Se llenaron los campos con hu.txt')).toBeVisible();
    await expect(m.locator('#hu-titulo')).toHaveValue('Exportar el reporte de defectos');
    await expect(m.locator('#hu-historia')).toHaveValue('Como líder quiero exportar los defectos para compartirlos.');
    await expect(m.getByRole('textbox', { name: 'Criterio 1' })).toHaveValue('Descarga un archivo con todos los defectos');
    await expect(m.getByText('"urgente" no es una prioridad (usa alta, media o baja)').first()).toBeVisible();
    await m.locator('#hu-prio').selectOption('media');
    await guardarModal(page, 'Guardar y auditar');
    await expect(avisoOk(page)).toContainText(/HU-1 guardada y auditada/);
  });

  test('M09-03 · casos desde la plantilla Excel en la HU elegida; el duplicado queda sin marcar', async ({ page }) => {
    const e = await escenario();
    await crearHu(e, { titulo: 'Otra historia' });
    const hu = await crearHu(e, { titulo: 'Registrar defectos' });
    await crearCaso(e, hu.id, { titulo: 'Validar los campos obligatorios del defecto' });
    await entrar(page, e.qa.correo, `/t/${e.slug}/casos`);
    await page.getByRole('button', { name: 'Nuevo caso' }).click();
    const m = modal(page);
    await m.locator('#c-hu').selectOption({ label: `${hu.codigo} · ${hu.titulo}` });
    await m.getByTestId('importar-casos').setInputFiles(await plantilla(page, 'casos.xlsx', XLSX));

    const v = modal(page);
    await expect(v.locator('.modal-title')).toHaveText('Importar casos de prueba');
    await expect(v.locator('#imp-hu')).toHaveValue(hu.id);
    await expect(v.getByText('Posible duplicado de CP-1')).toBeVisible();
    await expect(v.getByRole('checkbox', { name: 'Validar los campos obligatorios del defecto' })).not.toBeChecked();
    await expect(v.getByRole('checkbox', { name: 'Registrar un defecto con severidad alta' })).toBeChecked();
    await v.getByRole('button', { name: 'Importar 1 caso' }).click();
    await expect(avisoOk(page)).toContainText('Se importó 1 caso.');

    const casos = await e.api.get(`${e.T}/casos`);
    const nuevo = casos.find((c) => c.titulo === 'Registrar un defecto con severidad alta');
    expect(nuevo.requerimientoId).toBe(hu.id);
    expect(nuevo.pasos).toHaveLength(4);
    expect(nuevo.pasos[2]).toEqual({ accion: 'Elegir la severidad', datos: 'alta' });
  });

  test('M09-04 · una ejecución desde un archivo llena el formulario, con fecha anterior', async ({ page }) => {
    const e = await escenario();
    const caso = await crearCaso(e, (await crearHu(e)).id);
    // Hace 3 días: es pasado tanto en UTC (pruebas) como en America/Bogota (navegador).
    const antes = new Date(Date.now() - 3 * 86400000);
    const dd = (n) => String(n).padStart(2, '0');
    await entrar(page, e.qa.correo, `/t/${e.slug}/casos`);
    await abrirCaso(page, caso.codigo);
    await modal(page).getByRole('button', { name: 'Ejecutar' }).click();
    const m = modal(page);
    await m.getByTestId('importar-ejecucion').setInputFiles(texto('ejecucion.md', [
      '# Ejecución del caso',
      '> Comentario que se ignora',
      'Resultado: Fallida',
      'Versión: v1.0',
      `Fecha: ${dd(antes.getUTCDate())}/${dd(antes.getUTCMonth() + 1)}/${antes.getUTCFullYear()}`,
      'Observaciones: No guarda el formulario',
      'Evidencia: Error 500 al pulsar Guardar',
    ].join('\n')));
    await expect(m.getByText('Se llenaron los campos con ejecucion.md')).toBeVisible();
    await expect(m.getByRole('button', { name: 'Fallido', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(m.locator('#e-fecha')).toHaveValue(antes.toISOString().slice(0, 10));
    await expect(m.locator('#e-obs')).toHaveValue('No guarda el formulario');
    await expect(m.locator('#e-evi')).toHaveValue('Error 500 al pulsar Guardar');
    await m.getByRole('button', { name: 'Registrar ejecución' }).click();
    await expect(modal(page).locator('.modal-title')).toContainText('Registrar defecto');

    const [ej] = await e.api.get(`${e.T}/ejecuciones?casoPruebaId=${caso.id}`);
    expect(ej.resultado).toBe('fallido');
    // Se guarda a mediodía (hora del navegador) del día indicado.
    expect(new Date(ej.fecha).toISOString().slice(0, 10)).toBe(antes.toISOString().slice(0, 10));
  });

  test('M09-05 · archivos que no sirven: formato, varias ejecuciones y archivo sin elementos', async ({ page }) => {
    const e = await escenario();
    const caso = await crearCaso(e, (await crearHu(e)).id);
    await entrar(page, e.qa.correo, `/t/${e.slug}/casos`);
    await abrirCaso(page, caso.codigo);
    await modal(page).getByRole('button', { name: 'Ejecutar' }).click();
    const m = modal(page);
    const input = m.getByTestId('importar-ejecucion');
    await input.setInputFiles({ name: 'acta.docx', mimeType: 'application/octet-stream', buffer: Buffer.from('x') });
    await expect(m.getByText('Solo se aceptan archivos .md, .txt, .pdf, .xlsx o .csv.')).toBeVisible();
    await input.setInputFiles(texto('dos.md', 'Ejecución: 1\nResultado: aprobado\nEjecución: 2\nResultado: fallido'));
    await expect(m.getByText('El archivo trae 2 ejecuciones; aquí se carga una sola.')).toBeVisible();
    await input.setInputFiles(texto('vacio.md', '# Nada que importar'));
    await expect(m.getByText('No se encontró ninguna ejecución en el archivo. Revisa que siga la plantilla.')).toBeVisible();
    // Nada de lo anterior llenó el formulario.
    await expect(m.locator('#e-obs')).toHaveValue('');
  });

  test('M09-06 · las seis plantillas se pueden descargar', async ({ page }) => {
    for (const nombre of ['historias', 'casos', 'ejecucion']) {
      for (const ext of ['md', 'xlsx']) {
        const res = await page.request.get(`/plantillas/${nombre}.${ext}`);
        expect(res.ok(), `${nombre}.${ext}`).toBeTruthy();
      }
    }
    const e = await escenario();
    await abrirNuevaHistoria(page, e);
    await expect(modal(page).getByRole('link', { name: 'Markdown' })).toHaveAttribute('href', '/plantillas/historias.md');
    await expect(modal(page).getByRole('link', { name: 'Excel' })).toHaveAttribute('href', '/plantillas/historias.xlsx');
  });
});
