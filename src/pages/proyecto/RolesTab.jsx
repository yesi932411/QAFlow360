import { useState } from 'react';
import { EditorRol, TablaRoles } from '../../components/RolesAdmin.jsx';
import { totalPermisos } from '../../services/catalogos.js';
import { Alert, Spinner } from '../../components/ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useProyecto } from '../../context/ProyectoContext.jsx';
import { useAvisos } from '../../context/AvisosContext.jsx';
import { useCarga } from '../../hooks.js';
import { permisos as permisosApi, roles as api } from '../../services/qaflow.service.js';

// RBAC · Roles del proyecto: los del sistema y los globales (solo lectura aquí) y los propios,
// que crea quien tenga roles:gestionar, sin otorgar permisos que él mismo no tiene (tope).
export default function RolesTab() {
  const { esAdmin } = useAuth();
  const { slug, permisos, puede } = useProyecto();
  const gestiona = puede('roles:gestionar');
  const { data: catalogo } = useCarga(() => permisosApi.catalogo(), []);
  const { data: roles, cargando, error, recargar } = useCarga(() => api.list(slug), [slug]);
  const [editor, setEditor] = useState(null);
  const { exito, confirmar } = useAvisos();
  const [errorAccion, setErrorAccion] = useState('');
  const tope = esAdmin ? null : permisos;

  const guardar = async (data) => {
    const r = editor.modo === 'crear' ? await api.create(slug, data) : await api.update(slug, editor.rol.id, data);
    await recargar();
    exito(`Rol ${r.nombre} guardado.`);
    return r;
  };
  const eliminar = async (r) => {
    if (!await confirmar({ titulo: `Eliminar el rol ${r.nombre}`, mensaje: `¿Eliminar el rol ${r.nombre}? Solo es posible si ningún miembro lo tiene asignado.`, confirmar: 'Eliminar' })) return;
    setErrorAccion('');
    try { await api.remove(slug, r.id); await recargar(); exito(`Rol ${r.nombre} eliminado.`); } catch (err) { setErrorAccion(err.message); }
  };
  const acciones = (r) => {
    const editable = gestiona && r.editable;
    return <>
      <button type="button" className="btn btn-soft btn-sm me-1" onClick={() => setEditor({ modo: editable ? 'editar' : 'ver', rol: r })} aria-label={`${editable ? 'Editar' : 'Ver'} ${r.nombre}`}>
        <i aria-hidden="true" className={`bi ${editable ? 'bi-pencil' : 'bi-eye'} me-1`} />{editable ? 'Editar' : 'Ver'}
      </button>
      {editable && <button type="button" className="btn btn-ghost btn-icon text-danger" onClick={() => eliminar(r)} aria-label={`Eliminar ${r.nombre}`}><i aria-hidden="true" className="bi bi-trash" /></button>}
    </>;
  };

  return (
    <>
      <div className="d-flex flex-wrap gap-2 justify-content-between align-items-center mb-3">
        <p className="text-body-secondary small mb-0">Los roles propios solo existen en este proyecto. Los del sistema y los globales se administran desde la plataforma.</p>
        {gestiona && <button type="button" className="btn btn-primary" disabled={!catalogo} onClick={() => setEditor({ modo: 'crear' })}><i aria-hidden="true" className="bi bi-plus-lg me-1" />Nuevo rol</button>}
      </div>
      <Alert tipo="danger" onClose={() => setErrorAccion('')}>{error || errorAccion}</Alert>
      <div className="qf-card overflow-hidden">
        {cargando || !catalogo ? <Spinner /> : <TablaRoles roles={roles || []} total={totalPermisos(catalogo)} acciones={acciones} />}
      </div>
      {editor && <EditorRol modo={editor.modo} rol={editor.rol} catalogo={catalogo} tope={tope} onClose={() => setEditor(null)} onGuardar={guardar} />}
    </>
  );
}
