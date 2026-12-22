import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Galeria, ZonaImagenes } from '../components/Imagenes.jsx';
import { Alert, EmptyState, Field, Modal, PageHeader, SinProyecto, Spinner, Stat, Tag } from '../components/ui.jsx';
import { useAvisos } from '../context/AvisosContext.jsx';
import { useProyecto } from '../context/ProyectoContext.jsx';
import { useCarga, useEnvio, useImagenesPegadas } from '../hooks.js';
import { ESTADOS_DEFECTO, PRIORIDADES, RESULTADOS, SEVERIDADES, TRANSICIONES_DEFECTO, fecha, opciones } from '../services/catalogos.js';
import { reglas, validar } from '../services/validation.js';

// Pasar a cerrado o rechazado no se hace a la ligera: se confirma.
const CONFIRMAR_ESTADO = {
  cerrado: 'El defecto quedará cerrado sin una reprueba registrada. ¿Continuar?',
  rechazado: 'El defecto quedará descartado (no es un error real o no se corregirá). ¿Continuar?',
};

// Reprueba del caso desde el defecto resuelto: aprobada lo cierra, fallida lo reabre.
function RepruebaForm({ defecto, onClose, onHecha }) {
  const { slug, versiones } = useProyecto();
  const [form, setForm] = useState({
    versionId: versiones.find((v) => v.estado === 'en_pruebas')?.id || defecto.versionId || versiones[0]?.id || '',
    resultado: '', observaciones: '', evidencia: '',
  });
  const imagenes = useImagenesPegadas();
  const { errores, error, enviando, enviar, revisar, limpiar } = useEnvio();
  const set = (k) => (e) => { limpiar(k); setForm({ ...form, [k]: e.target.value }); };
  const submit = async (e) => {
    e.preventDefault();
    if (!revisar(validar(form, {
      versionId: [reglas.requerido('Elige la versión en la que repruebas.')],
      resultado: [reglas.requerido('Indica si la reprueba fue aprobada o fallida.')],
      observaciones: [reglas.largo(1, 2000)],
      evidencia: [reglas.largo(1, 5000)],
    }))) return;
    const res = await enviar(() => api.reprueba(slug, defecto.id, {
      versionId: form.versionId, resultado: form.resultado,
      ...(form.observaciones.trim() ? { observaciones: form.observaciones.trim() } : {}),
      ...(form.evidencia.trim() ? { evidencia: form.evidencia.trim() } : {}),
      ...(imagenes.ids.length ? { imagenes: imagenes.ids } : {}),
    }));
    if (res) onHecha(res);
  };
  return (
    <Modal title={`Reprueba de ${defecto.caso?.codigo || 'caso'} · ${defecto.codigo}`} icon="bi-arrow-repeat" accent="#00c2a8" onClose={onClose}
      footer={<><button type="button" className="btn btn-ghost" onClick={onClose}>Cancelar</button><button type="submit" form="f-rep" className="btn btn-primary" disabled={enviando || imagenes.subiendo}>{imagenes.subiendo ? 'Subiendo imágenes…' : 'Registrar reprueba'}</button></>}>
      <form id="f-rep" onSubmit={submit} onPaste={imagenes.onPaste} noValidate className="d-grid gap-3">
        <Alert tipo="danger">{error}</Alert>
        <p className="small text-body-secondary mb-0">Se registra una ejecución nueva del caso. <b>Aprobada</b> cierra el defecto; <b>fallida</b> lo reabre.</p>
        <Field id="r-ver" label="Versión" error={errores.versionId}>
          <select id="r-ver" className={`form-select ${errores.versionId ? 'is-invalid' : ''}`} value={form.versionId} onChange={set('versionId')}>
            {versiones.map((v) => <option key={v.id} value={v.id}>{v.nombre}</option>)}
          </select>
        </Field>
        <div>
          <span className="form-label d-block">Resultado de la reprueba</span>
          <div className="row g-2" role="group" aria-label="Resultado de la reprueba">
            {['aprobado', 'fallido'].map((r) => (
              <div className="col-6" key={r}>
                <button type="button" onClick={() => { limpiar('resultado'); setForm({ ...form, resultado: r }); }} aria-pressed={form.resultado === r}
                  className={`btn w-100 d-flex flex-column align-items-center py-2 ${form.resultado === r ? 'btn-primary' : 'btn-soft'} ${errores.resultado ? 'border-danger' : ''}`}>
                  <i aria-hidden="true" className={`bi ${RESULTADOS[r].icon} fs-4`} style={form.resultado === r ? undefined : { color: RESULTADOS[r].accent }} />
                  <span className="small">{r === 'aprobado' ? 'Aprobada' : 'Fallida'}</span>
                </button>
              </div>
            ))}
          </div>
          {errores.resultado && <div className="invalid-feedback d-block">{errores.resultado}</div>}
        </div>
        <Field id="r-obs" label="Observaciones" error={errores.observaciones}>
          <textarea id="r-obs" rows="2" className={`form-control ${errores.observaciones ? 'is-invalid' : ''}`} value={form.observaciones} onChange={set('observaciones')} />
        </Field>
        <Field id="r-evi" label="Evidencia" error={errores.evidencia} hint="Lo observado. Puedes pegar capturas (Ctrl+V).">
          <textarea id="r-evi" rows="2" className={`form-control ${errores.evidencia ? 'is-invalid' : ''}`} value={form.evidencia} onChange={set('evidencia')} />
        </Field>
        <ZonaImagenes id="r-img" imagenes={imagenes} label="Capturas de la reprueba" />
      </form>
    </Modal>
  );
}
import { defectos as api } from '../services/qaflow.service.js';

