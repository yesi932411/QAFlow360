import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Alert, EmptyState, Field, Modal, PageHeader, SinProyecto, Spinner, Stat, Tag } from '../components/ui.jsx';
import { useProyecto } from '../context/ProyectoContext.jsx';
import { useCarga, useEnvio } from '../hooks.js';
import { ESTADOS_DEFECTO, PRIORIDADES, SEVERIDADES, TRANSICIONES_DEFECTO, fecha, opciones } from '../services/catalogos.js';
import { defectos as api } from '../services/qaflow.service.js';

function DefectoDetalle({ id, puedeAdministrar, onClose, onCambio }) {
  const { slug } = useProyecto();
  const { data: d, setData, cargando } = useCarga(() => api.get(slug, id), [slug, id]);
  const [comentario, setComentario] = useState('');
  const [editar, setEditar] = useState(null);
  const { error, enviando, enviar } = useEnvio();

  const guardar = async (cambios) => {
    const res = await enviar(() => api.update(slug, id, cambios));
    if (res) { setData({ ...d, ...res }); setComentario(''); setEditar(null); onCambio(); }
  };
  const eliminar = async () => {
    if (!window.confirm(`¿Eliminar ${d.codigo}?`)) return;
    const ok = await enviar(() => api.remove(slug, id).then(() => true));
    if (ok) { onCambio(); onClose(); }
  };

  return (
    <Modal title={d ? `${d.codigo} · ${d.titulo}` : 'Defecto'} icon="bi-bug-fill" accent="#ff5c7a" size="modal-lg" onClose={onClose}
      footer={d && puedeAdministrar && <button type="button" className="btn btn-ghost text-danger me-auto" onClick={eliminar}><i aria-hidden="true" className="bi bi-trash me-1" />Eliminar</button>}>
      {cargando || !d ? <Spinner /> : (
        <div className="row g-4">
          <div className="col-12 col-md-7">
            <Alert tipo="danger">{error}</Alert>
            <div className="d-flex flex-wrap gap-2 mb-3">
              <Tag item={ESTADOS_DEFECTO[d.estado]} /><Tag item={SEVERIDADES[d.severidad]} />
              <span className="qf-pill" style={{ '--accent': PRIORIDADES[d.prioridad].accent }}>Prioridad {PRIORIDADES[d.prioridad].label.toLowerCase()}</span>
            </div>
            <p>{d.descripcion || <span className="text-body-secondary fst-italic">Sin descripción</span>}</p>
            <div className="small text-body-secondary mb-3">
              Caso <b>{d.caso?.codigo}</b> · ejecución <b>{d.ejecucion?.codigo}</b> · reportado por {d.reportadoPor?.nombre} el {fecha(d.creadoEn)}
            </div>

            <h3 className="h6">Cambiar estado</h3>
            <input className="form-control form-control-sm mb-2" placeholder="Comentario (opcional)" value={comentario} onChange={(e) => setComentario(e.target.value)} aria-label="Comentario del cambio" />
            <div className="d-flex flex-wrap gap-2 mb-3">
              {TRANSICIONES_DEFECTO[d.estado].map((e) => (
                <button key={e} type="button" className="btn btn-soft btn-sm" disabled={enviando} onClick={() => guardar({ estado: e, ...(comentario.trim() ? { comentario: comentario.trim() } : {}) })}>
                  <i aria-hidden="true" className={`bi ${ESTADOS_DEFECTO[e].icon} me-1`} style={{ color: ESTADOS_DEFECTO[e].accent }} />{ESTADOS_DEFECTO[e].label}
                </button>
              ))}
              <button type="button" className="btn btn-ghost btn-sm" disabled={enviando || !comentario.trim()} onClick={() => guardar({ comentario: comentario.trim() })}><i aria-hidden="true" className="bi bi-chat-left-text me-1" />Solo comentar</button>
            </div>
            {d.estado === 'resuelto' && <Alert tipo="info">Al aprobarse una reprueba del caso {d.caso?.codigo}, este defecto se cerrará automáticamente.</Alert>}

            {editar ? (
              <div className="row g-2">
                <Field id="dd-sev" label="Severidad" className="col-6">
                  <select id="dd-sev" className="form-select form-select-sm" value={editar.severidad} onChange={(e) => setEditar({ ...editar, severidad: e.target.value })}>
                    {opciones(SEVERIDADES).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </Field>
                <Field id="dd-prio" label="Prioridad" className="col-6">
                  <select id="dd-prio" className="form-select form-select-sm" value={editar.prioridad} onChange={(e) => setEditar({ ...editar, prioridad: e.target.value })}>
                    {opciones(PRIORIDADES).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </Field>
                <div className="col-12 d-flex gap-2">
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => guardar(editar)} disabled={enviando}>Guardar</button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditar(null)}>Cancelar</button>
                </div>
              </div>
            ) : (
              <button type="button" className="btn btn-link btn-sm p-0" onClick={() => setEditar({ severidad: d.severidad, prioridad: d.prioridad })}>Cambiar severidad o prioridad</button>
            )}
          </div>
          <div className="col-12 col-md-5">
            <h3 className="h6">Historial</h3>
            <ul className="qf-timeline">
              {[...d.historial].reverse().map((h, i) => (
                <li key={i} style={{ '--accent': ESTADOS_DEFECTO[h.a]?.accent }}>
                  <div className="small fw-semibold">
                    {h.de && h.de !== h.a ? <>{ESTADOS_DEFECTO[h.de]?.label} → {ESTADOS_DEFECTO[h.a]?.label}</> : h.de ? 'Comentario' : ESTADOS_DEFECTO[h.a]?.label}
                  </div>
                  {h.comentario && <div className="small">{h.comentario}</div>}
                  <div className="text-body-secondary" style={{ fontSize: '.72rem' }}>{h.por?.nombre} · {fecha(h.fecha, true)}</div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </Modal>
  );
}

// M04 · Defectos del proyecto activo, ordenados por severidad.
export default function DefectosPage() {
  const { activo, versiones, puedeAdministrar } = useProyecto();
  const [params, setParams] = useSearchParams();
  const [filtros, setFiltros] = useState({ estado: '', severidad: '', versionId: '' });
  const pid = activo?.slug;
  const { data, cargando, error, recargar } = useCarga(() => (pid ? api.list(pid, filtros) : Promise.resolve([])), [pid, filtros.estado, filtros.severidad, filtros.versionId]);
  const abierto = params.get('id');
  const abrir = (id) => setParams(id ? { id } : {});

  if (!activo) return <><PageHeader title="Defectos" /><SinProyecto /></>;
  const items = data || [];
  const abiertos = items.filter((d) => ['abierto', 'en_progreso', 'resuelto'].includes(d.estado));
  const set = (k) => (e) => setFiltros({ ...filtros, [k]: e.target.value });
  const vNombre = Object.fromEntries(versiones.map((v) => [v.id, v.nombre]));

  return (
    <>
      <PageHeader title="Defectos" subtitle={`Proyecto ${activo.nombre} · se registran desde una ejecución fallida en Casos y ejecuciones.`} />
      <div className="row g-3 mb-4">
        <div className="col-6 col-xl-3"><Stat label="En la vista" value={items.length} icon="bi-bug-fill" accent="#ff5c7a" /></div>
        <div className="col-6 col-xl-3"><Stat label="Abiertos" value={abiertos.length} icon="bi-circle" accent="#ff5c7a" hint="Abierto, en progreso o resuelto" /></div>
        <div className="col-6 col-xl-3"><Stat label="Críticos abiertos" value={abiertos.filter((d) => d.severidad === 'critica').length} icon="bi-exclamation-octagon-fill" accent="#dc3c3d" hint="Bloquean la liberación" /></div>
        <div className="col-6 col-xl-3"><Stat label="Cerrados" value={items.filter((d) => d.estado === 'cerrado').length} icon="bi-check-circle-fill" accent="#22c55e" /></div>
      </div>
      <Alert tipo="danger">{error}</Alert>
      <div className="qf-card overflow-hidden">
        <div className="p-3 border-bottom d-flex flex-wrap gap-2">
          <select className="form-select" style={{ maxWidth: 200 }} value={filtros.estado} onChange={set('estado')} aria-label="Estado">
            <option value="">Todos los estados</option>
            {opciones(ESTADOS_DEFECTO).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <select className="form-select" style={{ maxWidth: 200 }} value={filtros.severidad} onChange={set('severidad')} aria-label="Severidad">
            <option value="">Todas las severidades</option>
            {opciones(SEVERIDADES).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <select className="form-select" style={{ maxWidth: 200 }} value={filtros.versionId} onChange={set('versionId')} aria-label="Versión">
            <option value="">Todas las versiones</option>
            {versiones.map((v) => <option key={v.id} value={v.id}>{v.nombre}</option>)}
          </select>
        </div>
        {cargando ? <Spinner /> : !items.length ? (
          <EmptyState icon="bi-bug" accent="#ff5c7a" title="Sin defectos">Nada por aquí. Los defectos se registran al fallar una ejecución.</EmptyState>
        ) : (
          <div className="table-responsive">
            <table className="table qf-table align-middle">
              <thead><tr><th>Defecto</th><th>Severidad</th><th>Prioridad</th><th>Estado</th><th>Versión</th><th>Actualizado</th></tr></thead>
              <tbody>
                {items.map((d) => (
                  <tr key={d.id} className="qf-click" onClick={() => abrir(d.id)}>
                    <td><div className="fw-semibold"><span className="qf-mono text-body-secondary me-2">{d.codigo}</span>{d.titulo}</div></td>
                    <td><Tag item={SEVERIDADES[d.severidad]} /></td>
                    <td><Tag item={PRIORIDADES[d.prioridad]} /></td>
                    <td><Tag item={ESTADOS_DEFECTO[d.estado]} /></td>
                    <td className="small">{vNombre[d.versionId] || '—'}</td>
                    <td className="small text-body-secondary">{fecha(d.actualizadoEn)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {abierto && <DefectoDetalle id={abierto} puedeAdministrar={puedeAdministrar} onClose={() => abrir(null)} onCambio={recargar} />}
    </>
  );
}
