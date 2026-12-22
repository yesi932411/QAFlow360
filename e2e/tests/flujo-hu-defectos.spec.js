// FLU · Flujo completo de una historia de usuario, todo por la interfaz (RF03, RF04, RF05, RF07, RF08, AUT01, AUT03, AUT04)
//
// HU de ejemplo, sobre la propia gestión de defectos de QAFlow:
//   "Como analista QA quiero registrar un defecto desde una ejecución fallida para darle
//    seguimiento hasta su cierre"
//
// Recorrido: el líder escribe la HU → el auditor la aprueba → el QA la revisa → el QA diseña dos
// casos → ejecuta (uno pasa, otro falla) → registra el defecto → el Quality Gate pide revisión →
// el líder lleva el defecto a "resuelto" → el QA hace la reprueba → el defecto se cierra solo →
// la matriz queda completa y el Quality Gate dice "Candidata a liberar".
import { expect, test } from '@playwright/test';
import { escenario } from '../support/api.js';
import { entrar, guardarModal, modal } from '../support/ui.js';

const HU = {
  titulo: 'Registrar defecto desde una ejecución fallida',
  historia: 'Como analista QA quiero registrar un defecto desde una ejecución fallida para darle seguimiento hasta su cierre',
  criterios: [
    'Dado una ejecución fallida cuando el QA registra el defecto entonces queda abierto con la severidad y la prioridad elegidas',
    'Dado un defecto resuelto cuando la reprueba del caso se aprueba entonces el defecto se cierra automáticamente',
  ],
};
const CASOS = [
  {
    titulo: 'Registrar defecto con severidad alta desde una ejecución fallida',
    pasos: ['Abrir un caso de prueba', 'Registrar una ejecución con resultado Fallido', 'Completar el defecto con severidad alta'],
    esperado: 'El defecto queda Abierto con severidad Alta y enlazado a la ejecución',
  },
  {
    titulo: 'Cierre automático del defecto al aprobar la reprueba',
    pasos: ['Llevar el defecto a Resuelto', 'Registrar una nueva ejecución Aprobada del mismo caso'],
    esperado: 'El defecto pasa a Cerrado sin intervención manual',
  },
];

