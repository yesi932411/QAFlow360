import { useState } from 'react';
import { EditorRol, TablaRoles } from '../components/RolesAdmin.jsx';
import { totalPermisos } from '../services/catalogos.js';
import { Alert, PageHeader, Spinner } from '../components/ui.jsx';
import { useCarga } from '../hooks.js';
import { useAvisos } from '../context/AvisosContext.jsx';
import { permisos as permisosApi, roles as api } from '../services/qaflow.service.js';

// RBAC · Roles del sistema y globales (solo el admin de plataforma).
//   Admin del proyecto: fijo, todos los permisos. QA: se editan sus permisos.
//   Globales: se pueden asignar en cualquier proyecto. Cada proyecto puede crear además los suyos.
export default function RolesPage() {
  const { data: catalogo } = useCarga(() => permisosApi.catalogo(), []);
  const { data: roles, cargando, error, recargar } = useCarga(() => api.listGlobales(), []);
  const [editor, setEditor] = useState(null); // { modo, rol? }
  const { exito, confirmar } = useAvisos();
  const [errorAccion, setErrorAccion] = useState('');

  const guardar = async (data) => {
    const r = editor.modo === 'crear' ? await api.createGlobal(data) : await api.updateGlobal(editor.rol.id, data);
    await recargar();
    exito(`Rol ${r.nombre} guardado.`);
    return r;
  };
  const eliminar = async (r) => {
    if (!await confirmar({ titulo: `Eliminar el rol ${r.nombre}`, mensaje: `¿Eliminar el rol ${r.nombre}? Solo es posible si ningún miembro lo tiene asignado.`, confirmar: 'Eliminar' })) return;
    setErrorAccion('');
    try { await api.removeGlobal(r.id); await recargar(); exito(`Rol ${r.nombre} eliminado.`); } catch (err) { setErrorAccion(err.message); }
  };

  const acciones = (r) => {
    const modo = r.id === 'admin_proyecto' ? 'ver' : r.sistema ? 'permisos' : 'editar';
    return <>
      <button type="button" className="btn btn-soft btn-sm me-1" onClick={() => setEditor({ modo, rol: r })} aria-label={`${modo === 'ver' ? 'Ver' : 'Editar'} ${r.nombre}`}>
        <i aria-hidden="true" className={`bi ${modo === 'ver' ? 'bi-eye' : 'bi-pencil'} me-1`} />{modo === 'ver' ? 'Ver' : 'Editar'}
      </button>
      {!r.sistema && <button type="button" className="btn btn-ghost btn-icon text-danger" onClick={() => eliminar(r)} aria-label={`Eliminar ${r.nombre}`}><i aria-hidden="true" className="bi bi-trash" /></button>}
    </>;
  };

  return (
    <>
      <PageHeader title="Roles y permisos" subtitle="Roles que se pueden asignar en todos los proyectos. Los permisos se sincronizan desde los endpoints del backend."
        actions={<button type="button" className="btn btn-primary" disabled={!catalogo} onClick={() => setEditor({ modo: 'crear' })}><i aria-hidden="true" className="bi bi-plus-lg me-1" />Nuevo rol global</button>} />
      <Alert tipo="danger" onClose={() => setErrorAccion('')}>{error || errorAccion}</Alert>
      <Alert tipo="info">
        <b>Admin del proyecto</b> siempre tiene todos los permisos y no se modifica. Los permisos de <b>QA</b> valen en todos los
        proyectos. Un permiso nuevo (un endpoint nuevo) solo lo recibe el admin del proyecto hasta que lo asignes a otros roles.
      </Alert>
      <div className="qf-card overflow-hidden">
        {cargando || !catalogo ? <Spinner /> : <TablaRoles roles={roles || []} total={totalPermisos(catalogo)} acciones={acciones} />}
      </div>
      {editor && <EditorRol modo={editor.modo} rol={editor.rol} catalogo={catalogo} onClose={() => setEditor(null)} onGuardar={guardar} />}
    </>
  );
}
