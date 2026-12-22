import { useState } from 'react';
import { useEnvio } from '../hooks.js';
import { reglas, validar } from '../services/validation.js';
import { rolTag } from '../services/catalogos.js';
import { Alert, EmptyState, Field, Modal, Pill, Tag } from './ui.jsx';

// RBAC (ADR-006 del backend): editor de roles y tabla de roles, compartidos por la pantalla de
// plataforma (/roles) y la pestaña Roles de cada proyecto.
// El catálogo de permisos viene del backend, sincronizado desde sus endpoints.

const AMBITO = {
  sistema: { label: 'Del sistema', accent: '#6c5ce7', icon: 'bi-lock-fill' },
  global: { label: 'Global', accent: '#4facfe', icon: 'bi-globe2' },
  proyecto: { label: 'De este proyecto', accent: '#00c2a8', icon: 'bi-kanban' },
};
const ambitoDe = (r) => AMBITO[r.sistema ? 'sistema' : r.ambito];

// modo: 'crear' | 'editar' | 'permisos' (solo permisos: rol QA) | 'ver' (solo lectura)
// tope: permisos que puede otorgar quien edita (null = sin límite, admin de plataforma).
export function EditorRol({ rol, catalogo, tope = null, modo = 'crear', onClose, onGuardar }) {
  const [form, setForm] = useState({ nombre: rol?.nombre || '', descripcion: rol?.descripcion || '', permisos: rol?.permisos || [] });
  const { errores, error, enviando, enviar, revisar, limpiar } = useEnvio();
  const soloLectura = modo === 'ver';
  const conDatos = modo === 'crear' || modo === 'editar';
  const otorgable = (clave) => !tope || tope.includes(clave);
  const marcado = (clave) => form.permisos.includes(clave);
  const cambiar = (clave, si) => setForm((f) => ({ ...f, permisos: si ? [...f.permisos, clave] : f.permisos.filter((p) => p !== clave) }));
  const todosDe = (modulo, si) => setForm((f) => {
    const claves = modulo.permisos.map((p) => p.clave).filter(otorgable);
    return { ...f, permisos: si ? [...new Set([...f.permisos, ...claves])] : f.permisos.filter((p) => !claves.includes(p)) };
  });

  const submit = async (e) => {
    e.preventDefault();
    if (conDatos && !revisar(validar(form, {
      nombre: [reglas.requerido('Escribe el nombre del rol.'), reglas.largo(3, 50)],
      descripcion: [reglas.largo(1, 200)],
    }))) return;
    const data = conDatos
      ? { nombre: form.nombre.trim(), descripcion: form.descripcion.trim(), permisos: form.permisos }
      : { permisos: form.permisos };
    const res = await enviar(() => onGuardar(data));
    if (res) onClose();
  };

  const titulo = modo === 'crear' ? 'Nuevo rol' : `${soloLectura ? '' : 'Editar '}${rol.nombre}`;
  return (
    <Modal title={titulo} icon="bi-shield-check" accent="#8b5cf6" size="modal-lg" onClose={onClose}
      footer={soloLectura
        ? <button type="button" className="btn btn-primary" onClick={onClose}>Cerrar</button>
        : <><button type="button" className="btn btn-ghost" onClick={onClose}>Cancelar</button><button type="submit" form="f-rol" className="btn btn-primary" disabled={enviando}>Guardar</button></>}>
      <form id="f-rol" onSubmit={submit} noValidate className="d-grid gap-3">
        <Alert tipo="danger">{error}</Alert>
        {rol?.descripcion && !conDatos && <p className="text-body-secondary mb-0">{rol.descripcion}</p>}
        {conDatos && (
          <div className="row g-3">
            <Field id="r-nombre" label="Nombre" error={errores.nombre} className="col-12 col-md-5">
              <input id="r-nombre" className={`form-control ${errores.nombre ? 'is-invalid' : ''}`} value={form.nombre} onChange={(e) => { limpiar('nombre'); setForm({ ...form, nombre: e.target.value }); }} autoFocus />
            </Field>
            <Field id="r-desc" label="Descripción" error={errores.descripcion} className="col-12 col-md-7">
              <input id="r-desc" className={`form-control ${errores.descripcion ? 'is-invalid' : ''}`} value={form.descripcion} onChange={(e) => { limpiar('descripcion'); setForm({ ...form, descripcion: e.target.value }); }} placeholder="Qué hace quien tiene este rol" />
            </Field>
          </div>
        )}
        <div>
          <div className="d-flex justify-content-between align-items-center mb-2">
            <span className="form-label mb-0">Permisos <span className="text-body-secondary small">({form.permisos.length} marcados)</span></span>
            {errores.permisos && <span className="invalid-feedback d-block w-auto">{errores.permisos}</span>}
          </div>
          {tope && !soloLectura && <p className="small text-body-secondary">Solo puedes otorgar los permisos que tú tienes en este proyecto; los demás aparecen deshabilitados.</p>}
          <div className="row g-3">
            {catalogo.map((m) => (
              <div className="col-12 col-md-6" key={m.modulo}>
                <fieldset className="border rounded-3 p-3 h-100">
                  <legend className="float-none w-auto fs-6 fw-semibold px-1 mb-1 d-flex align-items-center gap-2">
                    {m.nombre}
                    {!soloLectura && (
                      <span className="d-inline-flex gap-1">
                        <button type="button" className="btn btn-link btn-sm p-0 small" onClick={() => todosDe(m, true)} aria-label={`Marcar todos los permisos de ${m.nombre}`}>Todos</button>
                        <span className="text-body-secondary">·</span>
                        <button type="button" className="btn btn-link btn-sm p-0 small" onClick={() => todosDe(m, false)} aria-label={`Quitar los permisos de ${m.nombre}`}>Ninguno</button>
                      </span>
                    )}
                  </legend>
                  {m.permisos.map((p) => (
                    <div className="form-check" key={p.clave} title={p.endpoints?.join('\n')}>
                      <input id={`perm-${p.clave}`} type="checkbox" className="form-check-input" checked={marcado(p.clave)}
                        disabled={soloLectura || !otorgable(p.clave)} onChange={(e) => cambiar(p.clave, e.target.checked)} />
                      <label htmlFor={`perm-${p.clave}`} className="form-check-label small">
                        {p.descripcion} <span className="qf-mono text-body-secondary" style={{ fontSize: '.7rem' }}>{p.clave}</span>
                      </label>
                    </div>
                  ))}
                </fieldset>
              </div>
            ))}
          </div>
        </div>
      </form>
    </Modal>
  );
}

// Tabla de roles. acciones(r) devuelve los botones de cada fila.
export function TablaRoles({ roles, total, acciones }) {
  if (!roles.length) return <EmptyState icon="bi-shield-check" accent="#8b5cf6" title="Sin roles" />;
  return (
    <div className="table-responsive">
      <table className="table qf-table align-middle">
        <thead><tr><th>Rol</th><th>Tipo</th><th>Permisos</th><th>Miembros</th><th className="text-end">Acciones</th></tr></thead>
        <tbody>
          {roles.map((r) => (
            <tr key={r.id}>
              <td>
                <Tag item={rolTag(r.id, r.nombre)} />
                {r.descripcion && <div className="small text-body-secondary mt-1">{r.descripcion}</div>}
              </td>
              <td><Tag item={ambitoDe(r)} /></td>
              <td className="small"><Pill>{r.permisos.length} de {total}</Pill></td>
              <td className="small">{r.miembros ?? '—'}</td>
              <td className="text-end text-nowrap">{acciones(r)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
