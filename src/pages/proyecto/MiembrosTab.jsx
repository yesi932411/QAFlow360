import { useState } from 'react';
import { Alert, Avatar, EmptyState, Field, Modal, Spinner, Tag } from '../../components/ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCarga, useEnvio } from '../../hooks.js';
import { useProyecto } from '../../context/ProyectoContext.jsx';
import { ROLES_PROYECTO } from '../../services/catalogos.js';
import { proyectos as api } from '../../services/qaflow.service.js';
import { EMAIL_RE, PASSWORD_HINT } from '../../services/validation.js';

function AgregarMiembro({ onClose, onAgregado }) {
  const { slug } = useProyecto();
  const [form, setForm] = useState({ correo: '', rol: 'qa', nombre: '', password: '' });
  const [crear, setCrear] = useState(false);
  const [info, setInfo] = useState('');
  const { errores, error, enviando, enviar, setErrores, setError } = useEnvio();
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    setInfo('');
    if (!EMAIL_RE.test(form.correo.trim())) { setErrores({ correo: 'El correo no es válido.' }); return; }
    const data = { correo: form.correo.trim(), rol: form.rol, ...(crear ? { nombre: form.nombre.trim(), password: form.password } : {}) };
    // Solo un 400 que pide nombre o contraseña significa "la cuenta no existe"; cualquier otro
    // error (ya es miembro, correo del admin de plataforma...) se muestra tal cual.
    let faltaCuenta = false;
    const res = await enviar(() => api.addMiembro(slug, data).catch((err) => {
      faltaCuenta = !crear && err.status === 400 && err.details.some((d) => d.campo === 'nombre' || d.campo === 'password');
      throw err;
    }));
    if (res) onAgregado(res);
    else if (faltaCuenta) {
      setCrear(true);
      setErrores({});
      setError('');
      setInfo('Esa persona aún no tiene cuenta: escribe su nombre y una contraseña inicial para crearla.');
    }
  };
  return (
    <Modal title="Agregar miembro" icon="bi-person-plus-fill" accent="#00c2a8" onClose={onClose}
      footer={<><button type="button" className="btn btn-ghost" onClick={onClose}>Cancelar</button><button type="submit" form="f-miembro" className="btn btn-primary" disabled={enviando}>{crear ? 'Crear cuenta y agregar' : 'Agregar'}</button></>}>
      <form id="f-miembro" onSubmit={submit} noValidate className="d-grid gap-3">
        <Alert tipo="info">{info}</Alert>
        <Alert tipo="danger">{error}</Alert>
        <Field id="m-correo" label="Correo" error={errores.correo}>
          <input id="m-correo" type="email" className={`form-control ${errores.correo ? 'is-invalid' : ''}`} value={form.correo} onChange={set('correo')} autoFocus />
        </Field>
        <div>
          <span className="form-label d-block">Rol en el proyecto</span>
          <div className="btn-group w-100" role="group">
            {['qa', 'admin_proyecto'].map((r) => (
              <button key={r} type="button" className={`btn ${form.rol === r ? 'btn-primary' : 'btn-soft'}`} onClick={() => setForm({ ...form, rol: r })}>
                <i aria-hidden="true" className={`bi ${ROLES_PROYECTO[r].icon} me-1`} />{ROLES_PROYECTO[r].label}
              </button>
            ))}
          </div>
        </div>
        <div className="form-check">
          <input id="m-crear" type="checkbox" className="form-check-input" checked={crear} onChange={(e) => setCrear(e.target.checked)} />
          <label htmlFor="m-crear" className="form-check-label">La persona no tiene cuenta: crearla</label>
        </div>
        {crear && <>
          <Field id="m-nombre" label="Nombre" error={errores.nombre}>
            <input id="m-nombre" className={`form-control ${errores.nombre ? 'is-invalid' : ''}`} value={form.nombre} onChange={set('nombre')} />
          </Field>
          <Field id="m-pass" label="Contraseña inicial" error={errores.password} hint={PASSWORD_HINT}>
            <input id="m-pass" type="password" className={`form-control ${errores.password ? 'is-invalid' : ''}`} value={form.password} onChange={set('password')} autoComplete="new-password" />
          </Field>
        </>}
      </form>
    </Modal>
  );
}

export default function MiembrosTab({ puedeAdministrar }) {
  const { slug } = useProyecto();
  const { usuario: yo } = useAuth();
  const { data, cargando, error, recargar } = useCarga(() => api.miembros(slug), [slug]);
  const [agregar, setAgregar] = useState(false);
  const [aviso, setAviso] = useState('');
  const [errorAccion, setErrorAccion] = useState('');

  const accion = async (fn, ok) => {
    setErrorAccion('');
    try { await fn(); await recargar(); setAviso(ok); } catch (err) { setErrorAccion(err.message); }
  };

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <p className="text-body-secondary small mb-0">Cada miembro ve solo los proyectos a los que pertenece.</p>
        {puedeAdministrar && <button type="button" className="btn btn-primary" onClick={() => setAgregar(true)}><i aria-hidden="true" className="bi bi-person-plus me-1" />Agregar miembro</button>}
      </div>
      <Alert onClose={() => setAviso('')}>{aviso}</Alert>
      <Alert tipo="danger" onClose={() => setErrorAccion('')}>{error || errorAccion}</Alert>
      <div className="qf-card overflow-hidden">
        {cargando ? <Spinner /> : !data?.length ? <EmptyState icon="bi-people" accent="#00c2a8" title="Sin miembros" /> : (
          <div className="table-responsive">
            <table className="table qf-table align-middle">
              <thead><tr><th>Miembro</th><th>Rol</th>{puedeAdministrar && <th className="text-end">Acciones</th>}</tr></thead>
              <tbody>
                {data.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <div className="d-flex align-items-center gap-3">
                        <Avatar nombre={m.nombre} seed={m.id} />
                        <div className="overflow-hidden">
                          <div className="fw-semibold">{m.nombre}{m.id === yo.id && <span className="text-body-secondary fw-normal small"> (tú)</span>}</div>
                          <div className="small text-body-secondary text-break">{m.correo}</div>
                        </div>
                      </div>
                    </td>
                    <td><Tag item={ROLES_PROYECTO[m.rolProyecto]} /></td>
                    {puedeAdministrar && (
                      <td className="text-end text-nowrap">
                        <select className="form-select form-select-sm d-inline-block w-auto me-2" value={m.rolProyecto} aria-label={`Rol de ${m.nombre}`}
                          onChange={(e) => accion(() => api.updateMiembro(slug, m.id, { rol: e.target.value }), `Rol de ${m.nombre} actualizado.`)}>
                          <option value="qa">QA</option>
                          <option value="admin_proyecto">Admin del proyecto</option>
                        </select>
                        <button type="button" className="btn btn-ghost btn-icon text-danger" aria-label={`Quitar a ${m.nombre}`} title="Quitar del proyecto"
                          onClick={() => window.confirm(`¿Quitar a ${m.nombre} del proyecto?`) && accion(() => api.removeMiembro(slug, m.id), `${m.nombre} ya no es miembro.`)}>
                          <i aria-hidden="true" className="bi bi-person-dash" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {agregar && <AgregarMiembro onClose={() => setAgregar(false)} onAgregado={async (m) => { setAgregar(false); await recargar(); setAviso(m.cuentaCreada ? `Cuenta creada para ${m.correo} y agregada al proyecto.` : `${m.nombre} agregado al proyecto.`); }} />}
    </>
  );
}
