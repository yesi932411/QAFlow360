import { useEffect, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { Alert, CrearEnLinea, EmptyState, Field, FiltrosActivos, Modal, Spinner, Tag } from '../../components/ui.jsx';
import { AvisoArchivo, CargarArchivo, VistaPrevia } from '../../components/Importar.jsx';
import { useCarga, useEnvio } from '../../hooks.js';
import { useProyecto } from '../../context/ProyectoContext.jsx';
import { useAvisos } from '../../context/AvisosContext.jsx';
import { reglas, validar } from '../../services/validation.js';
import { PRIORIDADES, fecha, opciones } from '../../services/catalogos.js';
import { historias as api } from '../../services/qaflow.service.js';
import { camposDe, erroresDeCampo, importados } from '../../services/importacion.js';

const AUDITORIA = {
  sin_hallazgos: { label: 'Sin hallazgos', accent: '#0aac23', icon: 'bi-shield-check' },
  con_advertencias: { label: 'Advertencias', accent: '#fbb315', icon: 'bi-exclamation-triangle-fill' },
  con_errores: { label: 'Errores', accent: '#dc3c3d', icon: 'bi-x-octagon-fill' },
};

function HistoriaForm({ versiones, historia, onClose, onGuardada, onImportadas }) {
  const { slug } = useProyecto();
  const [form, setForm] = useState({
    titulo: historia?.titulo || '',
    historia: historia?.historia || '',
    criterios: historia?.criterios?.length ? historia.criterios : [''],
    prioridad: historia?.prioridad || '',
    versionId: historia?.versionId || '',
  });
  const { errores, error, enviando, enviar, revisar, limpiar } = useEnvio();
  const set = (k) => (e) => { limpiar(k); setForm({ ...form, [k]: e.target.value }); };
  // Importar desde un documento: uno llena el formulario; varios abren la vista previa.
  const [leido, setLeido] = useState(null);
  const [vista, setVista] = useState(null);
  const [versionDefecto, setVersionDefecto] = useState('');
  const cargado = (r) => {
    if (r.elementos.length > 1) { setVersionDefecto(form.versionId); setVista(r); return; }
    const [el] = r.elementos;
    const d = camposDe(el.datos, ['titulo', 'historia', 'criterios', 'prioridad', 'versionId']);
    setForm({ ...form, ...d, ...(d.criterios ? { criterios: d.criterios.length ? d.criterios : [''] } : {}) });
    setLeido(r);
    revisar(erroresDeCampo(el.errores));
  };
  const crearImportada = (d) => api.create(slug, {
    titulo: d.titulo,
    ...(d.historia ? { historia: d.historia } : {}),
    ...(d.criterios?.length ? { criterios: d.criterios } : {}),
    ...(d.prioridad ? { prioridad: d.prioridad } : {}),
    ...((d.versionId || versionDefecto) ? { versionId: d.versionId || versionDefecto } : {}),
  });
  const setCriterio = (i, v) => { limpiar('criterios'); setForm({ ...form, criterios: form.criterios.map((c, j) => (j === i ? v : c)) }); };

  const submit = async (e) => {
    e.preventDefault();
    // La historia y los criterios vacíos los señala el auditor (RF03), no la validación.
    if (!revisar(validar(form, {
      titulo: [reglas.requerido('Escribe el título de la historia.'), reglas.largo(3, 150)],
      historia: [reglas.largo(1, 2000)],
      criterios: [(lista) => (lista.some((c) => c.trim().length > 500) ? 'Cada criterio admite máximo 500 caracteres.' : '')],
    }))) return;
    const data = {
      titulo: form.titulo.trim(),
      historia: form.historia.trim(),
      criterios: form.criterios.map((c) => c.trim()).filter(Boolean),
      // Al editar, vaciar la prioridad la quita (null); al crear, simplemente no se envía.
      ...(form.prioridad ? { prioridad: form.prioridad } : historia ? { prioridad: null } : {}),
      versionId: form.versionId || null,
    };
    const res = await enviar(() => (historia ? api.update(slug, historia.id, data) : api.create(slug, { ...data, ...(data.versionId ? {} : { versionId: undefined }) })));
    if (res) onGuardada(res);
  };

  if (vista) {
    return (
      <Modal title="Importar historias de usuario" icon="bi-journal-text" accent="#4facfe" size="modal-lg" onClose={onClose}>
        <VistaPrevia tipo="historias" leido={vista} crear={crearImportada} onVolver={() => setVista(null)} onTerminado={onImportadas}>
          <Field id="imp-version" label="Versión para las historias que no indican una" hint="Las que traen «Versión» en el archivo usan la suya.">
            <select id="imp-version" className="form-select" value={versionDefecto} onChange={(e) => setVersionDefecto(e.target.value)}>
              <option value="">Sin versión</option>
              {versiones.map((v) => <option key={v.id} value={v.id}>{v.nombre}</option>)}
            </select>
          </Field>
        </VistaPrevia>
      </Modal>
    );
  }

  return (
    <Modal title={historia ? `Editar ${historia.codigo}` : 'Nueva historia de usuario'} icon="bi-journal-text" accent="#4facfe" size="modal-lg" onClose={onClose}
      footer={<><button type="button" className="btn btn-ghost" onClick={onClose}>Cancelar</button><button type="submit" form="f-hu" className="btn btn-primary" disabled={enviando}>Guardar y auditar</button></>}>
      <form id="f-hu" onSubmit={submit} noValidate className="row g-3">
        {!historia && <div className="col-12"><CargarArchivo tipo="historias" onLeido={cargado} /></div>}
        {leido && <div className="col-12"><AvisoArchivo leido={leido} onClose={() => setLeido(null)} /></div>}
        <div className="col-12"><Alert tipo="danger">{error}</Alert></div>
        <Field id="hu-titulo" label="Título" error={errores.titulo} className="col-12">
          <input id="hu-titulo" className={`form-control ${errores.titulo ? 'is-invalid' : ''}`} value={form.titulo} onChange={set('titulo')} autoFocus />
        </Field>
        <Field id="hu-historia" label="Historia" error={errores.historia} className="col-12" hint="Formato sugerido: Como <rol> quiero <acción> para <beneficio>.">
          <textarea id="hu-historia" rows="3" className={`form-control ${errores.historia ? 'is-invalid' : ''}`} value={form.historia} onChange={set('historia')} placeholder="Como QA quiero… para…" />
        </Field>
        <div className="col-12">
          <label className="form-label">Criterios de aceptación</label>
          <div className="d-grid gap-2">
            {form.criterios.map((c, i) => (
              <div className="d-flex gap-2" key={i}>
                <span className="qf-chip align-self-center">{i + 1}</span>
                <input className="form-control" value={c} onChange={(e) => setCriterio(i, e.target.value)} placeholder="Dado… cuando… entonces…" aria-label={`Criterio ${i + 1}`} />
                <button type="button" className="btn btn-ghost btn-icon" onClick={() => setForm({ ...form, criterios: form.criterios.filter((_, j) => j !== i) })} aria-label={`Quitar criterio ${i + 1}`} disabled={form.criterios.length === 1}><i aria-hidden="true" className="bi bi-trash" /></button>
              </div>
            ))}
          </div>
          {errores.criterios && <div className="invalid-feedback d-block">{errores.criterios}</div>}
          <button type="button" className="btn btn-soft btn-sm mt-2" onClick={() => setForm({ ...form, criterios: [...form.criterios, ''] })}><i aria-hidden="true" className="bi bi-plus-lg me-1" />Agregar criterio</button>
        </div>
        <Field id="hu-prio" label="Prioridad" className="col-12 col-md-6" error={errores.prioridad}>
          <select id="hu-prio" className="form-select" value={form.prioridad} onChange={set('prioridad')}>
            <option value="">Sin prioridad</option>
            {opciones(PRIORIDADES).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </Field>
        <Field id="hu-version" label="Versión" className="col-12 col-md-6" error={errores.versionId} hint="Define el alcance del Quality Gate.">
          <select id="hu-version" className="form-select" value={form.versionId} onChange={set('versionId')}>
            <option value="">Sin versión</option>
            {versiones.map((v) => <option key={v.id} value={v.id}>{v.nombre}</option>)}
          </select>
        </Field>
      </form>
    </Modal>
  );
}

// Panel del auditor preventivo (RF03): hallazgos y marca de revisión por el QA.
function AuditorPanel({ historia, onClose, onCambio, onEditar, puedeEditar, puedeRevisar }) {
  const { slug } = useProyecto();
  const [comentario, setComentario] = useState('');
  const { error, enviando, enviar, setError } = useEnvio();
  const a = historia.auditoria;
  const revisar = async () => {
    if (comentario.trim().length > 500) { setError('El comentario admite máximo 500 caracteres.'); return; }
    const res = await enviar(() => api.revisar(slug, historia.id, comentario.trim()));
    if (res) onCambio(res, `${historia.codigo} marcada como revisada.`);
  };
  return (
    <Modal title={`${historia.codigo} · ${historia.titulo}`} icon="bi-shield-check" accent="#a55eea" size="modal-lg" onClose={onClose}
      footer={puedeEditar && <button type="button" className="btn btn-soft" onClick={onEditar}><i aria-hidden="true" className="bi bi-pencil me-1" />Editar historia</button>}>
      <Alert tipo="danger">{error}</Alert>
      <p className="mb-2">{historia.historia || <span className="text-body-secondary fst-italic">Sin descripción</span>}</p>
      <ol className="small text-body-secondary mb-4">{historia.criterios.map((c, i) => <li key={i}>{c}</li>)}</ol>

      <div className="d-flex align-items-center justify-content-between mb-2">
        <h3 className="h6 mb-0">Auditor preventivo</h3>
        <Tag item={AUDITORIA[a.estado]} />
      </div>
      <p className="small text-body-secondary">Reglas deterministas: no reemplazan el criterio del QA.</p>
      {!a.hallazgos.length && <div className="qf-finding"><i aria-hidden="true" className="bi bi-check-circle-fill text-success" />La historia cumple todas las reglas.</div>}
      <div className="d-grid gap-2">
        {a.hallazgos.map((h, i) => (
          <div key={i} className={`qf-finding ${h.nivel}`}>
            <i aria-hidden="true" className={`bi ${h.nivel === 'error' ? 'bi-x-octagon-fill text-danger' : 'bi-exclamation-triangle-fill text-warning'}`} />
            <div><span className="fw-semibold qf-mono me-2">{h.regla}</span>{h.mensaje}</div>
          </div>
        ))}
      </div>

      <hr />
      {a.revisada ? (
        <div className="qf-finding"><i aria-hidden="true" className="bi bi-person-check-fill text-success" />
          <div>Revisada por <b>{a.revisadoPorNombre}</b> el {fecha(a.revisadoEn, true)}{a.comentario && <> · “{a.comentario}”</>}</div>
        </div>
      ) : !puedeRevisar ? (
        <p className="small text-body-secondary mb-0">Aún no la revisa nadie del equipo de calidad.</p>
      ) : (
        <div className="d-flex flex-wrap gap-2">
          <input className="form-control flex-grow-1" style={{ minWidth: 200, flexBasis: 0 }} placeholder="Comentario de la revisión (opcional)" value={comentario} onChange={(e) => setComentario(e.target.value)} aria-label="Comentario" />
          <button type="button" className="btn btn-primary" onClick={revisar} disabled={enviando}><i aria-hidden="true" className="bi bi-check2-all me-1" />Marcar como revisada</button>
        </div>
      )}
    </Modal>
  );
}

export default function HistoriasTab({ versiones }) {
  const { slug, puede, ruta } = useProyecto();
  const [version, setVersion] = useState('');
  const [form, setForm] = useState(null);     // null | 'nueva' | historia
  const [params, setParams] = useSearchParams();
  const hu = params.get('hu');
  const { state, key } = useLocation();
  const [pedidoVisto, setPedidoVisto] = useState(null);
  if (state?.crear === 'historia' && key !== pedidoVisto && puede('historias:crear')) { setPedidoVisto(key); setForm('nueva'); }
  const { data, setData, cargando, error, recargar } = useCarga(() => api.list(slug, version || undefined), [slug, version]);
  const [panel, setPanel] = useState(null);
  const { exito, confirmar } = useAvisos();
  const [errorAccion, setErrorAccion] = useState('');
  const vNombre = Object.fromEntries(versiones.map((v) => [v.id, v.nombre]));
  const verHu = (h) => ({ label: `Ver ${h.codigo}`, to: ruta(`/proyecto?hu=${h.codigo}`) });

  // Enlace directo a una historia (búsqueda Ctrl+K, avisos): abre su panel del auditor.
  // Se busca entre todas (sin el filtro de versión), y luego se quita ?hu= de la dirección.
  useEffect(() => {
    if (!hu) return undefined;
    let vigente = true;
    api.list(slug).then((todas) => {
      if (!vigente) return;
      const h = todas.find((x) => x.codigo === hu);
      if (h) setPanel(h); else setErrorAccion(`La historia ${hu} no existe en este proyecto.`);
      setParams((p) => { p.delete('hu'); return p; }, { replace: true });
    }).catch((err) => vigente && setErrorAccion(err.message));
    return () => { vigente = false; };
  }, [hu, slug, setParams]);

  const crearEnLinea = async (titulo) => {
    const h = await api.create(slug, { titulo, ...(version ? { versionId: version } : {}) });
    await recargar();
    exito(`${h.codigo} creada. Complétala para que el auditor no la marque.`, verHu(h));
  };

  const reemplazar = (h) => setData((prev) => prev.map((x) => (x.id === h.id ? h : x)));
  const eliminar = async (h) => {
    if (!await confirmar({ titulo: `Eliminar ${h.codigo}`, mensaje: `¿Eliminar la historia "${h.titulo}"? Solo es posible si no tiene casos de prueba.`, confirmar: 'Eliminar' })) return;
    setErrorAccion('');
    try { await api.remove(slug, h.id); await recargar(); exito(`${h.codigo} eliminada.`); } catch (err) { setErrorAccion(err.message); }
  };

  return (
    <>
      <div className="d-flex flex-wrap gap-2 justify-content-between align-items-center mb-3">
        <select className="form-select" style={{ maxWidth: 220 }} value={version} onChange={(e) => setVersion(e.target.value)} aria-label="Filtrar por versión">
          <option value="">Todas las versiones</option>
          {versiones.map((v) => <option key={v.id} value={v.id}>{v.nombre}</option>)}
        </select>
        {puede('historias:crear') && <button type="button" className="btn btn-primary" onClick={() => setForm('nueva')}><i aria-hidden="true" className="bi bi-plus-lg me-1" />Nueva historia</button>}
      </div>
      <Alert tipo="danger" onClose={() => setErrorAccion('')}>{error || errorAccion}</Alert>
      <div className="qf-card overflow-hidden">
        {!cargando && (data?.length > 0 || version) && (
          <FiltrosActivos resumen={`${data?.length || 0} historia(s)`} onLimpiar={() => setVersion('')}
            activos={version ? [{ clave: 'v', texto: `Versión: ${vNombre[version] || '…'}`, quitar: () => setVersion('') }] : []} />
        )}
        {cargando ? <Spinner /> : !data?.length && version ? (
          <EmptyState icon="bi-funnel" accent="#4facfe" title="Ninguna historia en esta versión">
            <button type="button" className="btn btn-link p-0" onClick={() => setVersion('')}>Limpiar filtros</button>
          </EmptyState>
        ) : !data?.length ? (
          <EmptyState icon="bi-journal-text" accent="#4facfe" title="Sin historias de usuario">{puede('historias:crear') ? 'Crea la primera: el auditor la revisará al guardarla.' : 'Aún no hay historias en este proyecto.'}</EmptyState>
        ) : (
          <div className="table-responsive">
            <table className="table qf-table align-middle">
              <thead><tr><th>Historia</th><th>Prioridad</th><th>Versión</th><th>Auditor</th><th className="text-end">Acciones</th></tr></thead>
              <tbody>
                {data.map((h) => (
                  <tr key={h.id}>
                    <td className="qf-click" onClick={() => setPanel(h)}>
                      <div className="fw-semibold"><span className="qf-mono text-body-secondary me-2">{h.codigo}</span>{h.titulo}</div>
                      <div className="small text-body-secondary">{h.criterios.length} criterio(s)</div>
                    </td>
                    <td><Tag item={PRIORIDADES[h.prioridad]} fallback="—" /></td>
                    <td className="small">{vNombre[h.versionId] || <span className="text-body-secondary">—</span>}</td>
                    <td>
                      <button type="button" className="btn btn-link p-0 text-decoration-none" onClick={() => setPanel(h)}>
                        <Tag item={AUDITORIA[h.auditoria.estado]} />
                      </button>
                      {h.auditoria.revisada && <i role="img" className="bi bi-person-check-fill text-success ms-2" title="Revisada por QA" aria-label="Revisada por QA" />}
                    </td>
                    <td className="text-end text-nowrap">
                      {puede('historias:editar') && <button type="button" className="btn btn-ghost btn-icon" onClick={() => setForm(h)} aria-label={`Editar ${h.codigo}`} title="Editar"><i aria-hidden="true" className="bi bi-pencil" /></button>}
                      {puede('historias:eliminar') && <button type="button" className="btn btn-ghost btn-icon text-danger" onClick={() => eliminar(h)} aria-label={`Eliminar ${h.codigo}`} title="Eliminar"><i aria-hidden="true" className="bi bi-trash" /></button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!cargando && puede('historias:crear') && <CrearEnLinea id="hu-en-linea" texto="Nueva historia" onCrear={crearEnLinea} />}
      </div>
      {form && (
        <HistoriaForm versiones={versiones} historia={form === 'nueva' ? null : form} onClose={() => setForm(null)}
          onImportadas={(n) => { setForm(null); recargar(); if (n) exito(importados('historias', n)); }}
          onGuardada={(h) => { setForm(null); if (form === 'nueva') recargar(); else reemplazar(h); exito(`${h.codigo} guardada y auditada.`, verHu(h)); setPanel(h); }} />
      )}
      {panel && <AuditorPanel historia={panel} onClose={() => setPanel(null)} onCambio={(h, mensaje) => { reemplazar(h); setPanel(h); exito(mensaje); }} onEditar={() => { setForm(panel); setPanel(null); }}
        puedeEditar={puede('historias:editar')} puedeRevisar={puede('historias:revisar')} />}
    </>
  );
}
