import { useState } from 'react';
import { useProyecto } from '../context/ProyectoContext.jsx';
import { useCarga } from '../hooks.js';
import { roles as rolesApi } from '../services/qaflow.service.js';
import { EMAIL_RE, PASSWORD_HINT, PASSWORD_RE } from '../services/validation.js';

const VACIO = { nombre: '', correo: '', password: '', rol: 'qa', proyectoId: '' };

// Solo hay un administrador de plataforma (el de la seed): toda cuenta nueva es para un proyecto.
// Además de los del sistema, se ofrecen los roles globales creados en Roles y permisos (RBAC).
const SISTEMA = [
  { value: 'admin_proyecto', label: 'Administrador de proyecto', desc: 'Gestiona miembros, versiones y el trabajo de su proyecto', icon: 'bi-shield-lock', accent: '#6c5ce7' },
  { value: 'qa', label: 'QA', desc: 'Trabaja en las historias, casos y defectos del proyecto', icon: 'bi-person-check', accent: '#00c2a8' },
];

// Creación (nombre, correo, contraseña, tipo y proyecto) o edición (nombre y contraseña opcional).
// Los roles dentro de cada proyecto se cambian en sus Miembros.
export default function UsuarioForm({ usuario, onSubmit, onCancel }) {
  const editando = Boolean(usuario);
  const { proyectos } = useProyecto();
  const { data: globales } = useCarga(() => (editando ? Promise.resolve([]) : rolesApi.listGlobales()), [editando]);
  const TIPOS = [...SISTEMA, ...(globales || []).filter((r) => !r.sistema).map((r) => ({
    value: r.id, label: r.nombre, desc: r.descripcion || `${r.permisos.length} permisos`, icon: 'bi-person-badge', accent: '#8b5cf6',
  }))];
  const [form, setForm] = useState(editando ? { nombre: usuario.nombre, password: '' } : VACIO);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const validar = () => {
    const e = {};
    if (form.nombre.trim().length < 2) e.nombre = 'El nombre debe tener al menos 2 caracteres.';
    if (!editando && !EMAIL_RE.test(form.correo.trim())) e.correo = 'El correo no es válido.';
    if ((!editando || form.password) && !PASSWORD_RE.test(form.password)) e.password = PASSWORD_HINT;
    if (!editando && form.rol === 'admin_proyecto' && !form.proyectoId) e.proyectoId = 'Un administrador de proyecto necesita su proyecto.';
    return e;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    setError('');
    const e = validar();
    setErrors(e);
    if (Object.keys(e).length) return;

    const data = editando
      ? { nombre: form.nombre.trim(), ...(form.password ? { password: form.password } : {}) }
      : {
        nombre: form.nombre.trim(), correo: form.correo.trim(), password: form.password, rol: form.rol,
        ...(form.proyectoId ? { proyectoId: form.proyectoId } : {}),
      };
    setEnviando(true);
    try {
      await onSubmit(data);
    } catch (err) {
      setErrors(err.fieldErrors?.() || {});
      setError(err.status === 400 ? 'Revisa los campos marcados.' : err.message);
    } finally {
      setEnviando(false);
    }
  };

  const set = (campo) => (ev) => setForm({ ...form, [campo]: ev.target.value });
  const field = (campo) => `form-control ${errors[campo] ? 'is-invalid' : ''}`;

  return (
    <form onSubmit={submit} noValidate className="qf-card p-4 mb-4 qf-fade">
      <div className="d-flex align-items-center gap-2 mb-3">
        <span className="qf-nav-icon" style={{ '--accent': '#fd79a8' }}><i aria-hidden="true" className={`bi ${editando ? 'bi-pencil-fill' : 'bi-person-plus-fill'}`} /></span>
        <h2 className="h5 mb-0">{editando ? `Editar ${usuario.nombre}` : 'Nuevo usuario'}</h2>
      </div>
      <div className="row g-3">
        <div className="col-12 col-md-6">
          <label htmlFor="u-nombre" className="form-label">Nombre</label>
          <input id="u-nombre" className={field('nombre')} value={form.nombre} onChange={set('nombre')} placeholder="Ej. Ana Gómez" />
          {errors.nombre && <div className="invalid-feedback">{errors.nombre}</div>}
        </div>
        {editando ? (
          <div className="col-12 col-md-6">
            <label className="form-label">Correo</label>
            <input className="form-control" value={usuario.correo} disabled readOnly />
          </div>
        ) : (
          <div className="col-12 col-md-6">
            <label htmlFor="u-correo" className="form-label">Correo</label>
            <input id="u-correo" type="email" className={field('correo')} value={form.correo} onChange={set('correo')} autoComplete="off" placeholder="ana@empresa.com" />
            {errors.correo && <div className="invalid-feedback">{errors.correo}</div>}
          </div>
        )}
        <div className="col-12 col-md-6">
          <label htmlFor="u-password" className="form-label">{editando ? 'Nueva contraseña (opcional)' : 'Contraseña'}</label>
          <input id="u-password" type="password" className={field('password')} value={form.password} onChange={set('password')} autoComplete="new-password" />
          {errors.password ? <div className="invalid-feedback">{errors.password}</div> : <div className="form-text">{PASSWORD_HINT}</div>}
        </div>

        {editando ? (
          <div className="col-12 col-md-6">
            <span className="form-label d-block">Proyectos</span>
            {usuario.rol === 'admin' ? <span className="small text-body-secondary">Administrador de plataforma: gestiona todos los proyectos sin pertenecer a ninguno.</span>
              : usuario.proyectos?.length ? (
                <div className="d-flex flex-wrap gap-1">
                  {usuario.proyectos.map((p) => <span key={p.id} className="qf-chip">{p.nombre} · {p.rol === 'admin_proyecto' ? 'Admin' : p.rolNombre || 'QA'}</span>)}
                </div>
              ) : <span className="small text-body-secondary">Sin proyectos.</span>}
            <div className="form-text">El rol en cada proyecto se cambia en la pestaña Miembros del proyecto.</div>
          </div>
        ) : (
          <>
            <div className="col-12 col-md-6">
              <span className="form-label d-block">Tipo de cuenta</span>
              <div className="d-grid gap-2">
                {TIPOS.map((r) => (
                  <label key={r.value} className="d-flex align-items-center gap-2 p-2 rounded-3 border" style={{ cursor: 'pointer', borderColor: form.rol === r.value ? r.accent : undefined, background: form.rol === r.value ? `color-mix(in srgb, ${r.accent} 8%, white)` : undefined }}>
                    <input type="radio" name="rol" className="form-check-input m-0" value={r.value} checked={form.rol === r.value} onChange={set('rol')} />
                    <span className="qf-nav-icon" style={{ '--accent': r.accent }}><i aria-hidden="true" className={`bi ${r.icon}`} /></span>
                    <span className="lh-sm">
                      <span className="fw-semibold small d-block">{r.label}</span>
                      <span className="text-body-secondary" style={{ fontSize: '.75rem' }}>{r.desc}</span>
                    </span>
                  </label>
                ))}
              </div>
              {errors.rol && <div className="text-danger small mt-1">{errors.rol}</div>}
            </div>
            <div className="col-12 col-md-6">
              <label htmlFor="u-proyecto" className="form-label">Proyecto</label>
              <select id="u-proyecto" className={`form-select ${errors.proyectoId ? 'is-invalid' : ''}`} value={form.proyectoId} onChange={set('proyectoId')}>
                <option value="">{form.rol === 'admin_proyecto' ? 'Elige el proyecto…' : 'Sin proyecto por ahora'}</option>
                {proyectos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
              </select>
              {errors.proyectoId ? <div className="invalid-feedback">{errors.proyectoId}</div>
                : <div className="form-text">{form.rol === 'admin_proyecto' ? 'Obligatorio.' : 'Puedes asignarlo después en Miembros.'}</div>}
            </div>
          </>
        )}
      </div>
      {error && <div className="alert alert-danger d-flex align-items-center gap-2 py-2 mt-3 mb-0" role="alert"><i aria-hidden="true" className="bi bi-exclamation-circle-fill" />{error}</div>}
      <div className="d-flex flex-wrap gap-2 mt-4">
        <button type="submit" className="btn btn-primary" disabled={enviando}>{enviando ? 'Guardando…' : 'Guardar'}</button>
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={enviando}>Cancelar</button>
      </div>
    </form>
  );
}
