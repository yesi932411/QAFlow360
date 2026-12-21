import { useCallback, useEffect, useMemo, useState } from 'react';
import UsuarioForm from '../components/UsuarioForm.jsx';
import { Avatar, EmptyState, PageHeader, Pill, Spinner } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { createUsuario, listUsuarios, updateUsuario } from '../services/usuarios.service.js';

const ROL = {
  admin: { label: 'Administrador', accent: '#6c5ce7' },
  qa: { label: 'QA', accent: '#00c2a8' },
};

// M01 · Administración de usuarios (solo administrador de plataforma).
export default function UsuariosPage() {
  const { usuario: yo } = useAuth();
  const [items, setItems] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [formulario, setFormulario] = useState(null); // null | 'nuevo' | usuario a editar

  // Pide una página; el estado cambia solo cuando llega la respuesta.
  const pedir = useCallback((siguiente) => listUsuarios({ limit: 20, cursor: siguiente })
    .then((res) => {
      setItems((prev) => (siguiente ? [...prev, ...res.items] : res.items));
      setCursor(res.nextCursor);
      setError('');
    })
    .catch((err) => setError(err.message))
    .finally(() => setCargando(false)), []);

  useEffect(() => { pedir(); }, [pedir]);

  // "Cargar más" (evento del usuario): aquí sí se muestra el spinner antes de pedir.
  const cargar = (siguiente) => {
    setCargando(true);
    setError('');
    pedir(siguiente);
  };

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return q ? items.filter((u) => `${u.nombre} ${u.correo}`.toLowerCase().includes(q)) : items;
  }, [items, busqueda]);

  const resumen = useMemo(() => ({
    total: items.length,
    activos: items.filter((u) => u.activo).length,
    admins: items.filter((u) => u.rol === 'admin').length,
  }), [items]);

  const reemplazar = (u) => setItems((prev) => prev.map((x) => (x.id === u.id ? u : x)));

  const guardar = async (data) => {
    if (formulario === 'nuevo') {
      const u = await createUsuario(data);
      setItems((prev) => [u, ...prev]);
      setAviso(`Usuario ${u.correo} creado.`);
    } else {
      reemplazar(await updateUsuario(formulario.id, data));
      setAviso('Cambios guardados.');
    }
    setFormulario(null);
  };

  const alternarActivo = async (u) => {
    setAviso('');
    setError('');
    try {
      reemplazar(await updateUsuario(u.id, { activo: !u.activo }));
      setAviso(`Cuenta ${u.activo ? 'desactivada' : 'activada'}: ${u.correo}.`);
    } catch (err) {
      setError(err.message);
    }
  };

  const abrir = (f) => { setAviso(''); setFormulario(f); };

  return (
    <>
      <PageHeader
        title="Usuarios"
        subtitle="Cuentas de la plataforma y su rol global."
        actions={!formulario && (
          <button type="button" className="btn btn-primary" onClick={() => abrir('nuevo')}>
            <i className="bi bi-plus-lg me-1" />Nuevo usuario
          </button>
        )}
      />

      <div className="row g-3 mb-4">
        {[
          { label: 'Usuarios', value: resumen.total, icon: 'bi-people-fill', accent: '#fd79a8' },
          { label: 'Activos', value: resumen.activos, icon: 'bi-person-check-fill', accent: '#22c55e' },
          { label: 'Administradores', value: resumen.admins, icon: 'bi-shield-lock-fill', accent: '#6c5ce7' },
        ].map((s) => (
          <div className="col-12 col-sm-4" key={s.label}>
            <div className="qf-card qf-stat d-flex align-items-center gap-3" style={{ '--accent': s.accent }}>
              <div className="qf-stat-icon"><i className={`bi ${s.icon}`} /></div>
              <div>
                <div className="qf-stat-value" style={{ fontSize: '1.6rem' }}>{s.value}</div>
                <div className="small text-body-secondary">{s.label}</div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {formulario && (
        <UsuarioForm key={formulario === 'nuevo' ? 'nuevo' : formulario.id} usuario={formulario === 'nuevo' ? null : formulario} onSubmit={guardar} onCancel={() => setFormulario(null)} />
      )}
      {aviso && <div className="alert alert-success d-flex align-items-center gap-2 py-2" role="status"><i className="bi bi-check-circle-fill" />{aviso}</div>}
      {error && <div className="alert alert-danger d-flex align-items-center gap-2 py-2" role="alert"><i className="bi bi-exclamation-circle-fill" />{error}</div>}

      <div className="qf-card overflow-hidden">
        <div className="p-3 border-bottom d-flex flex-wrap gap-2 align-items-center">
          <div className="position-relative flex-grow-1" style={{ maxWidth: 360 }}>
            <i className="bi bi-search position-absolute text-body-secondary" style={{ left: '.9rem', top: '.65rem' }} />
            <input type="search" className="form-control ps-5" placeholder="Buscar por nombre o correo" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} aria-label="Buscar usuarios" />
          </div>
        </div>
        <div className="table-responsive">
          <table className="table qf-table align-middle">
            <thead>
              <tr><th>Usuario</th><th>Rol</th><th>Estado</th><th className="text-end">Acciones</th></tr>
            </thead>
            <tbody>
              {visibles.map((u) => (
                <tr key={u.id}>
                  <td>
                    <div className="d-flex align-items-center gap-3">
                      <Avatar nombre={u.nombre} seed={u.id} />
                      <div className="overflow-hidden">
                        <div className="fw-semibold">{u.nombre}{u.id === yo.id && <span className="text-body-secondary fw-normal small"> (tú)</span>}</div>
                        <div className="small text-body-secondary text-break">{u.correo}</div>
                      </div>
                    </div>
                  </td>
                  <td><Pill accent={ROL[u.rol]?.accent}>{ROL[u.rol]?.label || u.rol}</Pill></td>
                  <td><Pill dot accent={u.activo ? '#22c55e' : '#a3a6bf'}>{u.activo ? 'Activo' : 'Inactivo'}</Pill></td>
                  <td className="text-end text-nowrap">
                    <button type="button" className="btn btn-ghost btn-icon" onClick={() => abrir(u)} title="Editar" aria-label={`Editar ${u.nombre}`}>
                      <i className="bi bi-pencil" />
                    </button>
                    {u.id !== yo.id && (
                      <button type="button" className={`btn btn-ghost btn-icon ${u.activo ? 'text-danger' : 'text-success'}`} onClick={() => alternarActivo(u)} title={u.activo ? 'Desactivar' : 'Activar'} aria-label={`${u.activo ? 'Desactivar' : 'Activar'} ${u.nombre}`}>
                        <i className={`bi ${u.activo ? 'bi-person-dash' : 'bi-person-check'}`} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!cargando && !visibles.length && (
          <EmptyState icon="bi-people" accent="#fd79a8" title={busqueda ? 'Sin resultados' : 'Aún no hay usuarios'}>
            {busqueda ? 'Prueba con otro nombre o correo.' : 'Crea la primera cuenta con el botón Nuevo usuario.'}
          </EmptyState>
        )}
        {cargando && <Spinner />}
        {!cargando && cursor && (
          <div className="text-center p-3 border-top">
            <button type="button" className="btn btn-soft" onClick={() => cargar(cursor)}>Cargar más</button>
          </div>
        )}
      </div>
    </>
  );
}
