import { useState } from 'react';
import { Alert, Avatar, EmptyState, Field, Modal, Spinner, Tag } from '../../components/ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCarga, useEnvio } from '../../hooks.js';
import { useProyecto } from '../../context/ProyectoContext.jsx';
import { useAvisos } from '../../context/AvisosContext.jsx';
import { rolTag } from '../../services/catalogos.js';
import { proyectos as api, roles as rolesApi } from '../../services/qaflow.service.js';
import { PASSWORD_HINT, reglas, validar } from '../../services/validation.js';

// roles: los que quien agrega puede asignar (dentro de su tope, RBAC).
function AgregarMiembro({ roles, onClose, onAgregado }) {
  const { slug } = useProyecto();
  const inicial = roles.find((r) => r.id === 'qa') || roles[0];
  const [form, setForm] = useState({ correo: '', rol: inicial?.id || '', nombre: '', password: '' });
  const [crear, setCrear] = useState(false);
  const [info, setInfo] = useState('');
  const { errores, error, enviando, enviar, setErrores, setError, revisar, limpiar } = useEnvio();
  const set = (k) => (e) => { limpiar(k); setForm({ ...form, [k]: e.target.value }); };
  const submit = async (e) => {
    e.preventDefault();
    setInfo('');
    if (!revisar(validar(form, {
      correo: [reglas.requerido('Escribe el correo de la persona.'), reglas.correo()],
      rol: [reglas.requerido('Elige el rol en el proyecto.')],
      nombre: crear ? [reglas.requerido('Escribe el nombre de la persona.'), reglas.largo(2, 100)] : [],
      password: crear ? [reglas.requerido('Escribe una contraseña inicial.'), reglas.clave()] : [],
    }))) return;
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
        <Field id="m-rol" label="Rol en el proyecto" error={errores.rol} hint={roles.find((r) => r.id === form.rol)?.descripcion}>
          <select id="m-rol" className={`form-select ${errores.rol ? 'is-invalid' : ''}`} value={form.rol} onChange={set('rol')}>
            {roles.map((r) => <option key={r.id} value={r.id}>{r.nombre} ({r.permisos.length} permisos)</option>)}
          </select>
        </Field>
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

export default function MiembrosTab() {
  const { slug, puede } = useProyecto();
  const { usuario: yo } = useAuth();
  const puedeAdministrar = puede('miembros:gestionar');
  const { data, cargando, error, recargar } = useCarga(() => api.miembros(slug), [slug]);
  // Roles del proyecto con "asignable" según el tope de quien gestiona.
  const { data: roles } = useCarga(() => (puedeAdministrar ? rolesApi.list(slug) : Promise.resolve([])), [slug, puedeAdministrar]);
  const asignables = (roles || []).filter((r) => r.asignable);
  const alcanza = (rolId) => asignables.some((r) => r.id === rolId);
  const [agregar, setAgregar] = useState(false);
  const { exito, confirmar } = useAvisos();
  const [errorAccion, setErrorAccion] = useState('');

  const accion = async (fn, ok) => {
    setErrorAccion('');
    try { await fn(); await recargar(); exito(ok); } catch (err) { setErrorAccion(err.message); }
  };
  const quitar = async (m) => {
    if (!await confirmar({ titulo: 'Quitar miembro', mensaje: `¿Quitar a ${m.nombre} del proyecto? Dejará de verlo; su cuenta sigue activa.`, confirmar: 'Quitar' })) return;
    accion(() => api.removeMiembro(slug, m.id), `${m.nombre} ya no es miembro.`);
  };

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <p className="text-body-secondary small mb-0">Cada miembro ve solo los proyectos a los que pertenece.</p>
        {puedeAdministrar && <button type="button" className="btn btn-primary" disabled={!asignables.length} onClick={() => setAgregar(true)}><i aria-hidden="true" className="bi bi-person-plus me-1" />Agregar miembro</button>}
      </div>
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
                    <td><Tag item={rolTag(m.rolProyecto, m.rolNombre)} /></td>
                    {puedeAdministrar && !alcanza(m.rolProyecto) && (
                      <td className="text-end small text-body-secondary">Su rol tiene permisos que tú no tienes</td>
                    )}
                    {puedeAdministrar && alcanza(m.rolProyecto) && (
                      <td className="text-end text-nowrap">
                        <select className="form-select form-select-sm d-inline-block w-auto me-2" value={m.rolProyecto} aria-label={`Rol de ${m.nombre}`}
                          onChange={(e) => accion(() => api.updateMiembro(slug, m.id, { rol: e.target.value }), `Rol de ${m.nombre} actualizado.`)}>
                          {asignables.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
                        </select>
                        <button type="button" className="btn btn-ghost btn-icon text-danger" aria-label={`Quitar a ${m.nombre}`} title="Quitar del proyecto"
                          onClick={() => quitar(m)}>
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
      {agregar && <AgregarMiembro roles={asignables} onClose={() => setAgregar(false)} onAgregado={async (m) => { setAgregar(false); await recargar(); exito(m.cuentaCreada ? `Cuenta creada para ${m.correo} y agregada al proyecto.` : `${m.nombre} agregado al proyecto.`); }} />}
    </>
  );
}
