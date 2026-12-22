import { useState } from 'react';
import { Alert, EmptyState, Field, Modal, PageHeader, SinProyecto, Spinner, Tag } from '../components/ui.jsx';
import { useProyecto } from '../context/ProyectoContext.jsx';
import { useCarga, useEnvio } from '../hooks.js';
import { STATUS, fecha } from '../services/catalogos.js';
import { casos as casosApi, validaciones as api } from '../services/qaflow.service.js';

const RESULTADO = {
  iguales: { label: 'Iguales', accent: STATUS.good, icon: 'bi-check-circle-fill' },
  con_diferencias: { label: 'Con diferencias', accent: STATUS.warning, icon: 'bi-exclamation-triangle-fill' },
};
const MAX_MB = 2;

function Archivo({ id, label, accent, archivo, onChange }) {
  return (
    <label htmlFor={id} className={`qf-dropzone ${archivo ? 'has-file' : ''}`} style={{ '--accent': accent }}>
      <i aria-hidden="true" className={`bi ${archivo ? 'bi-file-earmark-check-fill' : 'bi-file-earmark-spreadsheet'}`} />
      <div className="fw-semibold mt-2">{label}</div>
      <div className="small text-body-secondary text-break">{archivo ? `${archivo.name} · ${(archivo.size / 1024).toFixed(0)} KB` : `Selecciona un .xlsx (máx. ${MAX_MB} MB)`}</div>
      <input id={id} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="visually-hidden"
        onChange={(e) => onChange(e.target.files?.[0] || null)} />
    </label>
  );
}

const TABS = [
  { id: 'diferencias', label: 'Diferencias', icon: 'bi-arrow-left-right' },
  { id: 'faltantesEnB', label: 'Faltan en B', icon: 'bi-dash-circle' },
  { id: 'faltantesEnA', label: 'Faltan en A', icon: 'bi-dash-circle' },
  { id: 'duplicados', label: 'Duplicados', icon: 'bi-files' },
  { id: 'sinClave', label: 'Sin clave', icon: 'bi-question-circle' },
];

