import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, EmptyState, Field, Modal, Tag } from '../../components/ui.jsx';
import { useEnvio } from '../../hooks.js';
import { useProyecto } from '../../context/ProyectoContext.jsx';
import { ESTADOS_VERSION, fecha, opciones } from '../../services/catalogos.js';
import { versiones as api } from '../../services/qaflow.service.js';

function VersionForm({ version, onClose, onGuardada }) {
  const { slug } = useProyecto();
  const [form, setForm] = useState({
    nombre: version?.nombre || '', descripcion: version?.descripcion || '',
    estado: version?.estado || 'planificada', fechaObjetivo: version?.fechaObjetivo?.slice(0, 10) || '',
  });
  const { errores, error, enviando, enviar } = useEnvio();
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    // Al editar, vaciar la fecha objetivo la quita (null); al crear, simplemente no se envía.
    const fechaObjetivo = form.fechaObjetivo || (version ? null : undefined);
    const data = { nombre: form.nombre.trim(), descripcion: form.descripcion.trim(), estado: form.estado, ...(fechaObjetivo !== undefined ? { fechaObjetivo } : {}) };
    const res = await enviar(() => (version ? api.update(slug, version.id, data) : api.create(slug, data)));
    if (res) onGuardada(res);
  };
  return (
    <Modal title={version ? `Editar ${version.nombre}` : 'Nueva versión'} icon="bi-tag-fill" accent="#ffb020" onClose={onClose}
      footer={<><button type="button" className="btn btn-ghost" onClick={onClose}>Cancelar</button><button type="submit" form="f-ver" className="btn btn-primary" disabled={enviando}>Guardar</button></>}>
      <form id="f-ver" onSubmit={submit} noValidate className="row g-3">
        <div className="col-12"><Alert tipo="danger">{error}</Alert></div>
        <Field id="v-nombre" label="Nombre" error={errores.nombre} className="col-12 col-md-6">
          <input id="v-nombre" className={`form-control ${errores.nombre ? 'is-invalid' : ''}`} value={form.nombre} onChange={set('nombre')} placeholder="v1.0" autoFocus />
        </Field>
        <Field id="v-estado" label="Estado" className="col-12 col-md-6">
          <select id="v-estado" className="form-select" value={form.estado} onChange={set('estado')}>
            {opciones(ESTADOS_VERSION).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </Field>
        <Field id="v-fecha" label="Fecha objetivo" error={errores.fechaObjetivo} className="col-12 col-md-6">
          <input id="v-fecha" type="date" className="form-control" value={form.fechaObjetivo} onChange={set('fechaObjetivo')} />
        </Field>
        <Field id="v-desc" label="Descripción" className="col-12">
          <textarea id="v-desc" rows="2" className="form-control" value={form.descripcion} onChange={set('descripcion')} />
        </Field>
      </form>
    </Modal>
  );
}

export default function VersionesTab({ versiones, puedeAdministrar, onCambio }) {
  const { slug } = useProyecto();
  const [form, setForm] = useState(null);
  const [aviso, setAviso] = useState('');
  const [error, setError] = useState('');
  const eliminar = async (v) => {
    if (!window.confirm(`¿Eliminar la versión ${v.nombre}?`)) return;
    setError('');
    try { await api.remove(slug, v.id); await onCambio(); setAviso(`Versión ${v.nombre} eliminada.`); } catch (err) { setError(err.message); }
  };
  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <p className="text-body-secondary small mb-0">Las historias asignadas a una versión forman su alcance para el Quality Gate.</p>
        {puedeAdministrar && <button type="button" className="btn btn-primary" onClick={() => setForm('nueva')}><i aria-hidden="true" className="bi bi-plus-lg me-1" />Nueva versión</button>}
      </div>
      <Alert onClose={() => setAviso('')}>{aviso}</Alert>
      <Alert tipo="danger" onClose={() => setError('')}>{error}</Alert>
      {!versiones.length ? (
        <div className="qf-card"><EmptyState icon="bi-tag" accent="#ffb020" title="Sin versiones">{puedeAdministrar ? 'Crea una versión para planificar las pruebas.' : 'El admin del proyecto aún no crea versiones.'}</EmptyState></div>
      ) : (
        <div className="row g-3">
          {versiones.map((v) => (
            <div className="col-12 col-md-6 col-xl-4" key={v.id}>
              <div className="qf-card p-3 h-100 d-flex flex-column">
                <div className="d-flex justify-content-between align-items-start mb-2">
                  <div>
                    <div className="fw-bold fs-5">{v.nombre}</div>
                    <div className="small text-body-secondary">Objetivo: {fecha(v.fechaObjetivo)}</div>
                  </div>
                  <Tag item={ESTADOS_VERSION[v.estado]} />
                </div>
                <p className="small text-body-secondary flex-grow-1">{v.descripcion || 'Sin descripción'}</p>
                <div className="d-flex gap-2">
                  <Link to={`/t/${slug}/trazabilidad?versionId=${v.id}`} className="btn btn-soft btn-sm flex-grow-1"><i aria-hidden="true" className="bi bi-speedometer2 me-1" />Quality Gate</Link>
                  {puedeAdministrar && <>
                    <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={() => setForm(v)} aria-label={`Editar ${v.nombre}`}><i aria-hidden="true" className="bi bi-pencil" /></button>
                    <button type="button" className="btn btn-ghost btn-icon btn-sm text-danger" onClick={() => eliminar(v)} aria-label={`Eliminar ${v.nombre}`}><i aria-hidden="true" className="bi bi-trash" /></button>
                  </>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      {form && <VersionForm version={form === 'nueva' ? null : form} onClose={() => setForm(null)} onGuardada={async (v) => { setForm(null); await onCambio(); setAviso(`Versión ${v.nombre} guardada.`); }} />}
    </>
  );
}