test.describe('FLU · Flujo completo de una HU', () => {
  test('FLU-01 · HU de gestión de defectos: de la historia al Quality Gate "Candidata a liberar"', async ({ page }) => {
    test.setTimeout(180_000);
    const e = await escenario();
    const gate = page.locator('.qf-gate');
    let hu;
    let defecto;

    await test.step('1 · el líder escribe la HU y el auditor no encuentra hallazgos (RF03, AUT01)', async () => {
      await entrar(page, e.lider.correo, `/t/${e.slug}/proyecto`);
      await page.getByRole('button', { name: 'Nueva historia' }).click();
      const m = modal(page);
      await m.locator('#hu-titulo').fill(HU.titulo);
      await m.locator('#hu-historia').fill(HU.historia);
      for (const [i, c] of HU.criterios.entries()) {
        if (i > 0) await m.getByRole('button', { name: 'Agregar criterio' }).click();
        await m.getByRole('textbox', { name: `Criterio ${i + 1}` }).fill(c);
      }
      await m.locator('#hu-prio').selectOption('alta');
      await m.locator('#hu-version').selectOption({ label: 'v1.0' });
      await guardarModal(page, 'Guardar y auditar');
      await expect(modal(page).locator('.modal-title')).toContainText(HU.titulo);
      await expect(modal(page)).toContainText('La historia cumple todas las reglas.');
      [hu] = await e.api.get(`${e.T}/requerimientos`);
      expect(hu).toMatchObject({ titulo: HU.titulo, prioridad: 'alta', versionId: e.version.id });
    });

    await test.step('2 · el QA revisa la HU y la marca como revisada', async () => {
      await entrar(page, e.qa.correo, `/t/${e.slug}/proyecto`);
      await page.getByRole('row', { name: new RegExp(hu.codigo) }).locator('td.qf-click').click();
      const panel = modal(page);
      await panel.getByRole('textbox', { name: 'Comentario' }).fill('Criterios claros, lista para diseñar casos');
      await panel.getByRole('button', { name: 'Marcar como revisada' }).click();
      await expect(panel).toContainText(`Revisada por ${e.qa.nombre}`);
    });

    await test.step('3 · sin casos, la matriz avisa la HU sin cobertura (RF07)', async () => {
      await entrar(page, e.qa.correo, `/t/${e.slug}/trazabilidad`);
      await expect(page.locator('table.qf-matrix tbody tr', { hasText: hu.codigo })).toContainText('Sin casos');
    });

    await test.step('4 · el QA diseña un caso por criterio (RF04)', async () => {
      await entrar(page, e.qa.correo, `/t/${e.slug}/casos`);
      for (const caso of CASOS) {
        await page.getByRole('button', { name: 'Nuevo caso' }).click();
        const m = modal(page);
        await m.locator('#c-hu').selectOption({ label: `${hu.codigo} · ${hu.titulo}` });
        await m.locator('#c-titulo').fill(caso.titulo);
        for (const [i, paso] of caso.pasos.entries()) {
          if (i > 0) await m.getByRole('button', { name: 'Agregar paso' }).click();
          await m.getByRole('textbox', { name: `Acción del paso ${i + 1}` }).fill(paso);
        }
        await m.locator('#c-res').fill(caso.esperado);
        await guardarModal(page, 'Guardar');
        await expect(modal(page).locator('.modal-title')).toContainText(caso.titulo);
        await expect(modal(page).locator('.qf-step-list li')).toHaveCount(caso.pasos.length);
        await page.keyboard.press('Escape');
        await expect(page.locator('.modal.d-block')).toHaveCount(0);
      }
      await expect(page.locator('table.qf-table tbody tr')).toHaveCount(2);
    });

    const abrirCaso = async (titulo) => {
      await entrar(page, e.qa.correo, `/t/${e.slug}/casos`);
      await page.getByRole('row', { name: new RegExp(titulo) }).getByRole('button', { name: /Abrir/ }).click();
      await expect(modal(page).locator('.modal-title')).toContainText(titulo);
    };
    const ejecutar = async (resultado, obs) => {
      await modal(page).getByRole('button', { name: 'Ejecutar' }).click();
      const m = modal(page);
      await m.getByRole('button', { name: resultado, exact: true }).click();
      if (obs) await m.locator('#e-obs').fill(obs);
      await m.getByRole('button', { name: 'Registrar ejecución' }).click();
    };

    await test.step('5 · el primer caso pasa', async () => {
      await abrirCaso(CASOS[0].titulo);
      await ejecutar('Aprobado', 'El defecto quedó abierto con severidad alta');
      await expect(modal(page).getByRole('status')).toContainText('registrada como aprobado');
    });

    await test.step('6 · el segundo caso falla y el QA registra el defecto desde la ejecución (RF05)', async () => {
      await abrirCaso(CASOS[1].titulo);
      await ejecutar('Fallido', 'Tras la reprueba aprobada el defecto sigue en Resuelto');
      const m = modal(page);
      await expect(m.locator('.modal-title')).toContainText('Registrar defecto');
      await expect(m.locator('#d-desc')).toHaveValue('Tras la reprueba aprobada el defecto sigue en Resuelto');
      await m.locator('#d-titulo').fill('El defecto no se cierra al aprobar la reprueba');
      await m.locator('#d-sev').selectOption('alta');
      await m.locator('#d-prio').selectOption('alta');
      await guardarModal(page, 'Registrar defecto');
      const aviso = modal(page).getByRole('status');
      await expect(aviso).toContainText(/Defecto DEF-\d+ registrado/);
      defecto = (await aviso.textContent()).match(/DEF-\d+/)[0];
    });

    await test.step('7 · con el defecto alto abierto, el Quality Gate pide revisión (RF08, AUT03)', async () => {
      await entrar(page, e.qa.correo, `/t/${e.slug}/trazabilidad?versionId=${e.version.id}`);
      await expect(gate).toContainText('Requiere revisión');
      await expect(gate).toContainText('1 defecto(s) de severidad alta abierto(s)');
      const fila = page.locator('table.qf-matrix tbody tr', { hasText: 'Cierre automático' });
      await expect(fila).toContainText('Fallido');
      await expect(fila.getByRole('link', { name: new RegExp(defecto) })).toContainText('Abierto');
    });

    await test.step('8 · el líder toma el defecto y lo deja resuelto', async () => {
      await entrar(page, e.lider.correo, `/t/${e.slug}/defectos`);
      const fila = page.getByRole('row', { name: new RegExp(defecto) });
      await expect(fila).toContainText('Alta');
      await expect(fila).toContainText('Abierto');
      await fila.click();
      const m = modal(page);
      const estado = (nombre) => m.locator('.d-flex.flex-wrap.gap-2.mb-3').getByRole('button', { name: nombre, exact: true });
      await m.getByRole('textbox', { name: 'Comentario del cambio' }).fill('Corrigiendo el cierre automático');
      await estado('En progreso').click();
      await expect(m.locator('.qf-pill', { hasText: 'En progreso' }).first()).toBeVisible();
      await m.getByRole('textbox', { name: 'Comentario del cambio' }).fill('Corregido, listo para reprueba');
      await estado('Resuelto').click();
      await expect(m.getByText(/Al aprobarse una reprueba/)).toBeVisible();
      await expect(m.locator('.qf-timeline li')).toHaveCount(3);
    });

    await test.step('9 · el QA hace la reprueba: aprobada, el defecto se cierra solo (RF05)', async () => {
      await abrirCaso(CASOS[1].titulo);
      await ejecutar('Aprobado', 'El defecto pasó a Cerrado');
      await expect(modal(page).getByRole('status')).toContainText(`Se cerraron automáticamente: ${defecto}`);
      await entrar(page, e.qa.correo, `/t/${e.slug}/defectos`);
      await expect(page.getByRole('row', { name: new RegExp(defecto) })).toContainText('Cerrado');
    });

    await test.step('10 · matriz completa y Quality Gate "Candidata a liberar" (RF07, RF08, AUT04)', async () => {
      await entrar(page, e.qa.correo, `/t/${e.slug}/trazabilidad?versionId=${e.version.id}`);
      await expect(gate).toContainText('Candidata a liberar');
      await expect(gate).toContainText('la decisión final de liberar es humana');
      // La HU ocupa una celda que abarca las filas de sus dos casos.
      await expect(page.locator('table.qf-matrix tbody tr', { hasText: hu.codigo })).toContainText(CASOS[0].titulo);
      for (const caso of CASOS) await expect(page.locator('table.qf-matrix tbody tr', { hasText: caso.titulo })).toContainText('Aprobado');
      await expect(page.getByRole('link', { name: new RegExp(defecto) })).toContainText('Cerrado');
    });

    await test.step('11 · el tablero del proyecto refleja el resultado', async () => {
      await entrar(page, e.lider.correo, `/t/${e.slug}`);
      const kpi = (nombre) => page.locator('.qf-stat', { hasText: nombre }).first();
      await expect(kpi('Cobertura')).toContainText('100 %');
      await expect(kpi('Éxito')).toContainText('100 %');
      await expect(page.locator('.qf-gate')).toContainText('Candidata a liberar');
    });
  });
});
