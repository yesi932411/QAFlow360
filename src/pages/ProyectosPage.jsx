import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, EmptyState, Field, Modal, PageHeader, Spinner, Tag } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useProyecto } from '../context/ProyectoContext.jsx';
import { useAvisos } from '../context/AvisosContext.jsx';
import { reglas, validar } from '../services/validation.js';
import { useCarga, useEnvio } from '../hooks.js';
import { fecha, rolTag } from '../services/catalogos.js';
import { proyectos as api } from '../services/qaflow.service.js';
import { listUsuarios } from '../services/usuarios.service.js';

const ACENTOS = ['#6c5ce7', '#4facfe', '#00c2a8', '#fd79a8', '#ffb020', '#a55eea'];

function NuevoProyecto({ onClose, onCreado }) {
  const { data: usuarios } = useCarga(() => listUsuarios({ limit: 100 }).then((r) => r.items.filter((u) => u.activo && u.rol !== 'admin')), []);
  const [form, setForm] = useState({ nombre: '', descripcion: '', responsableId: '' });
  const { errores, error, enviando, enviar, revisar, limpiar } = useEnvio();
  const set = (k) => (e) => { limpiar(k); setForm({ ...form, [k]: e.target.value }); };

  const submit = async (e) => {
    e.preventDefault();
    if (!revisar(validar(form, {
      nombre: [reglas.requerido('Escribe el nombre del proyecto.'), reglas.largo(3, 100)],
      descripcion: [reglas.largo(1, 1000)],
    }))) return;
    const p = await enviar(() => api.create({
      nombre: form.nombre.trim(),
      ...(form.descripcion.trim() ? { descripcion: form.descripcion.trim() } : {}),
      ...(form.responsableId ? { responsableId: form.responsableId } : {}),
    }));
    if (p) onCreado(p);
  };

  return (
    <Modal title="Nuevo proyecto" icon="bi-kanban-fill" accent="#4facfe" onClose={onClose}
      footer={<><button type="button" className="btn btn-ghost" onClick={onClose}>Cancelar</button><button type="submit" form="f-proyecto" className="btn btn-primary" disabled={enviando}>Crear proyecto</button></>}>
      <form id="f-proyecto" onSubmit={submit} noValidate className="d-grid gap-3">
        <Alert tipo="danger">{error}</Alert>
        <Field id="p-nombre" label="Nombre" error={errores.nombre} hint="La dirección del proyecto (/t/…) se genera con este nombre y no cambia después.">
          <input id="p-nombre" className={`form-control ${errores.nombre ? 'is-invalid' : ''}`} value={form.nombre} onChange={set('nombre')} placeholder="Ej. Portal de pagos" autoFocus />
        </Field>
        <Field id="p-desc" label="Descripción" error={errores.descripcion}>
          <textarea id="p-desc" rows="3" className={`form-control ${errores.descripcion ? 'is-invalid' : ''}`} value={form.descripcion} onChange={set('descripcion')} />
        </Field>
        <Field id="p-resp" label="Administrador del proyecto" error={errores.responsableId} hint="Queda como admin del proyecto y lidera su trabajo. El administrador de plataforma no puede ser líder ni miembro.">
          <select id="p-resp" className="form-select" value={form.responsableId} onChange={set('responsableId')}>
            <option value="">Sin asignar por ahora</option>
            {(usuarios || []).map((u) => <option key={u.id} value={u.id}>{u.nombre} · {u.correo}</option>)}
          </select>
        </Field>
      </form>
    </Modal>
  );
}

// M02 · Proyectos del usuario (el admin de plataforma ve todos).
export default function ProyectosPage() {
  const { esAdmin } = useAuth();
  const { proyectos, slug, cargando, recargar } = useProyecto();
  const [nuevo, setNuevo] = useState(false);
  const { exito } = useAvisos();

  return (
    <>
      <PageHeader title="Proyectos" subtitle={esAdmin ? 'Todos los proyectos de la plataforma.' : 'Los proyectos donde eres miembro.'}
        actions={esAdmin && <button type="button" className="btn btn-primary" onClick={() => setNuevo(true)}><i aria-hidden="true" className="bi bi-plus-lg me-1" />Nuevo proyecto</button>} />
      {cargando && <Spinner />}
      {!cargando && !proyectos.length && (
        <div className="qf-card"><EmptyState icon="bi-kanban" accent="#4facfe" title="Aún no hay proyectos">{esAdmin ? 'Crea el primero con Nuevo proyecto.' : 'Pide al administrador que te agregue a un proyecto.'}</EmptyState></div>
      )}
      <div className="row g-3">
        {proyectos.map((p, i) => (
          <div className="col-12 col-md-6 col-xl-4" key={p.id}>
            <Link to={`/t/${p.slug}/proyecto`} className={`qf-card qf-project-card ${slug === p.slug ? 'is-active' : ''}`}>
              <div className="d-flex align-items-center gap-3 mb-3">
                <span className="qf-stat-icon" style={{ '--accent': ACENTOS[i % ACENTOS.length] }}><i aria-hidden="true" className="bi bi-kanban-fill" /></span>
                <div className="overflow-hidden">
                  <div className="fw-bold text-truncate">{p.nombre}</div>
                  <div className="small text-body-secondary text-truncate"><span className="qf-mono">/t/{p.slug}</span> · Creado {fecha(p.creadoEn)}</div>
                </div>
              </div>
              <p className="small text-body-secondary mb-3" style={{ minHeight: '2.5em' }}>{p.descripcion || 'Sin descripción'}</p>
              <div className="d-flex justify-content-between align-items-center">
                <Tag item={rolTag(p.miRol, p.miRolNombre)} />
                <span className="small fw-semibold text-primary">Abrir <i aria-hidden="true" className="bi bi-arrow-right" /></span>
              </div>
            </Link>
          </div>
        ))}
      </div>
      {nuevo && <NuevoProyecto onClose={() => setNuevo(false)} onCreado={async (p) => { setNuevo(false); await recargar(); exito(`Proyecto ${p.nombre} creado en /t/${p.slug}.`); }} />}
    </>
  );
}
