import { Link, Navigate } from 'react-router-dom';
import { EmptyState, Spinner, Tag } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useProyecto } from '../context/ProyectoContext.jsx';
import { ROLES_PROYECTO, fecha } from '../services/catalogos.js';

const ACENTOS = ['#6c5ce7', '#4facfe', '#00c2a8', '#ff5c7a', '#ffb020', '#a55eea'];

// Elección del tenant tras el login: con varios proyectos se elige uno; con uno se entra directo;
// sin proyectos, aviso. El admin de plataforma no pertenece a proyectos: va a su tablero.
export default function ElegirProyectoPage() {
  const { usuario, esAdmin } = useAuth();
  const { proyectos, cargando } = useProyecto();

  if (esAdmin) return <Navigate to="/" replace />;
  if (cargando) return <Spinner />;
  if (proyectos.length === 1) return <Navigate to={`/t/${proyectos[0].slug}`} replace />;

  return (
    <div className="mx-auto" style={{ maxWidth: 960 }}>
      <div className="text-center my-4">
        <h1 className="h3 fw-bold mb-1">Hola, {usuario.nombre.split(' ')[0]}</h1>
        <p className="text-body-secondary mb-0">
          {proyectos.length ? 'Elige el proyecto en el que vas a trabajar. Puedes cambiarlo luego desde la barra superior.' : ''}
        </p>
      </div>
      {!proyectos.length ? (
        <div className="qf-card">
          <EmptyState icon="bi-kanban" accent="#4facfe" title="Aún no perteneces a ningún proyecto">
            Pide al administrador de la plataforma o al de tu proyecto que te agregue como miembro.
          </EmptyState>
        </div>
      ) : (
        <div className="row g-3">
          {proyectos.map((p, i) => (
            <div className="col-12 col-md-6 col-lg-4" key={p.id}>
              <Link to={`/t/${p.slug}`} className="qf-card qf-project-card h-100">
                <div className="d-flex align-items-center gap-3 mb-3">
                  <span className="qf-stat-icon" style={{ '--accent': ACENTOS[i % ACENTOS.length] }}><i aria-hidden="true" className="bi bi-kanban-fill" /></span>
                  <div className="overflow-hidden">
                    <div className="fw-bold text-truncate">{p.nombre}</div>
                    <div className="small text-body-secondary text-truncate"><span className="qf-mono">/t/{p.slug}</span> · Desde {fecha(p.creadoEn)}</div>
                  </div>
                </div>
                <p className="small text-body-secondary mb-3" style={{ minHeight: '2.5em' }}>{p.descripcion || 'Sin descripción'}</p>
                <div className="d-flex justify-content-between align-items-center">
                  <Tag item={ROLES_PROYECTO[p.miRol]} />
                  <span className="small fw-semibold" style={{ color: ACENTOS[i % ACENTOS.length] }}>Entrar <i aria-hidden="true" className="bi bi-arrow-right" /></span>
                </div>
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
