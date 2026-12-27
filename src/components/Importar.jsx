// Cargar historias, casos o una ejecución desde un documento (.md, .txt, .pdf, .xlsx, .csv) con
// plantilla fija. El servidor lee el archivo y devuelve la vista previa; nada se guarda hasta que
// la persona confirma, y se guarda con los mismos endpoints (y validaciones) de los formularios.
import { useRef, useState } from 'react';
import { Alert } from './ui.jsx';
import { useProyecto } from '../context/ProyectoContext.jsx';
import { PRIORIDADES } from '../services/catalogos.js';
import { importar as api } from '../services/qaflow.service.js';
import { ETIQUETAS_IMPORTACION as ETIQUETAS, plural } from '../services/importacion.js';

const EXTENSIONES = ['md', 'markdown', 'txt', 'pdf', 'xlsx', 'csv'];
const MAX_BYTES = 2 * 1024 * 1024;
const BASE = import.meta.env.BASE_URL || '/';

// Botón "Cargar desde archivo" con las plantillas para descargar.
export function CargarArchivo({ tipo, onLeido, disabled }) {
  const { slug } = useProyecto();
  const input = useRef(null);
  const [leyendo, setLeyendo] = useState(false);
  const [error, setError] = useState('');

  const elegir = async (e) => {
    const archivo = e.target.files?.[0];
    e.target.value = '';
    if (!archivo) return;
    setError('');
    const ext = (/\.([a-z0-9]+)$/i.exec(archivo.name)?.[1] || '').toLowerCase();
    if (!EXTENSIONES.includes(ext)) { setError('Solo se aceptan archivos .md, .txt, .pdf, .xlsx o .csv.'); return; }
    if (archivo.size > MAX_BYTES) { setError('El archivo puede pesar máximo 2 MB.'); return; }
    if (!archivo.size) { setError('El archivo está vacío.'); return; }
    setLeyendo(true);
    try {
      onLeido(await api.leer(slug, tipo, archivo));
    } catch (err) {
      setError(err.details?.[0]?.mensaje || err.message);
    } finally {
      setLeyendo(false);
    }
  };

  return (
    <div className="qf-importar">
      <div className="d-flex flex-wrap align-items-center gap-2">
        <button type="button" className="btn btn-soft btn-sm" onClick={() => input.current?.click()} disabled={leyendo || disabled}>
          <i aria-hidden="true" className={`bi ${leyendo ? 'bi-hourglass-split' : 'bi-file-earmark-arrow-up'} me-1`} />
          {leyendo ? 'Leyendo archivo…' : 'Cargar desde archivo'}
        </button>
        <input ref={input} type="file" hidden accept=".md,.markdown,.txt,.pdf,.xlsx,.csv" onChange={elegir}
          data-testid={`importar-${tipo}`} aria-label="Archivo a importar" />
        <span className="small text-body-secondary">
          .md, .txt, .pdf, .xlsx o .csv · Plantilla:{' '}
          <a href={`${BASE}plantillas/${tipo}.md`} download>Markdown</a>{' · '}
          <a href={`${BASE}plantillas/${tipo}.xlsx`} download>Excel</a>
        </span>
      </div>
      {error && <div className="mt-2"><Alert tipo="danger" onClose={() => setError('')}>{error}</Alert></div>}
    </div>
  );
}

// Aviso después de llenar el formulario con un archivo de un solo elemento.
export function AvisoArchivo({ leido, onClose }) {
  if (!leido) return null;
  const errores = leido.elementos[0]?.errores || [];
  return (
    <div className="d-grid gap-2">
      <Alert tipo="info" onClose={onClose}>
        Se llenaron los campos con <strong>{leido.archivo.nombre}</strong>. Revísalos y pulsa Guardar.
        {leido.elementos[0]?.duplicado && <> <strong>Posible duplicado</strong> de {leido.elementos[0].duplicado}.</>}
      </Alert>
      {(errores.length > 0 || leido.avisos.length > 0) && (
        <Alert tipo="warning">
          <ul className="mb-0 ps-3">
            {errores.map((e) => <li key={e.campo}>{ETIQUETAS[e.campo] || e.campo}: {e.mensaje}</li>)}
            {leido.avisos.map((a) => <li key={a}>{a}</li>)}
          </ul>
        </Alert>
      )}
    </div>
  );
}

const prioridadDe = (v) => PRIORIDADES[v]?.label || v;

function Resumen({ tipo, d }) {
  const partes = tipo === 'historias'
    ? [d.prioridad && `Prioridad ${prioridadDe(d.prioridad)}`, d.version && `Versión ${d.version}`, `${d.criterios?.length || 0} criterio(s)`]
    : [d.prioridad && `Prioridad ${prioridadDe(d.prioridad)}`, `${d.pasos?.length || 0} paso(s)`];
  return <div className="small text-body-secondary">{partes.filter(Boolean).join(' · ')}</div>;
}

