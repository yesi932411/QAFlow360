import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { Alert, Spinner } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useProyecto } from '../context/ProyectoContext.jsx';
import PlataformaPage from '../pages/PlataformaPage.jsx';

// /t/{slug}: solo se entra a proyectos del usuario (el backend responde 403/404 igual).
// El admin de plataforma gestiona el proyecto (datos y miembros) pero no entra a sus módulos de
// calidad: cualquier otra ruta del tenant lo lleva a /t/{slug}/proyecto.
export function TenantRoute() {
  const { esAdmin } = useAuth();
  const { activo, cargando, ruta } = useProyecto();
  const { pathname } = useLocation();
  if (cargando) return <Spinner />;
  if (!activo) {
    return (
      <Alert tipo="warning">
        El proyecto no existe o no eres miembro. <Link to="/elegir">Ver mis proyectos</Link>
      </Alert>
    );
  }
  if (esAdmin && !/\/proyecto\/?$/.test(pathname)) return <Navigate to={ruta('/proyecto')} replace />;
  return <Outlet />;
}

// Inicio (/):
//   admin de plataforma → su tablero con cifras agregadas
//   resto               → el último proyecto visitado; si no hay, su único proyecto o la elección
export function Inicio() {
  const { esAdmin } = useAuth();
  const { proyectos, recordado, cargando } = useProyecto();
  if (esAdmin) return <PlataformaPage />;
  if (cargando) return <Spinner />;
  const destino = recordado || (proyectos.length === 1 ? proyectos[0].slug : null);
  return <Navigate to={destino ? `/t/${destino}` : '/elegir'} replace />;
}
