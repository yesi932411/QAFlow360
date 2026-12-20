import { Route, Routes } from 'react-router-dom';
import Layout from '../components/Layout.jsx';
import DashboardPage from '../pages/DashboardPage.jsx';
import LoginPage from '../pages/LoginPage.jsx';
import PlaceholderPage from '../pages/PlaceholderPage.jsx';
import NotFoundPage from '../pages/NotFoundPage.jsx';

export default function AppRouter() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<DashboardPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="proyectos" element={<PlaceholderPage title="Proyectos e historias de usuario" module="M02" />} />
        <Route path="casos" element={<PlaceholderPage title="Casos y ejecuciones" module="M03" />} />
        <Route path="defectos" element={<PlaceholderPage title="Defectos" module="M04" />} />
        <Route path="validaciones" element={<PlaceholderPage title="Comparación de Excel" module="M05" />} />
        <Route path="trazabilidad" element={<PlaceholderPage title="Trazabilidad e indicadores" module="M06" />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
