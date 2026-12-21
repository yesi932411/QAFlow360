import { useProyecto } from '../context/ProyectoContext.jsx';

// Selector global del proyecto activo (aislamiento: solo aparecen los proyectos del usuario).
// Cambiar de proyecto cambia el tenant de la URL: /t/{slug}/...
export default function ProyectoSelector() {
  const { proyectos, slug, seleccionar } = useProyecto();
  if (!proyectos.length) return null;
  return (
    <div className="qf-project-wrap">
      <i aria-hidden="true" className="bi bi-kanban-fill" />
      <select className="form-select form-select-sm qf-project-select" value={slug || ''} onChange={(e) => seleccionar(e.target.value)} aria-label="Proyecto activo">
        {proyectos.map((p) => <option key={p.id} value={p.slug}>{p.nombre}</option>)}
      </select>
    </div>
  );
}