export function ResultadoValidacion({ v }) {
  const [tab, setTab] = useState('diferencias');
  const r = v.resumen;
  const dt = v.detalle;
  const conteo = {
    diferencias: r.celdasDiferentes, faltantesEnB: r.faltantesEnB, faltantesEnA: r.faltantesEnA,
    duplicados: r.duplicadosA + r.duplicadosB, sinClave: r.sinClaveA + r.sinClaveB,
  };
  const kpis = [
    { label: 'Filas A / B', value: `${r.filasA} / ${r.filasB}` },
    { label: 'Coinciden por clave', value: r.coincidencias },
    { label: 'Idénticas', value: r.identicos },
    { label: 'Con diferencias', value: r.registrosConDiferencias },
  ];
  return (
    <div>
      <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
        <Tag item={RESULTADO[v.resultado]} />
        <span className="small text-body-secondary">{v.codigo} · clave <b>{v.columnas.clave}</b> · {v.archivoA.nombre} vs {v.archivoB.nombre} · {fecha(v.creadoEn, true)}</span>
      </div>
      <div className="row g-2 mb-3">
        {kpis.map((k) => (
          <div className="col-6 col-md-3" key={k.label}>
            <div className="border rounded-3 p-2 h-100"><div className="fw-bold fs-5">{k.value}</div><div className="small text-body-secondary">{k.label}</div></div>
          </div>
        ))}
      </div>
      {(v.columnas.soloEnA.length > 0 || v.columnas.soloEnB.length > 0) && (
        <Alert tipo="info">
          Columnas no comparadas: {v.columnas.soloEnA.length > 0 && <>solo en A <b>{v.columnas.soloEnA.join(', ')}</b>. </>}
          {v.columnas.soloEnB.length > 0 && <>solo en B <b>{v.columnas.soloEnB.join(', ')}</b>.</>}
        </Alert>
      )}
      {v.detalleTruncado && <Alert tipo="warning">El detalle muestra hasta 500 elementos por lista; los totales sí son completos.</Alert>}
      <div className="qf-tabs mb-3" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={`qf-tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
            <i aria-hidden="true" className={`bi ${t.icon}`} />{t.label}<span className="badge rounded-pill text-bg-light border">{conteo[t.id]}</span>
          </button>
        ))}
      </div>
      {dt && (
        <div className="table-responsive" style={{ maxHeight: 420 }}>
          {tab === 'diferencias' && (dt.diferencias.length ? (
            <table className="table qf-table table-sm align-middle">
              <thead><tr><th>Clave</th><th>Columna</th><th>Valor en A</th><th>Valor en B</th><th>Filas</th></tr></thead>
              <tbody>{dt.diferencias.map((d, i) => (
                <tr key={i}><td className="qf-mono">{d.clave}</td><td>{d.columna}</td><td className="text-danger">{d.valorA || <i aria-hidden="true" className="text-body-secondary">vacío</i>}</td><td className="text-success">{d.valorB || <i aria-hidden="true" className="text-body-secondary">vacío</i>}</td><td className="small text-body-secondary">{d.filaA} / {d.filaB}</td></tr>
              ))}</tbody>
            </table>
          ) : <p className="text-body-secondary small">Sin diferencias en las columnas comparadas.</p>)}
          {(tab === 'faltantesEnB' || tab === 'faltantesEnA') && (dt[tab].length ? (
            <table className="table qf-table table-sm"><thead><tr><th>Clave</th><th>Fila en {tab === 'faltantesEnB' ? 'A' : 'B'}</th></tr></thead>
              <tbody>{dt[tab].map((f) => <tr key={f.clave}><td className="qf-mono">{f.clave}</td><td>{f.fila}</td></tr>)}</tbody></table>
          ) : <p className="text-body-secondary small">No hay registros faltantes.</p>)}
          {tab === 'duplicados' && (dt.duplicadosA.length + dt.duplicadosB.length ? (
            <table className="table qf-table table-sm"><thead><tr><th>Archivo</th><th>Clave</th><th>Filas</th></tr></thead>
              <tbody>
                {dt.duplicadosA.map((d) => <tr key={`a${d.clave}`}><td>A</td><td className="qf-mono">{d.clave}</td><td>{d.filas.join(', ')}</td></tr>)}
                {dt.duplicadosB.map((d) => <tr key={`b${d.clave}`}><td>B</td><td className="qf-mono">{d.clave}</td><td>{d.filas.join(', ')}</td></tr>)}
              </tbody></table>
          ) : <p className="text-body-secondary small">No hay claves duplicadas.</p>)}
          {tab === 'sinClave' && (dt.sinClaveA.length + dt.sinClaveB.length ? (
            <p className="small">Filas con la clave vacía · A: {dt.sinClaveA.join(', ') || '—'} · B: {dt.sinClaveB.join(', ') || '—'}</p>
          ) : <p className="text-body-secondary small">Todas las filas tienen clave.</p>)}
        </div>
      )}
    </div>
  );
}

function VerValidacion({ id, onClose }) {
  const { slug } = useProyecto();
  const { data, cargando, error } = useCarga(() => api.get(slug, id), [slug, id]);
  return (
    <Modal title={data ? `Validación ${data.codigo}` : 'Validación'} icon="bi-file-earmark-spreadsheet-fill" accent="#22c55e" size="modal-xl" onClose={onClose}>
      <Alert tipo="danger">{error}</Alert>
      {cargando || !data ? <Spinner /> : <ResultadoValidacion v={data} />}
    </Modal>
  );
}

// M05 · Comparación de dos Excel por columna clave (RF06).
export default function ValidacionesPage() {
  const { activo, puede } = useProyecto();
  const pid = activo?.slug;
  // RBAC: comparar y ver el historial son permisos distintos.
  const compara = puede('validaciones:comparar');
  const verHistorial = puede('validaciones:ver');
  const [a, setA] = useState(null);
  const [b, setB] = useState(null);
  const [cols, setCols] = useState(null);
  const [clave, setClave] = useState('');
  const [casoId, setCasoId] = useState('');
  const [resultado, setResultado] = useState(null);
  const [ver, setVer] = useState(null);
  const { error, enviando, enviar, setError } = useEnvio();
  const { data: historial, recargar } = useCarga(() => (pid && verHistorial ? api.list(pid) : Promise.resolve([])), [pid, verHistorial]);
  const { data: casos } = useCarga(() => (pid && compara ? casosApi.list(pid) : Promise.resolve([])), [pid, compara]);

  if (!activo) return <><PageHeader title="Comparación Excel" /><SinProyecto /></>;

  const elegir = (setter) => (f) => {
    setCols(null); setResultado(null); setError('');
    if (f && f.size > MAX_MB * 1024 * 1024) { setError(`${f.name} supera ${MAX_MB} MB.`); setter(null); return; }
    setter(f);
  };
  const leerColumnas = async () => {
    const res = await enviar(() => api.columnas(pid, a, b));
    if (res) { setCols(res); setClave(res.comunes[0] || ''); }
  };
  const comparar = async () => {
    const res = await enviar(() => api.comparar(pid, a, b, { clave, casoPruebaId: casoId }));
    if (res) { setResultado(res); if (verHistorial) recargar(); }
  };
  const reiniciar = () => { setA(null); setB(null); setCols(null); setResultado(null); setError(''); };

  return (
    <>
      <PageHeader title="Comparación Excel" subtitle="Encuentra faltantes, duplicados y diferencias entre dos archivos. Los archivos no se guardan: solo el resumen." />
      <div className="row g-3">
        {compara && <div className={`col-12 ${verHistorial ? 'col-xl-8' : ''}`}>
          <div className="qf-card p-4">
            <Alert tipo="danger" onClose={() => setError('')}>{error}</Alert>
            <div className="row g-3 mb-3">
              <div className="col-12 col-md-6"><Archivo id="f-a" label="Archivo A (origen)" accent="#4facfe" archivo={a} onChange={elegir(setA)} /></div>
              <div className="col-12 col-md-6"><Archivo id="f-b" label="Archivo B (destino)" accent="#a55eea" archivo={b} onChange={elegir(setB)} /></div>
            </div>
            <p className="small text-body-secondary">Se lee la primera hoja; la fila 1 debe tener los encabezados. Máximo 5000 filas por archivo.</p>
            {!cols && (
              <button type="button" className="btn btn-primary" disabled={!a || !b || enviando} onClick={leerColumnas}>
                {enviando ? <span className="spinner-border spinner-border-sm me-2" /> : <i aria-hidden="true" className="bi bi-table me-1" />}Leer columnas
              </button>
            )}
            {cols && (
              <div className="qf-fade">
                <div className="small text-body-secondary mb-3">
                  A: hoja <b>{cols.archivoA.hoja}</b>, {cols.archivoA.filas} filas · B: hoja <b>{cols.archivoB.hoja}</b>, {cols.archivoB.filas} filas
                </div>
                {!cols.comunes.length ? <Alert tipo="warning">Los archivos no tienen columnas en común.</Alert> : (
                  <div className="row g-3 align-items-end">
                    <Field id="v-clave" label="Columna clave" className="col-12 col-md-5" hint="Identifica cada registro en ambos archivos.">
                      <select id="v-clave" className="form-select" value={clave} onChange={(e) => setClave(e.target.value)}>
                        {cols.comunes.map((c) => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </Field>
                    <Field id="v-caso" label="Caso de prueba (opcional)" className="col-12 col-md-4" hint="Asocia la validación como evidencia.">
                      <select id="v-caso" className="form-select" value={casoId} onChange={(e) => setCasoId(e.target.value)}>
                        <option value="">Ninguno</option>
                        {(casos || []).map((c) => <option key={c.id} value={c.id}>{c.codigo} · {c.titulo}</option>)}
                      </select>
                    </Field>
                    <div className="col-12 col-md-3 d-flex gap-2 pb-md-4">
                      <button type="button" className="btn btn-primary flex-grow-1" disabled={enviando || !clave} onClick={comparar}>
                        {enviando ? <span className="spinner-border spinner-border-sm" /> : <><i aria-hidden="true" className="bi bi-arrow-left-right me-1" />Comparar</>}
                      </button>
                    </div>
                  </div>
                )}
                <button type="button" className="btn btn-link btn-sm p-0" onClick={reiniciar}>Empezar de nuevo</button>
              </div>
            )}
            {resultado && <><hr /><div className="qf-fade"><ResultadoValidacion v={resultado} /></div></>}
          </div>
        </div>}
        {verHistorial && <div className={`col-12 ${compara ? 'col-xl-4' : ''}`}>
          <div className="qf-card overflow-hidden">
            <div className="p-3 border-bottom fw-semibold"><i aria-hidden="true" className="bi bi-clock-history me-2" />Historial</div>
            {!historial?.length ? <EmptyState icon="bi-file-earmark-spreadsheet" accent="#22c55e" title="Sin validaciones" /> : (
              <div className="list-group list-group-flush">
                {historial.map((v) => (
                  <button key={v.id} type="button" className="list-group-item list-group-item-action" onClick={() => setVer(v.id)}>
                    <div className="d-flex justify-content-between align-items-center">
                      <span className="fw-semibold qf-mono">{v.codigo}</span><Tag item={RESULTADO[v.resultado]} />
                    </div>
                    <div className="small text-body-secondary text-truncate">{v.archivoA.nombre} vs {v.archivoB.nombre}</div>
                    <div className="small text-body-secondary">{v.ejecutadoPor?.nombre} · {fecha(v.creadoEn, true)}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>}
      </div>
      {ver && <VerValidacion id={ver} onClose={() => setVer(null)} />}
    </>
  );
}
