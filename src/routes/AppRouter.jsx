import { Route, Routes } from 'react-router-dom';
import Layout from '../components/Layout.jsx';
import ProtectedRoute from '../components/ProtectedRoute.jsx';
import { ProyectoProvider } from '../context/ProyectoContext.jsx';
import CasosPage from '../pages/CasosPage.jsx';
import DashboardPage from '../pages/DashboardPage.jsx';
import ElegirProyectoPage from '../pages/ElegirProyectoPage.jsx';
import DefectosPage from '../pages/DefectosPage.jsx';
import LoginPage from '../pages/LoginPage.jsx';
import NotFoundPage from '../pages/NotFoundPage.jsx';
import ProyectoDetailPage from '../pages/ProyectoDetailPage.jsx';
import ProyectosPage from '../pages/ProyectosPage.jsx';
import RolesPage from '../pages/RolesPage.jsx';
import TrazabilidadPage from '../pages/TrazabilidadPage.jsx';
import UsuariosPage from '../pages/UsuariosPage.jsx';
import ValidacionesPage from '../pages/ValidacionesPage.jsx';
import { Inicio, TenantRoute } from './TenantRoute.jsx';

// Globales: / (tablero del admin o redirección), /elegir, /proyectos, /usuarios y /roles.
// Todo lo de un proyecto vive bajo /t/{slug} (multi-tenant).
export default function AppRouter() {
  return (
    <Routes>
      <Route path="login" element={<LoginPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<ProyectoProvider><Layout /></ProyectoProvider>}>
          <Route index element={<Inicio />} />
          <Route path="elegir" element={<ElegirProyectoPage />} />
          <Route path="proyectos" element={<ProyectosPage />} />
          <Route path="t/:slug" element={<TenantRoute />}>
            <Route index element={<DashboardPage />} />
            <Route path="proyecto" element={<ProyectoDetailPage />} />
            <Route path="casos" element={<CasosPage />} />
            <Route path="casos/:codigo" element={<CasosPage />} />
            <Route path="defectos" element={<DefectosPage />} />
            <Route path="defectos/:codigo" element={<DefectosPage />} />
            <Route path="validaciones" element={<ValidacionesPage />} />
            <Route path="trazabilidad" element={<TrazabilidadPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
          <Route element={<ProtectedRoute roles={['admin']} />}>
            <Route path="usuarios" element={<UsuariosPage />} />
            <Route path="roles" element={<RolesPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
