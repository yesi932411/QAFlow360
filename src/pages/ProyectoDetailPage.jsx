import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Field, Modal, PageHeader, Tag } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useProyecto } from '../context/ProyectoContext.jsx';
import { useAvisos } from '../context/AvisosContext.jsx';
import { reglas, validar } from '../services/validation.js';
import { useEnvio } from '../hooks.js';
import { rolTag } from '../services/catalogos.js';
import { proyectos as api } from '../services/qaflow.service.js';
import HistoriasTab from './proyecto/HistoriasTab.jsx';
import MiembrosTab from './proyecto/MiembrosTab.jsx';
import RolesTab from './proyecto/RolesTab.jsx';
import VersionesTab from './proyecto/VersionesTab.jsx';

// permiso: la pestaña se muestra si el rol tiene alguno (RBAC). plataforma: también para el admin de plataforma.
const TABS = [
  { id: 'historias', label: 'Historias', icon: 'bi-journal-text', permiso: ['historias:ver'] },
  { id: 'versiones', label: 'Versiones', icon: 'bi-tag' },
  { id: 'miembros', label: 'Miembros', icon: 'bi-people', plataforma: true },
  { id: 'roles', label: 'Roles', icon: 'bi-shield-check', permiso: ['roles:gestionar', 'miembros:gestionar'], plataforma: true },
];

function EditarProyecto({ proyecto, onClose, onGuardado }) {
  const [form, setForm] = useState({ nombre: proyecto.nombre, descripcion: proyecto.descripcion || '' });
  const { errores, error, enviando, enviar, revisar, limpiar } = useEnvio();
  const set = (k) => (e) => { limpiar(k); setForm({ ...form, [k]: e.target.value }); };
  const submit = async (e) => {
    e.preventDefault();
    if (!revisar(validar(form, {
      nombre: [reglas.requerido('Escribe el nombre del proyecto.'), reglas.largo(3, 100)],
      descripcion: [reglas.largo(1, 1000)],
    }))) return;
    const res = await enviar(() => api.update(proyecto.slug, { nombre: form.nombre.trim(), descripcion: form.descripcion.trim() }));
    if (res) onGuardado(res);
  };
  return (
    <Modal title="Editar proyecto" icon="bi-pencil-fill" onClose={onClose}
      footer={<><button type="button" className="btn btn-ghost" onClick={onClose}>Cancelar</button><button type="submit" form="f-ep" className="btn btn-primary" disabled={enviando}>Guardar</button></>}>
      <form id="f-ep" onSubmit={submit} noValidate className="d-grid gap-3">
        <Alert tipo="danger">{error}</Alert>
        <Field id="ep-nombre" label="Nombre" error={errores.nombre}>
          <input id="ep-nombre" className={`form-control ${errores.nombre ? 'is-invalid' : ''}`} value={form.nombre} onChange={set('nombre')} />
        </Field>
        <Field id="ep-desc" label="Descripción" error={errores.descripcion}>
          <textarea id="ep-desc" rows="3" className={`form-control ${errores.descripcion ? 'is-invalid' : ''}`} value={form.descripcion} onChange={set('descripcion')} />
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
  const { activo: proyecto, versiones, recargar, recargarVersiones, puedeGestionar, puede } = useProyecto();
  const tabs = TABS.filter((t) => (esAdmin ? t.plataforma : true) && (!t.permiso || puede(t.permiso)));
  const [params] = useSearchParams();
  const [tab, setTab] = useState(tabs[0].id);
  const { state, key } = useLocation();
  const hu = params.get('hu') || (state?.crear === 'historia' ? key : null);
  // Un enlace a una historia (?hu=HU-1) muestra la pestaña de historias.
  const [huVisto, setHuVisto] = useState(null);
  if (hu && hu !== huVisto) {
    setHuVisto(hu);
    if (tabs.some((t) => t.id === 'historias')) setTab('historias');
  }
  const [editar, setEditar] = useState(false);
  const [error, setError] = useState('');
  const { exito, confirmar } = useAvisos();

  const eliminar = async () => {
    if (!await confirmar({ titulo: `Eliminar el proyecto ${proyecto.nombre}`, mensaje: `¿Eliminar el proyecto ${proyecto.nombre}? Solo es posible si no tiene versiones ni historias. No se puede deshacer.`, confirmar: 'Eliminar proyecto' })) return;
    try { await api.remove(proyecto.slug); await recargar(); exito(`Proyecto ${proyecto.nombre} eliminado.`); navigate('/proyectos', { replace: true }); } catch (err) { setError(err.message); }
  };

  return (
    <>
      <div className="mb-2"><Link to="/proyectos" className="small text-decoration-none"><i aria-hidden="true" className="bi bi-arrow-left me-1" />Proyectos</Link></div>
      <PageHeader title={proyecto.nombre} subtitle={proyecto.descripcion || 'Sin descripción'}
        actions={<>
          <Tag item={rolTag(proyecto.miRol, proyecto.miRolNombre)} />
          {puedeGestionar && <button type="button" className="btn btn-soft btn-sm" onClick={() => setEditar(true)}><i aria-hidden="true" className="bi bi-pencil me-1" />Editar</button>}
          {esAdmin && <button type="button" className="btn btn-ghost btn-sm text-danger" onClick={eliminar}><i aria-hidden="true" className="bi bi-trash me-1" />Eliminar</button>}
        </>} />
      <Alert tipo="danger" onClose={() => setError('')}>{error}</Alert>
      {esAdmin && (
        <Alert tipo="info">
          Como administrador de plataforma gestionas los datos y los miembros del proyecto. El trabajo de calidad
          (historias, versiones, casos, defectos) lo hacen sus miembros, según los permisos de su rol.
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
        {tab === 'historias' && <HistoriasTab versiones={versiones} />}
        {tab === 'versiones' && <VersionesTab versiones={versiones} onCambio={recargarVersiones} />}
        {tab === 'miembros' && <MiembrosTab />}
        {tab === 'roles' && <RolesTab />}
      </div>
      {editar && <EditarProyecto proyecto={proyecto} onClose={() => setEditar(false)} onGuardado={async (p) => { setEditar(false); await recargar(); exito(`Proyecto ${p.nombre} actualizado.`); }} />}
    </>
  );
}
