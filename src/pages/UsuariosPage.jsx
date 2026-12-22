import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import UsuarioForm from '../components/UsuarioForm.jsx';
import { Avatar, EmptyState, PageHeader, Pill, Spinner } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useAvisos } from '../context/AvisosContext.jsx';
import { createUsuario, listUsuarios, updateUsuario } from '../services/usuarios.service.js';

const ROL_PROYECTO = {
  admin_proyecto: { label: 'Admin', accent: '#6c5ce7' },
  qa: { label: 'QA', accent: '#00c2a8' },
};

// M01 · Administración de usuarios (solo administrador de plataforma).
export default function UsuariosPage() {
  const { usuario: yo } = useAuth();
  const [items, setItems] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const { exito, confirmar } = useAvisos();
  const [busqueda, setBusqueda] = useState('');
  const [resultados, setResultados] = useState(null); // búsqueda en el servidor; null = sin búsqueda
  const ultimaBusqueda = useRef(0);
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

  // La búsqueda la hace el servidor sobre todas las cuentas (no solo las páginas ya cargadas).
  // Se espera a que la persona deje de escribir; si llegan respuestas viejas, gana la última.
  useEffect(() => {
    const q = busqueda.trim();
    const id = ++ultimaBusqueda.current;
    const t = setTimeout(() => {
      if (!q) { setResultados(null); return; }
      listUsuarios({ limit: 100, q })
        .then((res) => { if (id === ultimaBusqueda.current) { setResultados(res.items); setError(''); } })
        .catch((err) => { if (id === ultimaBusqueda.current) setError(err.message); });
    }, 300);
    return () => clearTimeout(t);
  }, [busqueda]);

  const visibles = resultados ?? items;

  const resumen = useMemo(() => ({
    total: items.length,
    activos: items.filter((u) => u.activo).length,
    adminsProyecto: items.filter((u) => u.proyectos?.some((p) => p.rol === 'admin_proyecto')).length,
  }), [items]);

  // PATCH no devuelve los proyectos de la cuenta: se conservan los que ya había.
  const reemplazar = (u) => {
    const fundir = (lista) => lista.map((x) => (x.id === u.id ? { ...x, ...u } : x));
    setItems(fundir);
    setResultados((r) => (r ? fundir(r) : r));
  };

  const guardar = async (data) => {
    if (formulario === 'nuevo') {
      const u = await createUsuario(data);
      setItems((prev) => [u, ...prev]);
      exito(`Usuario ${u.correo} creado.`);
    } else {
      reemplazar(await updateUsuario(formulario.id, data));
      exito(`Cambios guardados en ${formulario.correo}.`);
    }
    setFormulario(null);
  };

  const alternarActivo = async (u) => {
    // Desactivar deja a la persona sin acceso: se confirma. Activar no.
    if (u.activo && !await confirmar({ titulo: 'Desactivar cuenta', mensaje: `¿Desactivar la cuenta de ${u.nombre} (${u.correo})? No podrá iniciar sesión hasta que la actives de nuevo.`, confirmar: 'Desactivar' })) return;
    setError('');
    try {
      reemplazar(await updateUsuario(u.id, { activo: !u.activo }));
      exito(`Cuenta ${u.activo ? 'desactivada' : 'activada'}: ${u.correo}.`);
    } catch (err) {
      setError(err.message);
    }
  };

  const abrir = (f) => setFormulario(f);

  return (
    <>
      <PageHeader
        title="Usuarios"
        subtitle="Cuentas de la plataforma y los proyectos a los que pertenece cada una."
        actions={!formulario && (
          <button type="button" className="btn btn-primary" onClick={() => abrir('nuevo')}>
            <i aria-hidden="true" className="bi bi-plus-lg me-1" />Nuevo usuario
          </button>
        )}
      />

      <div className="row g-3 mb-4">
        {[
          { label: 'Usuarios', value: resumen.total, icon: 'bi-people-fill', accent: '#fd79a8' },
          { label: 'Activos', value: resumen.activos, icon: 'bi-person-check-fill', accent: '#22c55e' },
          { label: 'Admins de proyecto', value: resumen.adminsProyecto, icon: 'bi-shield-lock-fill', accent: '#6c5ce7' },
        ].map((s) => (
          <div className="col-12 col-sm-4" key={s.label}>
            <div className="qf-card qf-stat d-flex align-items-center gap-3" style={{ '--accent': s.accent }}>
              <div className="qf-stat-icon"><i aria-hidden="true" className={`bi ${s.icon}`} /></div>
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
      {error && <div className="alert alert-danger d-flex align-items-center gap-2 py-2" role="alert"><i aria-hidden="true" className="bi bi-exclamation-circle-fill" />{error}</div>}

      <div className="qf-card overflow-hidden">
        <div className="p-3 border-bottom d-flex flex-wrap gap-2 align-items-center">
          <div className="position-relative flex-grow-1" style={{ maxWidth: 360 }}>
            <i aria-hidden="true" className="bi bi-search position-absolute text-body-secondary" style={{ left: '.9rem', top: '.65rem' }} />
            <input type="search" className="form-control ps-5" placeholder="Buscar por nombre o correo" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} aria-label="Buscar usuarios" />
          </div>
        </div>
        <div className="table-responsive">
          <table className="table qf-table align-middle">
            <thead>
              <tr><th>Usuario</th><th>Proyectos</th><th>Estado</th><th className="text-end">Acciones</th></tr>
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
                  <td>
                    {u.rol === 'admin' ? <Pill accent="#fd79a8">Administrador de plataforma</Pill>
                      : u.proyectos?.length ? (
                        <div className="d-flex flex-wrap gap-1">
                          {u.proyectos.map((p) => <Pill key={p.id} accent={ROL_PROYECTO[p.rol]?.accent || '#8b5cf6'}>{p.nombre} · {ROL_PROYECTO[p.rol]?.label || p.rolNombre}</Pill>)}
                        </div>
                      ) : <span className="small text-body-secondary">Sin proyectos</span>}
                  </td>
                  <td><Pill dot accent={u.activo ? '#22c55e' : '#a3a6bf'}>{u.activo ? 'Activo' : 'Inactivo'}</Pill></td>
                  <td className="text-end text-nowrap">
                    <button type="button" className="btn btn-ghost btn-icon" onClick={() => abrir(u)} title="Editar" aria-label={`Editar ${u.nombre}`}>
                      <i aria-hidden="true" className="bi bi-pencil" />
                    </button>
                    {u.id !== yo.id && u.rol !== 'admin' && (
                      <button type="button" className={`btn btn-ghost btn-icon ${u.activo ? 'text-danger' : 'text-success'}`} onClick={() => alternarActivo(u)} title={u.activo ? 'Desactivar' : 'Activar'} aria-label={`${u.activo ? 'Desactivar' : 'Activar'} ${u.nombre}`}>
                        <i aria-hidden="true" className={`bi ${u.activo ? 'bi-person-dash' : 'bi-person-check'}`} />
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
        {!cargando && cursor && resultados === null && (
          <div className="text-center p-3 border-top">
            <button type="button" className="btn btn-soft" onClick={() => cargar(cursor)}>Cargar más</button>
          </div>
        )}
      </div>
    </>
  );
}
