import { useState } from 'react';
import { Link } from 'react-router-dom';
import DefectoForm from '../components/DefectoForm.jsx';
import { Alert, EmptyState, Field, Modal, PageHeader, SinProyecto, Spinner, Stat, Tag } from '../components/ui.jsx';
import { useProyecto } from '../context/ProyectoContext.jsx';
import { useCarga, useEnvio } from '../hooks.js';
import { ESTADOS_DEFECTO, PRIORIDADES, RESULTADOS, fecha, opciones } from '../services/catalogos.js';
import { casos as api, ejecuciones as ejApi, evidencias as evApi, historias as huApi } from '../services/qaflow.service.js';

function CasoForm({ historias, caso, onClose, onGuardado }) {
  const { slug } = useProyecto();
  const [form, setForm] = useState({
    requerimientoId: caso?.requerimientoId || historias[0]?.id || '',
    titulo: caso?.titulo || '', precondiciones: caso?.precondiciones || '',
    pasos: caso?.pasos?.length ? caso.pasos : [{ accion: '', datos: '' }],
    resultadoEsperado: caso?.resultadoEsperado || '', prioridad: caso?.prioridad || 'media',
  });
  const { errores, error, enviando, enviar } = useEnvio();
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const setPaso = (i, k, v) => setForm({ ...form, pasos: form.pasos.map((p, j) => (j === i ? { ...p, [k]: v } : p)) });
  const submit = async (e) => {
    e.preventDefault();
    const pasos = form.pasos.filter((p) => p.accion.trim()).map((p) => ({ accion: p.accion.trim(), ...(p.datos?.trim() ? { datos: p.datos.trim() } : {}) }));
    const data = { titulo: form.titulo.trim(), precondiciones: form.precondiciones.trim(), pasos, resultadoEsperado: form.resultadoEsperado.trim(), prioridad: form.prioridad };
    const res = await enviar(() => (caso ? api.update(slug, caso.id, data) : api.create(slug, { ...data, requerimientoId: form.requerimientoId })));
    if (res) onGuardado(res);
  };
  return (
    <Modal title={caso ? `Editar ${caso.codigo}` : 'Nuevo caso de prueba'} icon="bi-check2-square" accent="#00c2a8" size="modal-lg" onClose={onClose}
      footer={<><button type="button" className="btn btn-ghost" onClick={onClose}>Cancelar</button><button type="submit" form="f-caso" className="btn btn-primary" disabled={enviando}>Guardar</button></>}>
      <form id="f-caso" onSubmit={submit} noValidate className="row g-3">
        <div className="col-12"><Alert tipo="danger">{error}</Alert></div>
        {!caso && (
          <Field id="c-hu" label="Historia de usuario" error={errores.requerimientoId} className="col-12">
            <select id="c-hu" className={`form-select ${errores.requerimientoId ? 'is-invalid' : ''}`} value={form.requerimientoId} onChange={set('requerimientoId')}>
              {historias.map((h) => <option key={h.id} value={h.id}>{h.codigo} · {h.titulo}</option>)}
            </select>
          </Field>
        )}
        <Field id="c-titulo" label="Título" error={errores.titulo} className="col-12 col-md-8">
          <input id="c-titulo" className={`form-control ${errores.titulo ? 'is-invalid' : ''}`} value={form.titulo} onChange={set('titulo')} autoFocus />
        </Field>
        <Field id="c-prio" label="Prioridad" className="col-12 col-md-4">
          <select id="c-prio" className="form-select" value={form.prioridad} onChange={set('prioridad')}>
            {opciones(PRIORIDADES).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </Field>
        <Field id="c-pre" label="Precondiciones" className="col-12">
          <textarea id="c-pre" rows="2" className="form-control" value={form.precondiciones} onChange={set('precondiciones')} />
        </Field>
        <div className="col-12">
          <label className="form-label">Pasos</label>
          <div className="d-grid gap-2">
            {form.pasos.map((p, i) => (
              <div className="d-flex flex-wrap flex-md-nowrap gap-2" key={i}>
                <span className="qf-chip align-self-center">{i + 1}</span>
                <input className="form-control" style={{ flex: 2 }} value={p.accion} onChange={(e) => setPaso(i, 'accion', e.target.value)} placeholder="Acción" aria-label={`Acción del paso ${i + 1}`} />
                <input className="form-control" style={{ flex: 1 }} value={p.datos || ''} onChange={(e) => setPaso(i, 'datos', e.target.value)} placeholder="Datos (opcional)" aria-label={`Datos del paso ${i + 1}`} />
                <button type="button" className="btn btn-ghost btn-icon" disabled={form.pasos.length === 1} onClick={() => setForm({ ...form, pasos: form.pasos.filter((_, j) => j !== i) })} aria-label={`Quitar paso ${i + 1}`}><i aria-hidden="true" className="bi bi-trash" /></button>
              </div>
            ))}
          </div>
          {errores.pasos && <div className="invalid-feedback d-block">{errores.pasos}</div>}
          <button type="button" className="btn btn-soft btn-sm mt-2" onClick={() => setForm({ ...form, pasos: [...form.pasos, { accion: '', datos: '' }] })}><i aria-hidden="true" className="bi bi-plus-lg me-1" />Agregar paso</button>
        </div>
        <Field id="c-res" label="Resultado esperado" error={errores.resultadoEsperado} className="col-12">
          <textarea id="c-res" rows="2" className={`form-control ${errores.resultadoEsperado ? 'is-invalid' : ''}`} value={form.resultadoEsperado} onChange={set('resultadoEsperado')} />
        </Field>
      </form>
    </Modal>
  );
}

function EjecutarForm({ caso, versiones, onClose, onRegistrada }) {
  const { slug } = useProyecto();
  const [form, setForm] = useState({ versionId: versiones.find((v) => v.estado === 'en_pruebas')?.id || versiones[0]?.id || '', resultado: 'aprobado', observaciones: '', evidencia: '' });
  const { errores, error, enviando, enviar } = useEnvio();
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    const res = await enviar(() => ejApi.create(slug, {
      casoPruebaId: caso.id, versionId: form.versionId, resultado: form.resultado,
      ...(form.observaciones.trim() ? { observaciones: form.observaciones.trim() } : {}),
      ...(form.evidencia.trim() ? { evidencia: form.evidencia.trim() } : {}),
    }));
    if (res) onRegistrada(res);
  };
  return (
    <Modal title={`Ejecutar ${caso.codigo}`} icon="bi-play-circle-fill" accent="#00c2a8" onClose={onClose}
      footer={<><button type="button" className="btn btn-ghost" onClick={onClose}>Cancelar</button><button type="submit" form="f-ej" className="btn btn-primary" disabled={enviando || !versiones.length}>Registrar ejecución</button></>}>
      {!versiones.length ? <Alert tipo="warning">El proyecto no tiene versiones: el admin del proyecto debe crear una.</Alert> : (
        <form id="f-ej" onSubmit={submit} noValidate className="d-grid gap-3">
          <Alert tipo="danger">{error}</Alert>
          <Field id="e-ver" label="Versión" error={errores.versionId}>
            <select id="e-ver" className="form-select" value={form.versionId} onChange={set('versionId')}>
              {versiones.map((v) => <option key={v.id} value={v.id}>{v.nombre}</option>)}
            </select>
          </Field>
          <div>
            <span className="form-label d-block">Resultado</span>
            <div className="row g-2">
              {opciones(RESULTADOS).map((r) => (
                <div className="col-4" key={r.value}>
                  <button type="button" onClick={() => setForm({ ...form, resultado: r.value })}
                    className={`btn w-100 d-flex flex-column align-items-center py-2 ${form.resultado === r.value ? 'btn-primary' : 'btn-soft'}`}
                    aria-pressed={form.resultado === r.value}>
                    <i aria-hidden="true" className={`bi ${r.icon} fs-4`} style={form.resultado === r.value ? undefined : { color: r.accent }} />
                    <span className="small">{r.label}</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
          <Field id="e-obs" label="Observaciones">
            <textarea id="e-obs" rows="2" className="form-control" value={form.observaciones} onChange={set('observaciones')} />
          </Field>
          <Field id="e-evi" label="Evidencia" hint="Texto con lo observado; podrás agregar enlaces después." error={errores.evidencia}>
            <textarea id="e-evi" rows="2" className="form-control" value={form.evidencia} onChange={set('evidencia')} />
          </Field>
        </form>
      )}
    </Modal>
  );
}

function Evidencias({ ejecucion, onCambio }) {
  const { slug } = useProyecto();
  const [form, setForm] = useState({ tipo: 'enlace', contenido: '' });
  const { errores, error, enviando, enviar } = useEnvio();
  const agregar = async (e) => {
    e.preventDefault();
    const res = await enviar(() => evApi.create(slug, { ejecucionId: ejecucion.id, tipo: form.tipo, contenido: form.contenido.trim() }));
    if (res) { setForm({ ...form, contenido: '' }); onCambio(); }
  };
  return (
    <div className="mt-2">
      {ejecucion.evidencias.map((ev) => (
        <div key={ev.id} className="qf-finding mb-1">
          <i aria-hidden="true" className={`bi ${ev.tipo === 'enlace' ? 'bi-link-45deg' : 'bi-chat-left-text'}`} />
          <div className="text-break">{ev.tipo === 'enlace' ? <a href={ev.contenido} target="_blank" rel="noopener noreferrer">{ev.contenido}</a> : ev.contenido}</div>
        </div>
      ))}
      <form onSubmit={agregar} className="d-flex gap-2 mt-2" noValidate>
        <select className="form-select form-select-sm w-auto" value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })} aria-label="Tipo de evidencia">
          <option value="enlace">Enlace</option><option value="texto">Texto</option>
        </select>
        <input className={`form-control form-control-sm ${errores.contenido ? 'is-invalid' : ''}`} value={form.contenido} onChange={(e) => setForm({ ...form, contenido: e.target.value })} placeholder={form.tipo === 'enlace' ? 'https://…' : 'Descripción'} aria-label="Evidencia" />
        <button type="submit" className="btn btn-soft btn-sm" disabled={enviando || !form.contenido.trim()}>Agregar</button>
      </form>
      {(errores.contenido || error) && <div className="invalid-feedback d-block">{errores.contenido || error}</div>}
    </div>
  );
}