function DefectoDetalle({ id, onClose, onCambio }) {
  const { slug, puede } = useProyecto();
  const { exito, confirmar } = useAvisos();
  const cambiaEstado = puede('defectos:cambiar_estado');
  const comenta = puede('defectos:comentar');
  const edita = puede('defectos:editar');
  const { data: d, setData, cargando } = useCarga(() => api.get(slug, id), [slug, id]);
  const [comentario, setComentario] = useState('');
  const [editar, setEditar] = useState(null);
  const [reprueba, setReprueba] = useState(false);
  const { errores, error, enviando, enviar, revisar } = useEnvio();

  const guardar = async (cambios, mensaje) => {
    const res = await enviar(() => api.update(slug, id, cambios));
    if (res) { setData({ ...d, ...res }); setComentario(''); setEditar(null); exito(mensaje); onCambio(); }
    return res;
  };
  // Capturas agregadas después de registrar el defecto (requiere editar).
  const nuevas = useImagenesPegadas({
    onSubida: async (img) => { await guardar({ imagenes: [...(d.imagenes || []), img.id] }, `Imagen agregada a ${d.codigo}.`); },
  });
  const quitarImagen = async (imgId) => {
    if (!await confirmar({ titulo: 'Quitar imagen', mensaje: `¿Quitar esta imagen de ${d.codigo}?`, confirmar: 'Quitar' })) return;
    await guardar({ imagenes: (d.imagenes || []).filter((x) => x !== imgId) }, 'Imagen quitada del defecto.');
  };
  const cambiarEstado = async (e) => {
    if (CONFIRMAR_ESTADO[e] && !await confirmar({ titulo: `Pasar ${d.codigo} a ${ESTADOS_DEFECTO[e].label.toLowerCase()}`, mensaje: CONFIRMAR_ESTADO[e], confirmar: ESTADOS_DEFECTO[e].label })) return;
    await guardar({ estado: e, ...(comentario.trim() ? { comentario: comentario.trim() } : {}) }, `${d.codigo} pasó a ${ESTADOS_DEFECTO[e].label.toLowerCase()}.`);
  };
  const comentar = async () => {
    if (!revisar(validar({ comentario }, { comentario: [reglas.requerido('Escribe el comentario.'), reglas.largo(1, 500)] }))) return;
    await guardar({ comentario: comentario.trim() }, 'Comentario agregado.');
  };
  const eliminar = async () => {
    if (!await confirmar({ titulo: `Eliminar ${d.codigo}`, mensaje: `¿Eliminar el defecto "${d.titulo}" y su historial? No se puede deshacer.`, confirmar: 'Eliminar' })) return;
    const ok = await enviar(() => api.remove(slug, id).then(() => true));
    if (ok) { exito(`${d.codigo} eliminado.`); onCambio(); onClose(); }
  };
  const repruebaHecha = ({ ejecucion, defecto }) => {
    setReprueba(false);
    setData(defecto);
    exito(ejecucion.resultado === 'aprobado'
      ? `Reprueba ${ejecucion.codigo} aprobada: ${defecto.codigo} quedó cerrado.`
      : `Reprueba ${ejecucion.codigo} fallida: ${defecto.codigo} se reabrió.`);
    onCambio();
  };

  return (
    <Modal title={d ? `${d.codigo} · ${d.titulo}` : 'Defecto'} icon="bi-bug-fill" accent="#ff5c7a" size="modal-lg" onClose={onClose}
      footer={d && puede('defectos:eliminar') && <button type="button" className="btn btn-ghost text-danger me-auto" onClick={eliminar}><i aria-hidden="true" className="bi bi-trash me-1" />Eliminar</button>}>
      {cargando || !d ? <Spinner /> : (
        <div className="row g-4">
          <div className="col-12 col-md-7">
            <Alert tipo="danger">{error}</Alert>
            <div className="d-flex flex-wrap gap-2 mb-3">
              <Tag item={ESTADOS_DEFECTO[d.estado]} /><Tag item={SEVERIDADES[d.severidad]} />
              <span className="qf-pill" style={{ '--accent': PRIORIDADES[d.prioridad].accent }}>Prioridad {PRIORIDADES[d.prioridad].label.toLowerCase()}</span>
            </div>
            <p>{d.descripcion || <span className="text-body-secondary fst-italic">Sin descripción</span>}</p>
            {(d.imagenes?.length > 0 || edita) && (
              <div className="mb-3">
                <div className="small text-body-secondary mb-1"><i aria-hidden="true" className="bi bi-image me-1" />Capturas ({d.imagenes?.length || 0})</div>
                <Galeria ids={d.imagenes || []} onQuitar={edita ? quitarImagen : undefined} />
                {edita && <div className="mt-2"><ZonaImagenes id="dd-img" imagenes={nuevas} label="" compacta ayuda="Agrega capturas: pega con Ctrl+V, arrastra o" /></div>}
              </div>
            )}
            <div className="small text-body-secondary mb-3">
              Caso <b>{d.caso?.codigo}</b> · ejecución <b>{d.ejecucion?.codigo}</b> · reportado por {d.reportadoPor?.nombre} el {fecha(d.creadoEn)}
            </div>

            {(cambiaEstado || comenta) && <>
            <h3 className="h6">{cambiaEstado ? 'Cambiar estado' : 'Comentar'}</h3>
            <input className={`form-control form-control-sm ${errores.comentario ? 'is-invalid' : 'mb-2'}`} placeholder={cambiaEstado ? 'Comentario (opcional)' : 'Comentario'} value={comentario} onChange={(e) => setComentario(e.target.value)} aria-label="Comentario del cambio" maxLength={500} />
            {errores.comentario && <div className="invalid-feedback d-block mb-2">{errores.comentario}</div>}
            <div className="d-flex flex-wrap gap-2 mb-3">
              {cambiaEstado && TRANSICIONES_DEFECTO[d.estado].map((e) => (
                <button key={e} type="button" className="btn btn-soft btn-sm" disabled={enviando} onClick={() => cambiarEstado(e)}>
                  <i aria-hidden="true" className={`bi ${ESTADOS_DEFECTO[e].icon} me-1`} style={{ color: ESTADOS_DEFECTO[e].accent }} />{ESTADOS_DEFECTO[e].label}
                </button>
              ))}
              {comenta && <button type="button" className="btn btn-ghost btn-sm" disabled={enviando} onClick={comentar}><i aria-hidden="true" className="bi bi-chat-left-text me-1" />Solo comentar</button>}
            </div>
            </>}
            {d.estado === 'resuelto' && (
              <div className="alert alert-info d-flex flex-wrap align-items-center gap-2 py-2" role="note">
                <i aria-hidden="true" className="bi bi-info-circle-fill" />
                <div className="flex-grow-1">Pendiente de reprueba del caso {d.caso?.codigo}: si sale aprobada, este defecto se cierra automáticamente; si falla, se reabre.</div>
                {puede('ejecuciones:registrar') && <button type="button" className="btn btn-primary btn-sm" onClick={() => setReprueba(true)}><i aria-hidden="true" className="bi bi-arrow-repeat me-1" />Registrar reprueba</button>}
              </div>
            )}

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
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => guardar(editar, `Severidad y prioridad de ${d.codigo} actualizadas.`)} disabled={enviando}>Guardar</button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditar(null)}>Cancelar</button>
                </div>
              </div>
            ) : edita && (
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
      {reprueba && d && <RepruebaForm defecto={d} onClose={() => setReprueba(false)} onHecha={repruebaHecha} />}
    </Modal>
  );
}

// M04 · Defectos del proyecto activo, ordenados por severidad.
export default function DefectosPage() {
  const { activo, versiones } = useProyecto();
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
      {abierto && <DefectoDetalle id={abierto} onClose={() => abrir(null)} onCambio={recargar} />}
    </>
  );
}
