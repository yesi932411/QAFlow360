import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import DefectoForm from '../components/DefectoForm.jsx';
import { Galeria, ZonaImagenes } from '../components/Imagenes.jsx';
import { AvisoArchivo, CargarArchivo, VistaPrevia } from '../components/Importar.jsx';
import { camposDe, erroresDeCampo, importados } from '../services/importacion.js';
import { useAvisos } from '../context/AvisosContext.jsx';
import { Alert, CopiarEnlace, CrearEnLinea, EmptyState, Field, FiltrosActivos, Modal, PageHeader, SinProyecto, Spinner, Stat, Tag } from '../components/ui.jsx';
import { useProyecto } from '../context/ProyectoContext.jsx';
import { useCarga, useEnvio, useImagenesPegadas } from '../hooks.js';
import { ESTADOS_DEFECTO, PENDIENTE_REPRUEBA, PRIORIDADES, RESULTADOS, fecha, opciones } from '../services/catalogos.js';
import { reglas, validar } from '../services/validation.js';
import { casos as api, ejecuciones as ejApi, evidencias as evApi, historias as huApi } from '../services/qaflow.service.js';

function CasoForm({ historias, caso, inicial, onClose, onGuardado, onImportados }) {
  const { slug } = useProyecto();
  const [form, setForm] = useState({
    requerimientoId: caso?.requerimientoId || inicial?.requerimientoId || historias[0]?.id || '',
    titulo: caso?.titulo || inicial?.titulo || '', precondiciones: caso?.precondiciones || '',
    pasos: caso?.pasos?.length ? caso.pasos : [{ accion: '', datos: '' }],
    resultadoEsperado: caso?.resultadoEsperado || '', prioridad: caso?.prioridad || 'media',
  });
  const { errores, error, enviando, enviar, revisar, limpiar } = useEnvio();
  const set = (k) => (e) => { limpiar(k); setForm({ ...form, [k]: e.target.value }); };
  // Importar desde un documento: uno llena el formulario; varios abren la vista previa.
  const [leido, setLeido] = useState(null);
  const [vista, setVista] = useState(null);
  const cargado = (r) => {
    if (r.elementos.length > 1) { setVista(r); return; }
    const [el] = r.elementos;
    const d = camposDe(el.datos, ['titulo', 'precondiciones', 'pasos', 'resultadoEsperado', 'prioridad']);
    setForm({ ...form, ...d, ...(d.pasos ? { pasos: d.pasos.length ? d.pasos.map((p) => ({ accion: p.accion, datos: p.datos || '' })) : [{ accion: '', datos: '' }] } : {}) });
    setLeido(r);
    revisar(erroresDeCampo(el.errores));
  };
  const crearImportado = (d) => api.create(slug, {
    requerimientoId: form.requerimientoId, titulo: d.titulo, pasos: d.pasos, resultadoEsperado: d.resultadoEsperado,
    prioridad: d.prioridad || 'media', ...(d.precondiciones ? { precondiciones: d.precondiciones } : {}),
  });
  const setPaso = (i, k, v) => { limpiar('pasos'); setForm({ ...form, pasos: form.pasos.map((p, j) => (j === i ? { ...p, [k]: v } : p)) }); };
  const submit = async (e) => {
    e.preventDefault();
    const pasos = form.pasos.filter((p) => p.accion.trim()).map((p) => ({ accion: p.accion.trim(), ...(p.datos?.trim() ? { datos: p.datos.trim() } : {}) }));
    if (!revisar(validar({ ...form, pasos }, {
      requerimientoId: caso ? [] : [reglas.requerido('Elige la historia de usuario.')],
      titulo: [reglas.requerido('Escribe el título del caso.'), reglas.largo(3, 150)],
      precondiciones: [reglas.largo(1, 1000)],
      pasos: [reglas.requerido('Agrega al menos un paso con su acción.')],
      resultadoEsperado: [reglas.requerido('Describe el resultado esperado.'), reglas.largo(1, 1000)],
    }))) return;
    const data = { titulo: form.titulo.trim(), precondiciones: form.precondiciones.trim(), pasos, resultadoEsperado: form.resultadoEsperado.trim(), prioridad: form.prioridad };
    const res = await enviar(() => (caso ? api.update(slug, caso.id, data) : api.create(slug, { ...data, requerimientoId: form.requerimientoId })));
    if (res) onGuardado(res);
  };
  const selectorHu = (id) => (
    <Field id={id} label="Historia de usuario" error={errores.requerimientoId} className="col-12">
      <select id={id} className={`form-select ${errores.requerimientoId ? 'is-invalid' : ''}`} value={form.requerimientoId} onChange={set('requerimientoId')}>
        {historias.map((h) => <option key={h.id} value={h.id}>{h.codigo} · {h.titulo}</option>)}
      </select>
    </Field>
  );

  if (vista) {
    return (
      <Modal title="Importar casos de prueba" icon="bi-check2-square" accent="#00c2a8" size="modal-lg" onClose={onClose}>
        <VistaPrevia tipo="casos" leido={vista} crear={crearImportado} onVolver={() => setVista(null)} onTerminado={onImportados}>
          {selectorHu('imp-hu')}
        </VistaPrevia>
      </Modal>
    );
  }

  return (
    <Modal title={caso ? `Editar ${caso.codigo}` : 'Nuevo caso de prueba'} icon="bi-check2-square" accent="#00c2a8" size="modal-lg" onClose={onClose}
      footer={<><button type="button" className="btn btn-ghost" onClick={onClose}>Cancelar</button><button type="submit" form="f-caso" className="btn btn-primary" disabled={enviando}>Guardar</button></>}>
      <form id="f-caso" onSubmit={submit} noValidate className="row g-3">
        <div className="col-12"><Alert tipo="danger">{error}</Alert></div>
        {!caso && selectorHu('c-hu')}
        {!caso && <div className="col-12"><CargarArchivo tipo="casos" onLeido={cargado} disabled={!form.requerimientoId} /></div>}
        {leido && <div className="col-12"><AvisoArchivo leido={leido} onClose={() => setLeido(null)} /></div>}
        <Field id="c-titulo" label="Título" error={errores.titulo} className="col-12 col-md-8">
          <input id="c-titulo" className={`form-control ${errores.titulo ? 'is-invalid' : ''}`} value={form.titulo} onChange={set('titulo')} autoFocus />
        </Field>
        <Field id="c-prio" label="Prioridad" className="col-12 col-md-4">
          <select id="c-prio" className="form-select" value={form.prioridad} onChange={set('prioridad')}>
            {opciones(PRIORIDADES).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </Field>
        <Field id="c-pre" label="Precondiciones" error={errores.precondiciones} className="col-12">
          <textarea id="c-pre" rows="2" className={`form-control ${errores.precondiciones ? 'is-invalid' : ''}`} value={form.precondiciones} onChange={set('precondiciones')} />
        </Field>
        <div className="col-12">
          <label className="form-label">Pasos</label>
          <div className="d-grid gap-2">
            {form.pasos.map((p, i) => (
              <div className="d-flex flex-wrap flex-md-nowrap gap-2" key={i}>
                <span className="qf-chip align-self-center">{i + 1}</span>
                <input className={`form-control ${errores.pasos && !form.pasos.some((x) => x.accion.trim()) ? 'is-invalid' : ''}`} style={{ flex: 2 }} value={p.accion} onChange={(e) => setPaso(i, 'accion', e.target.value)} placeholder="Acción" aria-label={`Acción del paso ${i + 1}`} />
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

// aaaa-mm-dd en la zona horaria del navegador (como el valor de un <input type="date">).
const fechaLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function EjecutarForm({ caso, versiones, onClose, onRegistrada }) {
  const { slug } = useProyecto();
  const [form, setForm] = useState({ versionId: versiones.find((v) => v.estado === 'en_pruebas')?.id || versiones[0]?.id || '', resultado: 'aprobado', fecha: '', observaciones: '', evidencia: '' });
  const { errores, error, enviando, enviar, revisar, limpiar } = useEnvio();
  const imagenes = useImagenesPegadas();
  const [leido, setLeido] = useState(null);
  const [errorArchivo, setErrorArchivo] = useState('');
  const cargado = (r) => {
    setErrorArchivo('');
    if (r.elementos.length > 1) { setErrorArchivo(`El archivo trae ${r.elementos.length} ejecuciones; aquí se carga una sola.`); return; }
    const [el] = r.elementos;
    setForm({ ...form, ...camposDe(el.datos, ['resultado', 'versionId', 'fecha', 'observaciones', 'evidencia']) });
    setLeido(r);
    revisar(erroresDeCampo(el.errores));
  };
  const hoy = fechaLocal(new Date());
  const set = (k) => (e) => { limpiar(k); setForm({ ...form, [k]: e.target.value }); };
  const submit = async (e) => {
    e.preventDefault();
    if (!revisar(validar(form, {
      versionId: [reglas.requerido('Elige la versión que estás probando.')],
      fecha: [(v) => (v && v > hoy ? 'La fecha de ejecución no puede ser futura.' : '')],
      observaciones: [reglas.largo(1, 2000)],
      evidencia: [reglas.largo(1, 5000)],
    }))) return;
    const res = await enviar(() => ejApi.create(slug, {
      casoPruebaId: caso.id, versionId: form.versionId, resultado: form.resultado,
      // Un día anterior queda a mediodía de ese día (hora local); hoy o vacío, el momento de guardar.
      ...(form.fecha && form.fecha < hoy ? { fecha: new Date(`${form.fecha}T12:00:00`).toISOString() } : {}),
      ...(form.observaciones.trim() ? { observaciones: form.observaciones.trim() } : {}),
      ...(form.evidencia.trim() ? { evidencia: form.evidencia.trim() } : {}),
      ...(imagenes.ids.length ? { imagenes: imagenes.ids } : {}),
    }));
    // Las imágenes pasan también al defecto que se abre después de una ejecución fallida.
    if (res) onRegistrada({ ...res, imagenes: imagenes.ids });
  };
  return (
    <Modal title={`Ejecutar ${caso.codigo}`} icon="bi-play-circle-fill" accent="#00c2a8" onClose={onClose}
      footer={<><button type="button" className="btn btn-ghost" onClick={onClose}>Cancelar</button><button type="submit" form="f-ej" className="btn btn-primary" disabled={enviando || imagenes.subiendo || !versiones.length}>{imagenes.subiendo ? 'Subiendo imágenes…' : 'Registrar ejecución'}</button></>}>
      {!versiones.length ? <Alert tipo="warning">El proyecto no tiene versiones: el admin del proyecto debe crear una.</Alert> : (
        <form id="f-ej" onSubmit={submit} onPaste={imagenes.onPaste} noValidate className="d-grid gap-3">
          <CargarArchivo tipo="ejecucion" onLeido={cargado} />
          <Alert tipo="danger" onClose={() => setErrorArchivo('')}>{errorArchivo}</Alert>
          <AvisoArchivo leido={leido} onClose={() => setLeido(null)} />
          <Alert tipo="danger">{error}</Alert>
          <Field id="e-ver" label="Versión" error={errores.versionId}>
            <select id="e-ver" className={`form-select ${errores.versionId ? 'is-invalid' : ''}`} value={form.versionId} onChange={set('versionId')}>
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
          <Field id="e-fecha" label="Fecha de ejecución" hint="Opcional: si la dejas vacía, se usa el momento de guardar." error={errores.fecha}>
            <input id="e-fecha" type="date" max={hoy} className={`form-control ${errores.fecha ? 'is-invalid' : ''}`} value={form.fecha} onChange={set('fecha')} />
          </Field>
          <Field id="e-obs" label="Observaciones" error={errores.observaciones}>
            <textarea id="e-obs" rows="2" className={`form-control ${errores.observaciones ? 'is-invalid' : ''}`} value={form.observaciones} onChange={set('observaciones')} />
          </Field>
          <Field id="e-evi" label="Evidencia" hint="Lo observado. Puedes pegar capturas (Ctrl+V) aquí mismo." error={errores.evidencia}>
            <textarea id="e-evi" rows="2" className={`form-control ${errores.evidencia ? 'is-invalid' : ''}`} value={form.evidencia} onChange={set('evidencia')} />
          </Field>
          <ZonaImagenes id="e-img" imagenes={imagenes} label="Capturas de la evidencia" />
        </form>
      )}
    </Modal>
  );
}

const ICONO_EVIDENCIA = { enlace: 'bi-link-45deg', texto: 'bi-chat-left-text', imagen: 'bi-image' };

function Evidencias({ ejecucion, onCambio }) {
  const { slug, puede } = useProyecto();
  const { exito, confirmar } = useAvisos();
  const [form, setForm] = useState({ tipo: 'enlace', contenido: '' });
  const { errores, error, enviando, enviar, revisar, setError } = useEnvio();
  // Cada imagen pegada aquí queda guardada como evidencia apenas sube.
  const imagenes = useImagenesPegadas({
    onSubida: async (img) => {
      await evApi.create(slug, { ejecucionId: ejecucion.id, tipo: 'imagen', contenido: img.id });
      exito(`Imagen agregada como evidencia de ${ejecucion.codigo}.`);
      onCambio();
    },
  });
  const agregar = async (e) => {
    e.preventDefault();
    if (!revisar(validar(form, {
      contenido: [reglas.requerido('Escribe la evidencia.'), form.tipo === 'enlace' ? reglas.url() : reglas.largo(1, 5000)],
    }))) return;
    const res = await enviar(() => evApi.create(slug, { ejecucionId: ejecucion.id, tipo: form.tipo, contenido: form.contenido.trim() }));
    if (res) { setForm({ ...form, contenido: '' }); exito(`Evidencia agregada a ${ejecucion.codigo}.`); onCambio(); }
  };
  const eliminar = async (ev) => {
    const ok = await confirmar({ titulo: 'Eliminar evidencia', mensaje: `¿Eliminar esta evidencia de ${ejecucion.codigo}? No se puede deshacer.`, confirmar: 'Eliminar' });
    if (!ok) return;
    try { await evApi.remove(slug, ev.id); exito('Evidencia eliminada.'); onCambio(); } catch (err) { setError(err.message); }
  };
  const fotos = ejecucion.evidencias.filter((ev) => ev.tipo === 'imagen');
  return (
    <div className="mt-2">
      {ejecucion.evidencias.filter((ev) => ev.tipo !== 'imagen').map((ev) => (
        <div key={ev.id} className="qf-finding mb-1">
          <i aria-hidden="true" className={`bi ${ICONO_EVIDENCIA[ev.tipo]}`} />
          <div className="text-break flex-grow-1">{ev.tipo === 'enlace' ? <a href={ev.contenido} target="_blank" rel="noopener noreferrer">{ev.contenido}</a> : ev.contenido}</div>
          {puede('evidencias:eliminar') && <button type="button" className="btn btn-ghost btn-icon btn-sm text-danger" onClick={() => eliminar(ev)} aria-label="Eliminar evidencia"><i aria-hidden="true" className="bi bi-trash" /></button>}
        </div>
      ))}
      {fotos.length > 0 && (
        <div className="mb-2">
          <div className="small text-body-secondary mb-1"><i aria-hidden="true" className="bi bi-image me-1" />Capturas ({fotos.length})</div>
          <Galeria ids={fotos.map((ev) => ev.contenido)} onQuitar={puede('evidencias:eliminar') ? (id) => eliminar(fotos.find((ev) => ev.contenido === id)) : undefined} />
        </div>
      )}
      {puede('evidencias:agregar') && <form onSubmit={agregar} className="d-flex gap-2 mt-2" noValidate>
        <select className="form-select form-select-sm w-auto" value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })} aria-label="Tipo de evidencia">
          <option value="enlace">Enlace</option><option value="texto">Texto</option>
        </select>
        <input className={`form-control form-control-sm ${errores.contenido ? 'is-invalid' : ''}`} value={form.contenido} onChange={(e) => { setError(''); setForm({ ...form, contenido: e.target.value }); }} placeholder={form.tipo === 'enlace' ? 'https://…' : 'Descripción'} aria-label="Evidencia" />
        <button type="submit" className="btn btn-soft btn-sm" disabled={enviando || !form.contenido.trim()}>Agregar</button>
      </form>}
      {(errores.contenido || error) && <div className="invalid-feedback d-block">{errores.contenido || error}</div>}
      {puede('evidencias:agregar') && <div className="mt-2"><ZonaImagenes id={`ev-img-${ejecucion.id}`} imagenes={imagenes} label="" compacta ayuda="Agrega capturas: pega con Ctrl+V, arrastra o" /></div>}
    </div>
  );
}

function CasoDetalle({ casoId, versiones, onClose, onEditar, onCambio }) {
  const { slug, ruta, puede } = useProyecto();
  const { data: caso, cargando, recargar } = useCarga(() => api.get(slug, casoId), [slug, casoId]);
  const [ejecutar, setEjecutar] = useState(false);
  const [abierta, setAbierta] = useState(null);
  const { data: detalle, recargar: recargarDetalle } = useCarga(() => (abierta ? ejApi.get(slug, abierta) : Promise.resolve(null)), [slug, abierta]);
  const [defectoDe, setDefectoDe] = useState(null);
  const { exito } = useAvisos();
  const vNombre = Object.fromEntries(versiones.map((v) => [v.id, v.nombre]));

  const registrada = async (ej) => {
    setEjecutar(false);
    await recargar();
    onCambio();
    const cerrados = ej.defectosCerrados?.length ? ` Se cerraron automáticamente: ${ej.defectosCerrados.map((d) => d.codigo).join(', ')}.` : '';
    exito(`${ej.codigo} registrada como ${RESULTADOS[ej.resultado].label.toLowerCase()}.${cerrados}`);
    if (ej.resultado !== 'aprobado' && puede('defectos:crear')) setDefectoDe(ej);
  };

  return (
    <Modal title={caso ? `${caso.codigo} · ${caso.titulo}` : 'Caso de prueba'} icon="bi-check2-square" accent="#00c2a8" panel onClose={onClose}
      acciones={<CopiarEnlace onCopiado={() => exito('Enlace copiado.')} />}
      footer={caso && (puede('casos:editar') || puede('ejecuciones:registrar')) && <>
        {puede('casos:editar') && <button type="button" className="btn btn-soft" onClick={() => onEditar(caso)}><i aria-hidden="true" className="bi bi-pencil me-1" />Editar</button>}
        {puede('ejecuciones:registrar') && <button type="button" className="btn btn-primary" onClick={() => setEjecutar(true)}><i aria-hidden="true" className="bi bi-play-fill me-1" />Ejecutar</button>}
      </>}>
      {cargando || !caso ? <Spinner /> : (
        <div className="row g-4">
          <div className="col-12">
            {caso.pendienteReprueba && (
              <Alert tipo="info">
                <b>Pendiente de reprueba.</b> El defecto de este caso ya está resuelto: vuelve a ejecutarlo (o registra la reprueba desde el defecto) para confirmarlo.
              </Alert>
            )}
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
          <div className="col-12">
            <h3 className="h6">Historial de ejecuciones</h3>
            {!caso.ejecuciones.length && <p className="text-body-secondary small">Aún no se ha ejecutado.</p>}
            <div className="d-grid gap-2">
              {caso.ejecuciones.map((e, i) => (
                <div key={e.id} className="border rounded-3 p-2">
                  <div className="d-flex flex-wrap align-items-center gap-2 qf-click" onClick={() => setAbierta(abierta === e.id ? null : e.id)}>
                    <span className="qf-mono fw-semibold">{e.codigo}</span>
                    <Tag item={RESULTADOS[e.resultado]} />
                    {i === 0 && caso.pendienteReprueba && <Tag item={PENDIENTE_REPRUEBA} />}
                    <span className="small text-body-secondary">{vNombre[e.versionId]} · {fecha(e.fecha, true)} · {e.ejecutadoPor?.nombre}</span>
                    <i aria-hidden="true" className={`bi ms-auto ${abierta === e.id ? 'bi-chevron-up' : 'bi-chevron-down'}`} />
                  </div>
                  {abierta === e.id && detalle?.id === e.id && (
                    <div className="mt-2 small">
                      {detalle.observaciones && <p className="mb-1">{detalle.observaciones}</p>}
                      {detalle.defectos.map((d) => (
                        puede('defectos:ver')
                          ? <Link key={d.id} to={ruta(`/defectos/${d.codigo}`)} className="qf-chip me-1 mb-1"><i aria-hidden="true" className="bi bi-bug" />{d.codigo} · <Tag item={ESTADOS_DEFECTO[d.estado]} /></Link>
                          : <span key={d.id} className="qf-chip me-1 mb-1"><i aria-hidden="true" className="bi bi-bug" />{d.codigo} · <Tag item={ESTADOS_DEFECTO[d.estado]} /></span>
                      ))}
                      <Evidencias ejecucion={detalle} onCambio={recargarDetalle} />
                      {e.resultado !== 'aprobado' && puede('defectos:crear') && <button type="button" className="btn btn-soft btn-sm mt-2" onClick={() => setDefectoDe(e)}><i aria-hidden="true" className="bi bi-bug me-1" />Registrar defecto</button>}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      {ejecutar && <EjecutarForm caso={caso} versiones={versiones} onClose={() => setEjecutar(false)} onRegistrada={registrada} />}
      {defectoDe && <DefectoForm ejecucion={defectoDe} caso={caso} onClose={() => setDefectoDe(null)} onCreado={(d) => {
        setDefectoDe(null);
        exito(`Defecto ${d.codigo} registrado.`, puede('defectos:ver') ? { label: `Ver ${d.codigo}`, to: ruta(`/defectos/${d.codigo}`) } : undefined);
        recargar(); recargarDetalle(); onCambio();
      }} />}
    </Modal>
  );
}

// M03 · Casos de prueba y ejecuciones del proyecto activo.
export default function CasosPage() {
  const { activo, versiones, puede, ruta } = useProyecto();
  const { codigo } = useParams();
  const navigate = useNavigate();
  const [filtros, setFiltros] = useState({ requerimientoId: '', versionId: '', q: '' });
  const pid = activo?.slug;
  const { data: historias } = useCarga(() => (pid ? huApi.list(pid) : Promise.resolve([])), [pid]);
  const { data, cargando, error, recargar } = useCarga(
    () => (pid ? api.list(pid, { versionId: filtros.versionId }) : Promise.resolve([])),
    [pid, filtros.versionId],
  );
  const [form, setForm] = useState(null);
  // "Nuevo caso" desde la búsqueda (Ctrl+K): llega como estado de la navegación.
  const { state, key } = useLocation();
  const [pedidoVisto, setPedidoVisto] = useState(null);
  if (state?.crear === 'caso' && key !== pedidoVisto && historias?.length && puede('casos:crear')) { setPedidoVisto(key); setForm('nuevo'); }
  const { exito, confirmar } = useAvisos();
  // El caso abierto tiene su propia dirección: /t/{slug}/casos/CP-1 (se puede compartir).
  const abrir = (c) => navigate(ruta(`/casos/${c.codigo}`));
  const cerrar = () => navigate(ruta('/casos'));
  const detalle = codigo ? (data || []).find((c) => c.codigo === codigo)?.id : null;
  const noExiste = codigo && data && !cargando && !detalle;
  const [errorAccion, setErrorAccion] = useState('');

  if (!activo) return <><PageHeader title="Casos y ejecuciones" /><SinProyecto /></>;

  const q = filtros.q.trim().toLowerCase();
  const visibles = (data || []).filter((c) => (!filtros.requerimientoId || c.requerimientoId === filtros.requerimientoId)
    && (!q || `${c.codigo} ${c.titulo}`.toLowerCase().includes(q)));
  const cuenta = (r) => visibles.filter((c) => c.ultimaEjecucion?.resultado === r && !c.pendienteReprueba).length;
  const huDe = Object.fromEntries((historias || []).map((h) => [h.id, h]));
  const vNombre = Object.fromEntries(versiones.map((v) => [v.id, v.nombre]));
  const activos = [
    filtros.q.trim() && { clave: 'q', texto: `Texto: "${filtros.q.trim()}"`, quitar: () => setFiltros({ ...filtros, q: '' }) },
    filtros.requerimientoId && { clave: 'hu', texto: `Historia: ${huDe[filtros.requerimientoId]?.codigo || '…'}`, quitar: () => setFiltros({ ...filtros, requerimientoId: '' }) },
    filtros.versionId && { clave: 'v', texto: `Ejecución en ${vNombre[filtros.versionId] || '…'}`, quitar: () => setFiltros({ ...filtros, versionId: '' }) },
  ].filter(Boolean);

  const eliminar = async (c) => {
    if (!await confirmar({ titulo: `Eliminar ${c.codigo}`, mensaje: `¿Eliminar el caso "${c.titulo}"? Solo es posible si aún no tiene ejecuciones.`, confirmar: 'Eliminar' })) return;
    setErrorAccion('');
    try { await api.remove(pid, c.id); await recargar(); exito(`${c.codigo} eliminado.`); } catch (err) { setErrorAccion(err.message); }
  };

  return (
    <>
      <PageHeader title="Casos y ejecuciones" subtitle={`Proyecto ${activo.nombre}`}
        actions={puede('casos:crear') && <button type="button" className="btn btn-primary" disabled={!historias?.length} onClick={() => setForm('nuevo')} title={historias?.length ? undefined : 'Primero crea una historia de usuario'}><i aria-hidden="true" className="bi bi-plus-lg me-1" />Nuevo caso</button>} />
      <div className="row g-3 mb-4">
        <div className="col-6 col-md-4 col-xl"><Stat label="Casos" value={visibles.length} icon="bi-check2-square" accent="#00c2a8" /></div>
        <div className="col-6 col-md-4 col-xl"><Stat label="Aprobados" value={cuenta('aprobado')} icon="bi-check-circle-fill" accent="#0aac23" hint="Última ejecución" /></div>
        <div className="col-6 col-md-4 col-xl"><Stat label="Fallidos" value={cuenta('fallido')} icon="bi-x-circle-fill" accent="#dc3c3d" hint="Última ejecución" /></div>
        <div className="col-6 col-md-6 col-xl"><Stat label="Pendientes de reprueba" value={visibles.filter((c) => c.pendienteReprueba).length} icon={PENDIENTE_REPRUEBA.icon} accent={PENDIENTE_REPRUEBA.accent} hint="Defecto resuelto" /></div>
        <div className="col-12 col-md-6 col-xl"><Stat label="Sin ejecutar" value={visibles.filter((c) => !c.ultimaEjecucion).length} icon="bi-hourglass" accent="#a3a6bf" /></div>
      </div>
      <Alert tipo="danger" onClose={() => setErrorAccion('')}>{error || errorAccion}</Alert>
      {noExiste && <Alert tipo="warning" onClose={cerrar}>El caso {codigo} no existe en este proyecto.</Alert>}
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
        {!cargando && (data || []).length > 0 && (
          <FiltrosActivos resumen={activos.length ? `${visibles.length} de ${data.length} casos` : `${data.length} casos`} activos={activos}
            onLimpiar={() => setFiltros({ requerimientoId: '', versionId: '', q: '' })} />
        )}
        {cargando ? <Spinner /> : !visibles.length && activos.length ? (
          <EmptyState icon="bi-funnel" accent="#00c2a8" title="Ningún caso coincide con los filtros">
            <button type="button" className="btn btn-link p-0" onClick={() => setFiltros({ requerimientoId: '', versionId: '', q: '' })}>Limpiar filtros</button>
          </EmptyState>
        ) : !visibles.length ? (
          <EmptyState icon="bi-check2-square" accent="#00c2a8" title="Sin casos de prueba">{historias?.length ? 'Crea un caso asociado a una historia.' : 'Primero crea una historia de usuario en el proyecto.'}</EmptyState>
        ) : (
          <div className="table-responsive">
            <table className="table qf-table align-middle">
              <thead><tr><th>Caso</th><th>Historia</th><th>Prioridad</th><th>Última ejecución</th><th className="text-end">Acciones</th></tr></thead>
              <tbody>
                {visibles.map((c) => (
                  <tr key={c.id}>
                    <td className="qf-click" onClick={() => abrir(c)}>
                      <div className="fw-semibold"><span className="qf-mono text-body-secondary me-2">{c.codigo}</span>{c.titulo}</div>
                      <div className="small text-body-secondary">{c.pasos.length} paso(s) · {c.totalEjecuciones} ejecución(es)</div>
                    </td>
                    <td className="small">{c.requerimiento?.codigo}</td>
                    <td><Tag item={PRIORIDADES[c.prioridad]} /></td>
                    <td>{c.ultimaEjecucion ? <>
                      <div className="d-flex flex-wrap gap-1"><Tag item={RESULTADOS[c.ultimaEjecucion.resultado]} />{c.pendienteReprueba && <Tag item={PENDIENTE_REPRUEBA} />}</div>
                      <div className="small text-body-secondary">{fecha(c.ultimaEjecucion.fecha)}</div>
                    </> : <span className="small text-body-secondary">Sin ejecutar</span>}</td>
                    <td className="text-end text-nowrap">
                      <button type="button" className="btn btn-soft btn-sm me-1" onClick={() => abrir(c)}><i aria-hidden="true" className="bi bi-play-fill" /> Abrir</button>
                      {puede('casos:eliminar') && <button type="button" className="btn btn-ghost btn-icon text-danger" onClick={() => eliminar(c)} aria-label={`Eliminar ${c.codigo}`}><i aria-hidden="true" className="bi bi-trash" /></button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!cargando && puede('casos:crear') && historias?.length > 0 && (
          <CrearEnLinea id="caso-en-linea" texto="Nuevo caso" onCrear={(titulo) => setForm({ nuevo: true, titulo, requerimientoId: filtros.requerimientoId })} />
        )}
      </div>
      {form && <CasoForm historias={historias || []} caso={form === 'nuevo' || form.nuevo ? null : form} inicial={form.nuevo ? form : null} onClose={() => setForm(null)} onGuardado={async (c) => { setForm(null); await recargar(); exito(`${c.codigo} guardado.`); abrir(c); }}
        onImportados={(n) => { setForm(null); recargar(); if (n) exito(importados('casos', n)); }} />}
      {detalle && !form && <CasoDetalle casoId={detalle} versiones={versiones} onClose={cerrar} onEditar={(c) => setForm(c)} onCambio={recargar} />}
    </>
  );
}
