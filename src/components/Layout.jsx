import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { findNavItem, navPara } from '../routes/navigation.js';
import { Avatar } from './ui.jsx';
import ProyectoSelector from './ProyectoSelector.jsx';
import Buscador from './Buscador.jsx';
import { useProyecto } from '../context/ProyectoContext.jsx';

// Cierra el menú deslizable en móvil al navegar.
const closeOffcanvas = () => {
  const el = document.getElementById('qfSidebar');
  if (el?.classList.contains('show')) window.bootstrap?.Offcanvas.getInstance(el)?.hide();
};

function Brand() {
  return (
    <NavLink to="/" className="qf-brand">
      <span className="qf-brand-mark">QA</span>
      <span className="qf-brand-text">
        <span className="qf-brand-name d-block">QAFlow 360</span>
        <span className="qf-brand-tag" title="Intelligent Quality &amp; Governance">Intelligent Quality &amp; Governance</span>
      </span>
    </NavLink>
  );
}

// Ruta de navegación (proyecto / módulo / elemento abierto), en lugar de repetir el título.
function Migas({ actual, activo, ruta, pathname }) {
  const tenant = /^\/t\/[^/]+/.test(pathname);
  if (!tenant || !activo) return null;
  const codigo = /^\/t\/[^/]+\/[^/]+\/([^/]+)$/.exec(pathname)?.[1];
  const migas = [{ texto: activo.nombre, to: ruta('') }];
  if (actual && actual.to) migas.push({ texto: actual.label, to: ruta(actual.to) });
  if (codigo) migas.push({ texto: decodeURIComponent(codigo) });
  migas[migas.length - 1].to = null;
  return (
    <nav aria-label="Ruta de navegación" className="qf-migas">
      <ol>
        {migas.map((m) => (
          <li key={m.texto}>{m.to ? <Link to={m.to}>{m.texto}</Link> : <span aria-current="page">{m.texto}</span>}</li>
        ))}
      </ol>
    </nav>
  );
}

const CLAVE_MENU = 'qf-menu-colapsado';

export default function Layout() {
  const { usuario, esAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const actual = findNavItem(pathname, esAdmin);
  const { ruta, activo, puede } = useProyecto();
  // Ítems de tenant: relativos al proyecto activo (sin proyecto, llevan a /proyectos).
  const destino = (i) => (i.tenant ? ruta(i.to) : i.to);
  // Menú colapsable a solo íconos (escritorio); se recuerda en este navegador.
  const [colapsado, setColapsado] = useState(() => localStorage.getItem(CLAVE_MENU) === '1');
  useEffect(() => { localStorage.setItem(CLAVE_MENU, colapsado ? '1' : '0'); }, [colapsado]);

  const salir = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className={`qf-shell ${colapsado ? 'qf-colapsado' : ''}`}>
      {/* Barra lateral: fija en escritorio, menú deslizable en tableta y móvil */}
      <aside className="qf-sidebar offcanvas-lg offcanvas-start" tabIndex="-1" id="qfSidebar" aria-label="Menú principal">
        <div className="offcanvas-header border-bottom">
          <Brand />
          <button type="button" className="btn-close" data-bs-dismiss="offcanvas" data-bs-target="#qfSidebar" aria-label="Cerrar menú" />
        </div>
        <div className="offcanvas-body">
          <div className="d-none d-lg-block mb-2"><Brand /></div>
          <nav className="flex-grow-1">
            {navPara(esAdmin, puede).map((s) => (
              <div key={s.label}>
                <div className="qf-nav-label">{s.label}</div>
                {s.items.map((i) => (
                  <NavLink key={i.label} to={destino(i)} end={i.end || (i.tenant && !i.to)} className="qf-nav-link" onClick={closeOffcanvas} title={i.label}>
                    <span className="qf-nav-icon" style={{ '--accent': i.accent }}><i aria-hidden="true" className={`bi ${i.icon}`} /></span>
                    <span className="qf-nav-text">{i.label}</span>
                  </NavLink>
                ))}
              </div>
            ))}
          </nav>
          <button type="button" className="qf-nav-link qf-colapsar d-none d-lg-flex mt-3" onClick={() => setColapsado(!colapsado)}
            aria-pressed={colapsado} title={colapsado ? 'Expandir menú' : 'Colapsar menú'}>
            <span className="qf-nav-icon" style={{ '--accent': '#8a8fb0' }}><i aria-hidden="true" className={`bi ${colapsado ? 'bi-chevron-double-right' : 'bi-chevron-double-left'}`} /></span>
            <span className="qf-nav-text">{colapsado ? 'Expandir menú' : 'Colapsar menú'}</span>
          </button>
          <div className="qf-card p-3 mt-3 d-flex align-items-center gap-2 qf-user-card">
            <Avatar nombre={usuario.nombre} seed={usuario.id} />
            <div className="flex-grow-1 overflow-hidden qf-user-text">
              <div className="fw-semibold text-truncate small">{usuario.nombre}</div>
              <div className="text-body-secondary text-truncate" style={{ fontSize: '.72rem' }}>{usuario.correo}</div>
            </div>
            <button type="button" className="btn btn-ghost btn-icon" onClick={salir} title="Cerrar sesión" aria-label="Cerrar sesión">
              <i aria-hidden="true" className="bi bi-box-arrow-right" />
            </button>
          </div>
        </div>
      </aside>

      <div className="qf-main">
        <header className="qf-topbar">
          <div className="d-flex align-items-center gap-3 px-3 px-md-4 py-3">
            <button type="button" className="btn btn-ghost btn-icon d-lg-none" data-bs-toggle="offcanvas" data-bs-target="#qfSidebar" aria-controls="qfSidebar" aria-label="Abrir menú">
              <i aria-hidden="true" className="bi bi-list fs-4" />
            </button>
            <div className="qf-topbar-inicio"><Buscador /></div>
            {!esAdmin && <ProyectoSelector />}
            <div className="dropdown ms-auto">
              <button type="button" className="btn btn-ghost d-flex align-items-center gap-2 px-2" data-bs-toggle="dropdown" aria-expanded="false">
                <Avatar nombre={usuario.nombre} seed={usuario.id} size="2rem" />
                <span className="d-none d-md-inline fw-semibold small">{usuario.nombre.split(' ')[0]}</span>
                <i aria-hidden="true" className="bi bi-chevron-down small text-body-secondary" />
              </button>
              <ul className="dropdown-menu dropdown-menu-end shadow border-0 p-2" style={{ borderRadius: 12, minWidth: 220 }}>
                <li className="px-2 py-1">
                  <div className="fw-semibold small">{usuario.nombre}</div>
                  <div className="text-body-secondary" style={{ fontSize: '.75rem' }}>{usuario.correo}</div>
                </li>
                <li><hr className="dropdown-divider" /></li>
                <li className="px-2 py-1 small text-body-secondary">
                  Rol: <span className="fw-semibold text-body">{esAdmin ? 'Administrador de plataforma' : activo ? `${activo.miRolNombre || activo.miRol} en ${activo.nombre}` : 'Sin proyecto'}</span>
                </li>
                <li><hr className="dropdown-divider" /></li>
                <li>
                  <button type="button" className="dropdown-item rounded-2 text-danger" onClick={salir}>
                    <i aria-hidden="true" className="bi bi-box-arrow-right me-2" />Cerrar sesión
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </header>
        <main className="px-3 px-md-4 py-4">
          <Migas actual={actual} activo={activo} ruta={ruta} pathname={pathname} />
          <div className="qf-fade" key={pathname.split('/').slice(0, 4).join('/')}><Outlet /></div>
        </main>
      </div>
    </div>
  );
}
