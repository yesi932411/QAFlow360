import { NavLink, Outlet } from 'react-router-dom';

const links = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/proyectos', label: 'Proyectos' },
  { to: '/casos', label: 'Casos y ejecuciones' },
  { to: '/defectos', label: 'Defectos' },
  { to: '/validaciones', label: 'Comparación Excel' },
  { to: '/trazabilidad', label: 'Trazabilidad' },
];

export default function Layout() {
  return (
    <>
      <nav className="navbar navbar-expand-lg navbar-dark bg-primary">
        <div className="container-fluid">
          <NavLink className="navbar-brand d-flex flex-column lh-1" to="/">
            <span className="fw-bold">QAFlow 360</span>
            <span className="brand-tagline">Intelligent Quality &amp; Governance</span>
          </NavLink>
          <button className="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#mainNav" aria-controls="mainNav" aria-expanded="false" aria-label="Abrir menú">
            <span className="navbar-toggler-icon" />
          </button>
          <div className="collapse navbar-collapse" id="mainNav">
            <ul className="navbar-nav me-auto">
              {links.map((l) => (
                <li className="nav-item" key={l.to}>
                  <NavLink className="nav-link" to={l.to} end={l.end}>{l.label}</NavLink>
                </li>
              ))}
            </ul>
            <NavLink className="btn btn-outline-light btn-sm" to="/login">Iniciar sesión</NavLink>
          </div>
        </div>
      </nav>
      <main className="container-fluid py-4">
        <Outlet />
      </main>
    </>
  );
}
