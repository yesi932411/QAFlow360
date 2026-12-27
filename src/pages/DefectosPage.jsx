import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Galeria, ZonaImagenes } from '../components/Imagenes.jsx';
import { Alert, CopiarEnlace, EmptyState, Field, FiltrosActivos, Modal, PageHeader, SinProyecto, Spinner, Stat, Tag } from '../components/ui.jsx';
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
  const [reprueba, setReprueba] = useState(false);
  const { errores, error, enviando, enviar, revisar } = useEnvio();

  const guardar = async (cambios, mensaje) => {
    const res = await enviar(() => api.update(slug, id, cambios));
    if (res) { setData({ ...d, ...res }); setComentario(''); exito(mensaje); onCambio(); }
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
    <Modal title={d ? `${d.codigo} · ${d.titulo}` : 'Defecto'} icon="bi-bug-fill" accent="#ff5c7a" panel onClose={onClose}
      acciones={<CopiarEnlace onCopiado={() => exito('Enlace copiado.')} />}
      footer={d && puede('defectos:eliminar') && <button type="button" className="btn btn-ghost text-danger me-auto" onClick={eliminar}><i aria-hidden="true" className="bi bi-trash me-1" />Eliminar</button>}>
      {cargando || !d ? <Spinner /> : (
        <div className="row g-4">
          <div className="col-12">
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

            {edita && (
              <div className="row g-2 mb-1">
                <Field id="dd-sev" label="Severidad" className="col-6">
                  <select id="dd-sev" className="form-select form-select-sm" value={d.severidad} disabled={enviando}
                    onChange={(e) => guardar({ severidad: e.target.value }, `Severidad de ${d.codigo}: ${SEVERIDADES[e.target.value].label.toLowerCase()}.`)}>
                    {opciones(SEVERIDADES).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </Field>
                <Field id="dd-prio" label="Prioridad" className="col-6">
                  <select id="dd-prio" className="form-select form-select-sm" value={d.prioridad} disabled={enviando}
                    onChange={(e) => guardar({ prioridad: e.target.value }, `Prioridad de ${d.codigo}: ${PRIORIDADES[e.target.value].label.toLowerCase()}.`)}>
                    {opciones(PRIORIDADES).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </Field>
              </div>
            )}
          </div>
          <div className="col-12">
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

// Mover un defecto desde el tablero: comentario opcional; cerrar o rechazar se confirma, y cerrar
// un defecto resuelto ofrece primero la reprueba del caso (cierra con evidencia).
function MoverDefecto({ defecto, destino, onClose, onMovido, onReprueba }) {
  const { slug, puede, ruta } = useProyecto();
  const { exito } = useAvisos();
  const [comentario, setComentario] = useState('');
  const { errores, error, enviando, enviar, revisar } = useEnvio();
  const e = ESTADOS_DEFECTO[destino];
  const peligro = Boolean(CONFIRMAR_ESTADO[destino]);
  const ofrecerReprueba = defecto.estado === 'resuelto' && destino === 'cerrado' && puede('ejecuciones:registrar');
  const mover = async () => {
    if (!revisar(validar({ comentario }, { comentario: [reglas.largo(1, 500)] }))) return;
    const res = await enviar(() => api.update(slug, defecto.id, { estado: destino, ...(comentario.trim() ? { comentario: comentario.trim() } : {}) }));
    if (!res) return;
    exito(`${defecto.codigo} pasó a ${e.label.toLowerCase()}.`, { label: `Ver ${defecto.codigo}`, to: ruta(`/defectos/${defecto.codigo}`) });
    onMovido(res);
  };
  return (
    <Modal title={`Mover ${defecto.codigo} a ${e.label}`} icon={e.icon} accent={e.accent} onClose={onClose}
      footer={<>
        <button type="button" className="btn btn-ghost" onClick={onClose}>Cancelar</button>
        <button type="button" className={`btn ${peligro ? 'btn-danger' : 'btn-primary'}`} onClick={mover} disabled={enviando}>
          {ofrecerReprueba ? 'Cerrar sin reprueba' : `Mover a ${e.label.toLowerCase()}`}
        </button>
      </>}>
      <div className="d-grid gap-3">
        <Alert tipo="danger">{error}</Alert>
        <div className="small"><span className="qf-mono text-body-secondary me-2">{defecto.codigo}</span>{defecto.titulo}</div>
        <div className="d-flex align-items-center gap-2 small">
          <Tag item={ESTADOS_DEFECTO[defecto.estado]} /><i aria-hidden="true" className="bi bi-arrow-right" /><Tag item={e} />
        </div>
        {ofrecerReprueba && (
          <div className="alert alert-info d-flex flex-wrap align-items-center gap-2 py-2 mb-0" role="note">
            <i aria-hidden="true" className="bi bi-info-circle-fill" />
            <div className="flex-grow-1">Lo recomendado es registrar la reprueba del caso: si sale aprobada, el defecto se cierra con su evidencia.</div>
            <button type="button" className="btn btn-primary btn-sm" onClick={onReprueba}><i aria-hidden="true" className="bi bi-arrow-repeat me-1" />Registrar reprueba</button>
          </div>
        )}
        {peligro && !ofrecerReprueba && <Alert tipo="warning">{CONFIRMAR_ESTADO[destino]}</Alert>}
        <Field id="mv-com" label="Comentario (opcional)" error={errores.comentario}>
          <textarea id="mv-com" rows="2" maxLength={500} className={`form-control ${errores.comentario ? 'is-invalid' : ''}`} value={comentario} onChange={(x) => setComentario(x.target.value)} placeholder="Qué cambió o por qué" autoFocus />
        </Field>
      </div>
    </Modal>
  );
}

const COLUMNAS = ['abierto', 'en_progreso', 'resuelto', 'cerrado', 'rechazado'];

// Tablero Kanban por estado: arrastrar una tarjeta a otra columna la mueve (solo a los estados
// permitidos: las demás columnas se apagan mientras se arrastra). Sin mouse: "Mover a…" en la tarjeta.
function TableroDefectos({ items, vNombre, puedeMover, onAbrir, onMover }) {
  const [arrastrando, setArrastrando] = useState(null);
  const [sobre, setSobre] = useState(null);
  const permitido = (col) => arrastrando && TRANSICIONES_DEFECTO[arrastrando.estado].includes(col);
  return (
    <div className="qf-tablero" role="list" aria-label="Tablero de defectos por estado">
      {COLUMNAS.map((col) => {
        const enCol = items.filter((d) => d.estado === col);
        const clase = arrastrando && arrastrando.estado !== col ? (permitido(col) ? 'is-destino' : 'is-bloqueada') : '';
        return (
          <section key={col} role="listitem" aria-label={ESTADOS_DEFECTO[col].label}
            className={`qf-columna ${clase} ${sobre === col && permitido(col) ? 'is-sobre' : ''}`}
            onDragOver={(e) => { if (permitido(col)) { e.preventDefault(); setSobre(col); } }}
            onDragLeave={() => setSobre((s) => (s === col ? null : s))}
            onDrop={(e) => { e.preventDefault(); const d = arrastrando; setArrastrando(null); setSobre(null); if (d && permitido(col)) onMover(d, col); }}>
            <header className="qf-columna-cab">
              <Tag item={ESTADOS_DEFECTO[col]} />
              <span className="qf-columna-n" aria-label={`${enCol.length} defectos`}>{enCol.length}</span>
            </header>
            <div className="qf-columna-cuerpo">
              {!enCol.length && <div className="qf-columna-vacia">{clase === 'is-destino' ? 'Suelta aquí' : 'Sin defectos'}</div>}
              {enCol.map((d) => (
                <article key={d.id} className="qf-tarjeta" draggable={puedeMover}
                  onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', d.codigo); setArrastrando(d); }}
                  onDragEnd={() => { setArrastrando(null); setSobre(null); }}>
                  <button type="button" className="qf-tarjeta-abrir" onClick={() => onAbrir(d)} aria-label={`Abrir ${d.codigo}: ${d.titulo}`}>
                    <span className="qf-mono small text-body-secondary">{d.codigo}</span>
                    <span className="qf-tarjeta-titulo">{d.titulo}</span>
                  </button>
                  <div className="d-flex flex-wrap align-items-center gap-1 mt-2">
                    <Tag item={SEVERIDADES[d.severidad]} />
                    <Tag item={PRIORIDADES[d.prioridad]} />
                    {vNombre[d.versionId] && <span className="small text-body-secondary ms-auto">{vNombre[d.versionId]}</span>}
                  </div>
                  {puedeMover && (
                    <select className="form-select form-select-sm mt-2" value="" aria-label={`Mover ${d.codigo} a`}
                      onChange={(e) => e.target.value && onMover(d, e.target.value)}>
                      <option value="">Mover a…</option>
                      {TRANSICIONES_DEFECTO[d.estado].map((x) => <option key={x} value={x}>{ESTADOS_DEFECTO[x].label}</option>)}
                    </select>
                  )}
                </article>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

const SIN_FILTROS = { estado: '', severidad: '', versionId: '' };

// M04 · Defectos del proyecto activo: lista (por severidad) o tablero por estado. El defecto
// abierto tiene su propia dirección: /t/{slug}/defectos/DEF-1.
export default function DefectosPage() {
  const { activo, versiones, puede, ruta } = useProyecto();
  const { codigo } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const vista = params.get('vista') === 'tablero' ? 'tablero' : 'lista';
  const [filtros, setFiltros] = useState(SIN_FILTROS);
  const [moviendo, setMoviendo] = useState(null); // { defecto, destino }
  const [reprueba, setReprueba] = useState(null);
  const { exito } = useAvisos();
  const pid = activo?.slug;
  const { data, cargando, error, recargar } = useCarga(() => (pid ? api.list(pid, filtros) : Promise.resolve([])), [pid, filtros.estado, filtros.severidad, filtros.versionId]);
  const items = data || [];
  // El defecto de la URL puede no estar en la vista filtrada: se busca entre todos.
  const enVista = codigo ? items.find((d) => d.codigo === codigo) : null;
  const legado = params.get('id'); // enlaces viejos: /defectos?id=<uuid>
  const { data: todos } = useCarga(
    () => (pid && !cargando && ((codigo && !enVista) || legado) ? api.list(pid) : Promise.resolve(null)),
    [pid, codigo, Boolean(enVista), legado, cargando],
  );
  const abiertoId = enVista?.id || (codigo && todos?.find((d) => d.codigo === codigo)?.id) || null;
  const noExiste = codigo && !cargando && todos && !abiertoId;
  const conVista = (p) => (vista === 'tablero' ? `${p}?vista=tablero` : p);
  const abrir = (d) => navigate(ruta(conVista(`/defectos/${d.codigo}`)));
  const cerrar = () => navigate(ruta(conVista('/defectos')));
  const cambiarVista = (v) => setParams(v === 'tablero' ? { vista: 'tablero' } : {});

  useEffect(() => {
    const viejo = legado && todos?.find((d) => d.id === legado);
    if (viejo) navigate(ruta(`/defectos/${viejo.codigo}`), { replace: true });
  }, [legado, todos, navigate, ruta]);

  if (!activo) return <><PageHeader title="Defectos" /><SinProyecto /></>;
  const abiertos = items.filter((d) => ['abierto', 'en_progreso', 'resuelto'].includes(d.estado));
  const set = (k) => (e) => setFiltros({ ...filtros, [k]: e.target.value });
  const vNombre = Object.fromEntries(versiones.map((v) => [v.id, v.nombre]));
  const activos = [
    filtros.estado && { clave: 'e', texto: `Estado: ${ESTADOS_DEFECTO[filtros.estado].label}`, quitar: () => setFiltros({ ...filtros, estado: '' }) },
    filtros.severidad && { clave: 's', texto: `Severidad: ${SEVERIDADES[filtros.severidad].label}`, quitar: () => setFiltros({ ...filtros, severidad: '' }) },
    filtros.versionId && { clave: 'v', texto: `Versión: ${vNombre[filtros.versionId] || '…'}`, quitar: () => setFiltros({ ...filtros, versionId: '' }) },
  ].filter(Boolean);
  const abrirReprueba = async (d) => {
    setMoviendo(null);
    try { setReprueba(await api.get(pid, d.id)); } catch { setReprueba(d); }
  };

  return (
    <>
      <PageHeader title="Defectos" subtitle="Se registran desde una ejecución fallida en Casos y ejecuciones."
        actions={(
          <div className="btn-group" role="group" aria-label="Vista">
            <button type="button" className={`btn ${vista === 'lista' ? 'btn-primary' : 'btn-soft'}`} aria-pressed={vista === 'lista'} onClick={() => cambiarVista('lista')}><i aria-hidden="true" className="bi bi-list-ul me-1" />Lista</button>
            <button type="button" className={`btn ${vista === 'tablero' ? 'btn-primary' : 'btn-soft'}`} aria-pressed={vista === 'tablero'} onClick={() => cambiarVista('tablero')}><i aria-hidden="true" className="bi bi-kanban me-1" />Tablero</button>
          </div>
        )} />
      <div className="row g-3 mb-4">
        <div className="col-6 col-xl-3"><Stat label="En la vista" value={items.length} icon="bi-bug-fill" accent="#ff5c7a" /></div>
        <div className="col-6 col-xl-3"><Stat label="Abiertos" value={abiertos.length} icon="bi-circle" accent="#ff5c7a" hint="Abierto, en progreso o resuelto" /></div>
        <div className="col-6 col-xl-3"><Stat label="Críticos abiertos" value={abiertos.filter((d) => d.severidad === 'critica').length} icon="bi-exclamation-octagon-fill" accent="#dc3c3d" hint="Bloquean la liberación" /></div>
        <div className="col-6 col-xl-3"><Stat label="Cerrados" value={items.filter((d) => d.estado === 'cerrado').length} icon="bi-check-circle-fill" accent="#22c55e" /></div>
      </div>
      <Alert tipo="danger">{error}</Alert>
      {noExiste && <Alert tipo="warning" onClose={cerrar}>El defecto {codigo} no existe en este proyecto.</Alert>}
      <div className="qf-card overflow-hidden">
        <div className="p-3 border-bottom d-flex flex-wrap gap-2">
          {vista === 'lista' && (
            <select className="form-select w-auto" style={{ maxWidth: 260 }} value={filtros.estado} onChange={set('estado')} aria-label="Estado">
              <option value="">Todos los estados</option>
              {opciones(ESTADOS_DEFECTO).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          )}
          <select className="form-select w-auto" style={{ maxWidth: 260 }} value={filtros.severidad} onChange={set('severidad')} aria-label="Severidad">
            <option value="">Todas las severidades</option>
            {opciones(SEVERIDADES).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <select className="form-select w-auto" style={{ maxWidth: 260 }} value={filtros.versionId} onChange={set('versionId')} aria-label="Versión">
            <option value="">Todas las versiones</option>
            {versiones.map((v) => <option key={v.id} value={v.id}>{v.nombre}</option>)}
          </select>
        </div>
        {!cargando && (items.length > 0 || activos.length > 0) && (
          <FiltrosActivos resumen={`${items.length} defecto(s)`} activos={activos} onLimpiar={() => setFiltros(SIN_FILTROS)} />
        )}
        {cargando ? <Spinner /> : !items.length && activos.length ? (
          <EmptyState icon="bi-funnel" accent="#ff5c7a" title="Ningún defecto coincide con los filtros">
            <button type="button" className="btn btn-link p-0" onClick={() => setFiltros(SIN_FILTROS)}>Limpiar filtros</button>
          </EmptyState>
        ) : !items.length ? (
          <EmptyState icon="bi-bug" accent="#ff5c7a" title="Sin defectos">Nada por aquí. Los defectos se registran al fallar una ejecución.</EmptyState>
        ) : vista === 'tablero' ? (
          <TableroDefectos items={items} vNombre={vNombre} puedeMover={puede('defectos:cambiar_estado')} onAbrir={abrir}
            onMover={(defecto, destino) => setMoviendo({ defecto, destino })} />
        ) : (
          <div className="table-responsive">
            <table className="table qf-table align-middle">
              <thead><tr><th>Defecto</th><th>Severidad</th><th>Prioridad</th><th>Estado</th><th>Versión</th><th>Actualizado</th></tr></thead>
              <tbody>
                {items.map((d) => (
                  <tr key={d.id} className="qf-click" onClick={() => abrir(d)}>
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
      {abiertoId && <DefectoDetalle id={abiertoId} onClose={cerrar} onCambio={recargar} />}
      {moviendo && <MoverDefecto {...moviendo} onClose={() => setMoviendo(null)} onReprueba={() => abrirReprueba(moviendo.defecto)}
        onMovido={() => { setMoviendo(null); recargar(); }} />}
      {reprueba && <RepruebaForm defecto={reprueba} onClose={() => setReprueba(null)} onHecha={({ ejecucion, defecto }) => {
        setReprueba(null);
        exito(ejecucion.resultado === 'aprobado'
          ? `Reprueba ${ejecucion.codigo} aprobada: ${defecto.codigo} quedó cerrado.`
          : `Reprueba ${ejecucion.codigo} fallida: ${defecto.codigo} se reabrió.`, { label: `Ver ${defecto.codigo}`, to: ruta(`/defectos/${defecto.codigo}`) });
        recargar();
      }} />}
    </>
  );
}
