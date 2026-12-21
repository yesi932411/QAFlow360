import { Link, Navigate, Outlet } from 'react-router-dom';
import { Alert, Spinner } from '../components/ui.jsx';
import { useProyecto } from '../context/ProyectoContext.jsx';

// /t/{slug}: solo se entra a proyectos del usuario (el backend responde 403/404 igual).
export function TenantRoute() {
  const { activo, cargando } = useProyecto();
  if (cargando) return <Spinner />;
  if (!activo) {
    return (
      <Alert tipo="warning">
        El proyecto no existe o no eres miembro. <Link to="/proyectos">Ver mis proyectos</Link>
      </Alert>
    );
  }
  return <Outlet />;
}

// Inicio (/): al último proyecto visitado o, si no hay ninguno, a la lista de proyectos.
export function Inicio() {
  const { slug, cargando } = useProyecto();
  if (cargando) return <Spinner />;
  return <Navigate to={slug ? `/t/${slug}` : '/proyectos'} replace />;
}
