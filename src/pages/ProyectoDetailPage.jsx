import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Alert, Field, Modal, PageHeader, Tag } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useProyecto } from '../context/ProyectoContext.jsx';
import { useEnvio } from '../hooks.js';
import { ROLES_PROYECTO } from '../services/catalogos.js';
import { proyectos as api } from '../services/qaflow.service.js';
import HistoriasTab from './proyecto/HistoriasTab.jsx';
import MiembrosTab from './proyecto/MiembrosTab.jsx';
import VersionesTab from './proyecto/VersionesTab.jsx';

const TABS = [
  { id: 'historias', label: 'Historias', icon: 'bi-journal-text' },
  { id: 'versiones', label: 'Versiones', icon: 'bi-tag' },
  { id: 'miembros', label: 'Miembros', icon: 'bi-people' },
];

function EditarProyecto({ proyecto, onClose, onGuardado }) {
  const [form, setForm] = useState({ nombre: proyecto.nombre, descripcion: proyecto.descripcion || '' });
  const { errores, error, enviando, enviar } = useEnvio();
  const submit = async (e) => {
    e.preventDefault();
    const res = await enviar(() => api.update(proyecto.slug, { nombre: form.nombre.trim(), descripcion: form.descripcion.trim() }));
    if (res) onGuardado(res);
  };
  return (
    <Modal title="Editar proyecto" icon="bi-pencil-fill" onClose={onClose}
      footer={<><button type="button" className="btn btn-ghost" onClick={onClose}>Cancelar</button><button type="submit" form="f-ep" className="btn btn-primary" disabled={enviando}>Guardar</button></>}>
      <form id="f-ep" onSubmit={submit} noValidate className="d-grid gap-3">
        <Alert tipo="danger">{error}</Alert>
        <Field id="ep-nombre" label="Nombre" error={errores.nombre}>
          <input id="ep-nombre" className={`form-control ${errores.nombre ? 'is-invalid' : ''}`} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
        </Field>
        <Field id="ep-desc" label="Descripción">
          <textarea id="ep-desc" rows="3" className="form-control" value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} />
        </Field>
      </form>
    </Modal>
  );
}

// M02 · Detalle del proyecto: historias (con auditor), versiones y miembros.
// El admin de plataforma solo gestiona: ve los datos del proyecto y sus miembros.
export default function ProyectoDetailPage() {
  const navigate = useNavigate();
  const { esAdmin } = useAuth();
  const { activo: proyecto, versiones, recargar, recargarVersiones, puedeAdministrar, puedeGestionar } = useProyecto();
  const tabs = esAdmin ? TABS.filter((t) => t.id === 'miembros') : TABS;
  const [tab, setTab] = useState(tabs[0].id);
  const [editar, setEditar] = useState(false);
  const [error, setError] = useState('');

  const eliminar = async () => {
    if (!window.confirm(`¿Eliminar el proyecto ${proyecto.nombre}? Solo es posible si no tiene versiones ni historias.`)) return;
    try { await api.remove(proyecto.slug); await recargar(); navigate('/proyectos', { replace: true }); } catch (err) { setError(err.message); }
  };

  return (
    <>
      <div className="mb-2"><Link to="/proyectos" className="small text-decoration-none"><i aria-hidden="true" className="bi bi-arrow-left me-1" />Proyectos</Link></div>
      <PageHeader title={proyecto.nombre} subtitle={proyecto.descripcion || 'Sin descripción'}
        actions={<>
          <Tag item={ROLES_PROYECTO[proyecto.miRol]} />
          {puedeGestionar && <button type="button" className="btn btn-soft btn-sm" onClick={() => setEditar(true)}><i aria-hidden="true" className="bi bi-pencil me-1" />Editar</button>}
          {esAdmin && <button type="button" className="btn btn-ghost btn-sm text-danger" onClick={eliminar}><i aria-hidden="true" className="bi bi-trash me-1" />Eliminar</button>}
        </>} />
      <Alert tipo="danger" onClose={() => setError('')}>{error}</Alert>
      {esAdmin && (
        <Alert tipo="info">
          Como administrador de plataforma gestionas los datos y los miembros del proyecto. El trabajo de calidad
          (historias, versiones, casos, defectos) lo hacen sus miembros.
        </Alert>
      )}
      <div className="qf-tabs mb-4" role="tablist">
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={`qf-tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
            <i aria-hidden="true" className={`bi ${t.icon}`} />{t.label}
            {t.id === 'versiones' && <span className="badge rounded-pill text-bg-light border">{versiones.length}</span>}
          </button>
        ))}
      </div>
      <div className="qf-fade" key={tab}>
        {tab === 'historias' && <HistoriasTab versiones={versiones} puedeAdministrar={puedeAdministrar} />}
        {tab === 'versiones' && <VersionesTab versiones={versiones} puedeAdministrar={puedeAdministrar} onCambio={recargarVersiones} />}
        {tab === 'miembros' && <MiembrosTab puedeAdministrar={puedeGestionar} />}
      </div>
      {editar && <EditarProyecto proyecto={proyecto} onClose={() => setEditar(false)} onGuardado={async () => { setEditar(false); await recargar(); }} />}
    </>
  );
}
