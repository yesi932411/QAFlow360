import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { Alert, Spinner } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useProyecto } from '../context/ProyectoContext.jsx';
import PlataformaPage from '../pages/PlataformaPage.jsx';
import { itemDelTenant } from './navigation.js';

// /t/{slug}: solo se entra a proyectos del usuario (el backend responde 403/404 igual).
// El admin de plataforma gestiona el proyecto (datos y miembros) pero no entra a sus módulos de
// calidad: cualquier otra ruta del tenant lo lleva a /t/{slug}/proyecto.
// RBAC: un módulo que el rol del usuario no tiene muestra un aviso en lugar de la pantalla.
export function TenantRoute() {
  const { esAdmin } = useAuth();
  const { activo, cargando, ruta, puede, slug } = useProyecto();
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
  const modulo = itemDelTenant(pathname.slice(`/t/${slug}`.length).replace(/\/$/, ''));
  if (modulo?.permiso && !puede(modulo.permiso)) {
    return (
      <Alert tipo="warning">
        Tu rol en {activo.nombre} ({activo.miRolNombre || activo.miRol}) no tiene acceso a {modulo.label}. Pídele al admin del proyecto
        que te asigne un rol con ese permiso. <Link to={ruta()}>Ir al inicio del proyecto</Link>
      </Alert>
    );
  }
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