function CasoDetalle({ casoId, versiones, onClose, onEditar, onCambio }) {
  const { slug, ruta } = useProyecto();
  const { data: caso, cargando, recargar } = useCarga(() => api.get(slug, casoId), [slug, casoId]);
  const [ejecutar, setEjecutar] = useState(false);
  const [abierta, setAbierta] = useState(null);
  const { data: detalle, recargar: recargarDetalle } = useCarga(() => (abierta ? ejApi.get(slug, abierta) : Promise.resolve(null)), [slug, abierta]);
  const [defectoDe, setDefectoDe] = useState(null);
  const [aviso, setAviso] = useState('');
  const vNombre = Object.fromEntries(versiones.map((v) => [v.id, v.nombre]));

  const registrada = async (ej) => {
    setEjecutar(false);
    await recargar();
    onCambio();
    const cerrados = ej.defectosCerrados?.length ? ` Se cerraron automáticamente: ${ej.defectosCerrados.map((d) => d.codigo).join(', ')}.` : '';
    setAviso(`${ej.codigo} registrada como ${RESULTADOS[ej.resultado].label.toLowerCase()}.${cerrados}`);
    if (ej.resultado !== 'aprobado') setDefectoDe(ej);
  };

  return (
    <Modal title={caso ? `${caso.codigo} · ${caso.titulo}` : 'Caso de prueba'} icon="bi-check2-square" accent="#00c2a8" size="modal-xl" onClose={onClose}
      footer={caso && <><button type="button" className="btn btn-soft" onClick={() => onEditar(caso)}><i aria-hidden="true" className="bi bi-pencil me-1" />Editar</button><button type="button" className="btn btn-primary" onClick={() => setEjecutar(true)}><i aria-hidden="true" className="bi bi-play-fill me-1" />Ejecutar</button></>}>
      {cargando || !caso ? <Spinner /> : (
        <div className="row g-4">
          <div className="col-12 col-lg-5">
            <Alert onClose={() => setAviso('')}>{aviso}</Alert>
            <div className="small text-body-secondary mb-1">Historia</div>
            <div className="fw-semibold mb-3">{caso.requerimiento ? `${caso.requerimiento.codigo} · ${caso.requerimiento.titulo}` : '—'}</div>
            {caso.precondiciones && <><div className="small text-body-secondary mb-1">Precondiciones</div><p>{caso.precondiciones}</p></>}
            <div className="small text-body-secondary mb-1">Pasos</div>
            <ol className="qf-step-list mb-3">
              {caso.pasos.map((p, i) => <li key={i}><div>{p.accion}{p.datos && <div className="small text-body-secondary qf-mono">{p.datos}</div>}</div></li>)}
            </ol>
            <div className="small text-body-secondary mb-1">Resultado esperado</div>
            <p className="mb-0">{caso.resultadoEsperado}</p>
          </div>
          <div className="col-12 col-lg-7">
            <h3 className="h6">Historial de ejecuciones</h3>
            {!caso.ejecuciones.length && <p className="text-body-secondary small">Aún no se ha ejecutado.</p>}
            <div className="d-grid gap-2">
              {caso.ejecuciones.map((e) => (
                <div key={e.id} className="border rounded-3 p-2">
                  <div className="d-flex flex-wrap align-items-center gap-2 qf-click" onClick={() => setAbierta(abierta === e.id ? null : e.id)}>
                    <span className="qf-mono fw-semibold">{e.codigo}</span>
                    <Tag item={RESULTADOS[e.resultado]} />
                    <span className="small text-body-secondary">{vNombre[e.versionId]} · {fecha(e.fecha, true)} · {e.ejecutadoPor?.nombre}</span>
                    <i aria-hidden="true" className={`bi ms-auto ${abierta === e.id ? 'bi-chevron-up' : 'bi-chevron-down'}`} />
                  </div>
                  {abierta === e.id && detalle?.id === e.id && (
                    <div className="mt-2 small">
                      {detalle.observaciones && <p className="mb-1">{detalle.observaciones}</p>}
                      {detalle.defectos.map((d) => (
                        <Link key={d.id} to={ruta(`/defectos?id=${d.id}`)} className="qf-chip me-1 mb-1"><i aria-hidden="true" className="bi bi-bug" />{d.codigo} · <Tag item={ESTADOS_DEFECTO[d.estado]} /></Link>
                      ))}
                      <Evidencias ejecucion={detalle} onCambio={recargarDetalle} />
                      {e.resultado !== 'aprobado' && <button type="button" className="btn btn-soft btn-sm mt-2" onClick={() => setDefectoDe(e)}><i aria-hidden="true" className="bi bi-bug me-1" />Registrar defecto</button>}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      {ejecutar && <EjecutarForm caso={caso} versiones={versiones} onClose={() => setEjecutar(false)} onRegistrada={registrada} />}
      {defectoDe && <DefectoForm ejecucion={defectoDe} caso={caso} onClose={() => setDefectoDe(null)} onCreado={(d) => { setDefectoDe(null); setAviso(`Defecto ${d.codigo} registrado.`); recargarDetalle(); onCambio(); }} />}
    </Modal>
  );
}

// M03 · Casos de prueba y ejecuciones del proyecto activo.
export default function CasosPage() {
  const { activo, versiones, puedeAdministrar } = useProyecto();
  const [filtros, setFiltros] = useState({ requerimientoId: '', versionId: '', q: '' });
  const pid = activo?.slug;
  const { data: historias } = useCarga(() => (pid ? huApi.list(pid) : Promise.resolve([])), [pid]);
  const { data, cargando, error, recargar } = useCarga(
    () => (pid ? api.list(pid, { versionId: filtros.versionId }) : Promise.resolve([])),
    [pid, filtros.versionId],
  );
  const [form, setForm] = useState(null);
  const [detalle, setDetalle] = useState(null);
  const [aviso, setAviso] = useState('');
  const [errorAccion, setErrorAccion] = useState('');

  if (!activo) return <><PageHeader title="Casos y ejecuciones" /><SinProyecto /></>;

  const q = filtros.q.trim().toLowerCase();
  const visibles = (data || []).filter((c) => (!filtros.requerimientoId || c.requerimientoId === filtros.requerimientoId)
    && (!q || `${c.codigo} ${c.titulo}`.toLowerCase().includes(q)));
  const cuenta = (r) => visibles.filter((c) => c.ultimaEjecucion?.resultado === r).length;

  const eliminar = async (c) => {
    if (!window.confirm(`¿Eliminar ${c.codigo}?`)) return;
    setErrorAccion('');
    try { await api.remove(pid, c.id); await recargar(); setAviso(`${c.codigo} eliminado.`); } catch (err) { setErrorAccion(err.message); }
  };

  return (
    <>
      <PageHeader title="Casos y ejecuciones" subtitle={`Proyecto ${activo.nombre}`}
        actions={<button type="button" className="btn btn-primary" disabled={!historias?.length} onClick={() => setForm('nuevo')} title={historias?.length ? undefined : 'Primero crea una historia de usuario'}><i aria-hidden="true" className="bi bi-plus-lg me-1" />Nuevo caso</button>} />
      <div className="row g-3 mb-4">
        <div className="col-6 col-xl-3"><Stat label="Casos" value={visibles.length} icon="bi-check2-square" accent="#00c2a8" /></div>
        <div className="col-6 col-xl-3"><Stat label="Aprobados" value={cuenta('aprobado')} icon="bi-check-circle-fill" accent="#0aac23" hint="Última ejecución" /></div>
        <div className="col-6 col-xl-3"><Stat label="Fallidos" value={cuenta('fallido')} icon="bi-x-circle-fill" accent="#dc3c3d" hint="Última ejecución" /></div>
        <div className="col-6 col-xl-3"><Stat label="Sin ejecutar" value={visibles.filter((c) => !c.ultimaEjecucion).length} icon="bi-hourglass" accent="#a3a6bf" /></div>
      </div>
      <Alert onClose={() => setAviso('')}>{aviso}</Alert>
      <Alert tipo="danger" onClose={() => setErrorAccion('')}>{error || errorAccion}</Alert>
      <div className="qf-card overflow-hidden">
        <div className="p-3 border-bottom d-flex flex-wrap gap-2">
          <input type="search" className="form-control" style={{ maxWidth: 260 }} placeholder="Buscar caso" value={filtros.q} onChange={(e) => setFiltros({ ...filtros, q: e.target.value })} aria-label="Buscar caso" />
          <select className="form-select" style={{ maxWidth: 260 }} value={filtros.requerimientoId} onChange={(e) => setFiltros({ ...filtros, requerimientoId: e.target.value })} aria-label="Filtrar por historia">
            <option value="">Todas las historias</option>
            {(historias || []).map((h) => <option key={h.id} value={h.id}>{h.codigo} · {h.titulo}</option>)}
          </select>
          <select className="form-select" style={{ maxWidth: 220 }} value={filtros.versionId} onChange={(e) => setFiltros({ ...filtros, versionId: e.target.value })} aria-label="Última ejecución en la versión">
            <option value="">Cualquier versión</option>
            {versiones.map((v) => <option key={v.id} value={v.id}>Ejecución en {v.nombre}</option>)}
          </select>
        </div>
        {cargando ? <Spinner /> : !visibles.length ? (
          <EmptyState icon="bi-check2-square" accent="#00c2a8" title="Sin casos de prueba">{historias?.length ? 'Crea un caso asociado a una historia.' : 'Primero crea una historia de usuario en el proyecto.'}</EmptyState>
        ) : (
          <div className="table-responsive">
            <table className="table qf-table align-middle">
              <thead><tr><th>Caso</th><th>Historia</th><th>Prioridad</th><th>Última ejecución</th><th className="text-end">Acciones</th></tr></thead>
              <tbody>
                {visibles.map((c) => (
                  <tr key={c.id}>
                    <td className="qf-click" onClick={() => setDetalle(c.id)}>
                      <div className="fw-semibold"><span className="qf-mono text-body-secondary me-2">{c.codigo}</span>{c.titulo}</div>
                      <div className="small text-body-secondary">{c.pasos.length} paso(s) · {c.totalEjecuciones} ejecución(es)</div>
                    </td>
                    <td className="small">{c.requerimiento?.codigo}</td>
                    <td><Tag item={PRIORIDADES[c.prioridad]} /></td>
                    <td>{c.ultimaEjecucion ? <><Tag item={RESULTADOS[c.ultimaEjecucion.resultado]} /><div className="small text-body-secondary">{fecha(c.ultimaEjecucion.fecha)}</div></> : <span className="small text-body-secondary">Sin ejecutar</span>}</td>
                    <td className="text-end text-nowrap">
                      <button type="button" className="btn btn-soft btn-sm me-1" onClick={() => setDetalle(c.id)}><i aria-hidden="true" className="bi bi-play-fill" /> Abrir</button>
                      {puedeAdministrar && <button type="button" className="btn btn-ghost btn-icon text-danger" onClick={() => eliminar(c)} aria-label={`Eliminar ${c.codigo}`}><i aria-hidden="true" className="bi bi-trash" /></button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {form && <CasoForm historias={historias || []} caso={form === 'nuevo' ? null : form} onClose={() => setForm(null)} onGuardado={(c) => { setForm(null); recargar(); setAviso(`${c.codigo} guardado.`); setDetalle(c.id); }} />}
      {detalle && !form && <CasoDetalle casoId={detalle} versiones={versiones} onClose={() => setDetalle(null)} onEditar={(c) => setForm(c)} onCambio={recargar} />}
    </>
  );
}