// Vista previa de un archivo con varios elementos: marcar cuáles importar y guardarlos uno a uno.
// crear(datos) guarda un elemento y devuelve lo creado (con su código).
export function VistaPrevia({ tipo, leido, crear, onVolver, onTerminado, children }) {
  const importables = leido.elementos.filter((e) => !e.errores.length);
  const [marcados, setMarcados] = useState(() => new Set(importables.filter((e) => !e.duplicado).map((e) => e.n)));
  const [estado, setEstado] = useState({}); // n → { ok, codigo } | { error }
  const [importando, setImportando] = useState(false);
  const terminado = Object.keys(estado).length > 0 && !importando;
  const creados = Object.values(estado).filter((x) => x.ok).length;

  const alternar = (n) => setMarcados((m) => { const s = new Set(m); if (s.has(n)) s.delete(n); else s.add(n); return s; });
  const todos = marcados.size === importables.length;

  const importar = async () => {
    setImportando(true);
    const res = {};
    for (const e of leido.elementos.filter((x) => marcados.has(x.n))) {
      try {
        const c = await crear(e.datos);
        res[e.n] = { ok: true, codigo: c.codigo };
      } catch (err) {
        res[e.n] = { error: err.details?.length ? err.details.map((d) => `${ETIQUETAS[d.campo] || d.campo}: ${d.mensaje}`).join(' · ') : err.message };
      }
      setEstado({ ...res });
    }
    setImportando(false);
    if (Object.values(res).every((x) => x.ok)) onTerminado(Object.keys(res).length);
  };

  return (
    <div className="d-grid gap-3">
      <Alert tipo="info">
        <strong>{leido.archivo.nombre}</strong> trae {plural(tipo, leido.elementos.length)}.
        Marca qué importar: cada elemento se guarda igual que si lo crearas en el formulario.
      </Alert>
      {children}
      {leido.avisos.length > 0 && (
        <Alert tipo="warning"><ul className="mb-0 ps-3">{leido.avisos.map((a) => <li key={a}>{a}</li>)}</ul></Alert>
      )}
      <div className="d-flex justify-content-between align-items-center">
        <span className="small text-body-secondary">{marcados.size} de {leido.elementos.length} seleccionado(s)</span>
        {!terminado && importables.length > 0 && (
          <button type="button" className="btn btn-link btn-sm p-0" disabled={importando}
            onClick={() => setMarcados(todos ? new Set() : new Set(importables.map((e) => e.n)))}>
            {todos ? 'Desmarcar todo' : 'Marcar todo'}
          </button>
        )}
      </div>
      <ul className="list-group qf-vista-previa" aria-label="Elementos del archivo">
        {leido.elementos.map((e) => {
          const r = estado[e.n];
          const id = `imp-${e.n}`;
          return (
            <li key={e.n} className="list-group-item d-flex gap-3 align-items-start">
              <input id={id} type="checkbox" className="form-check-input mt-1 flex-shrink-0" checked={marcados.has(e.n)}
                disabled={e.errores.length > 0 || importando || terminado} onChange={() => alternar(e.n)} />
              <div className="flex-grow-1 min-w-0">
                <label htmlFor={id} className="fw-semibold d-block text-break">{e.datos.titulo || <span className="text-body-secondary">(sin título)</span>}</label>
                <Resumen tipo={tipo} d={e.datos} />
                <div className="small text-body-secondary">{e.linea ? `Línea ${e.linea}` : `Fila ${e.fila}`}</div>
                {e.duplicado && <div className="small text-warning-emphasis"><i aria-hidden="true" className="bi bi-exclamation-triangle-fill me-1" />Posible duplicado de {e.duplicado}</div>}
                {e.errores.map((x) => <div key={x.campo} className="small text-danger"><i aria-hidden="true" className="bi bi-x-circle-fill me-1" />{ETIQUETAS[x.campo] || x.campo}: {x.mensaje}</div>)}
                {r?.ok && <div className="small text-success"><i aria-hidden="true" className="bi bi-check-circle-fill me-1" />Se creó {r.codigo}</div>}
                {r?.error && <div className="small text-danger" role="alert"><i aria-hidden="true" className="bi bi-x-circle-fill me-1" />No se importó: {r.error}</div>}
              </div>
            </li>
          );
        })}
      </ul>
      <div className="d-flex justify-content-end gap-2">
        {terminado ? (
          <button type="button" className="btn btn-primary" onClick={() => onTerminado(creados)}>Cerrar</button>
        ) : (
          <>
            <button type="button" className="btn btn-ghost" onClick={onVolver} disabled={importando}>Volver al formulario</button>
            <button type="button" className="btn btn-primary" onClick={importar} disabled={importando || !marcados.size}>
              {importando ? 'Importando…' : `Importar ${plural(tipo, marcados.size)}`}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
