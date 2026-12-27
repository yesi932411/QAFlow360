import { Link } from 'react-router-dom';
import { useProyecto } from '../context/ProyectoContext.jsx';
import { useCarga } from '../hooks.js';
import { casos as casosApi, defectos as defApi, historias as huApi } from '../services/qaflow.service.js';

const MAX = 3;
const ABIERTO = ['abierto', 'en_progreso'];

// "Requiere tu atención": lo que frena la liberación, con enlace directo a cada elemento.
// Solo se piden los módulos que el rol puede ver.
export default function Atencion() {
  const { activo, ruta, puede } = useProyecto();
  const slug = activo?.slug;
  const verCasos = puede('casos:ver');
  const verDefectos = puede('defectos:ver');
  const { data, cargando } = useCarga(async () => {
    if (!slug) return null;
    const [hu, casos, defectos] = await Promise.all([
      huApi.list(slug),
      verCasos ? casosApi.list(slug) : [],
      verDefectos ? defApi.list(slug) : [],
    ]);
    return { hu, casos, defectos };
  }, [slug, verCasos, verDefectos]);

  if (cargando || !data) return null;
  const conCasos = new Set(data.casos.map((c) => c.requerimientoId));
  const grupos = [
    verDefectos && {
      clave: 'criticos', icono: 'bi-exclamation-octagon-fill', accent: '#dc3c3d', titulo: 'Defectos críticos o altos sin resolver',
      items: data.defectos.filter((d) => ABIERTO.includes(d.estado) && ['critica', 'alta'].includes(d.severidad)),
      a: (d) => ruta(`/defectos/${d.codigo}`), todos: ruta('/defectos'),
    },
    verDefectos && {
      clave: 'resueltos', icono: 'bi-arrow-repeat', accent: '#4facfe', titulo: 'Defectos resueltos esperando reprueba',
      items: data.defectos.filter((d) => d.estado === 'resuelto'),
      a: (d) => ruta(`/defectos/${d.codigo}`), todos: ruta('/defectos?vista=tablero'),
    },
    verCasos && {
      clave: 'reprueba', icono: 'bi-hourglass-split', accent: '#ffb020', titulo: 'Casos pendientes de reprueba',
      items: data.casos.filter((c) => c.pendienteReprueba),
      a: (c) => ruta(`/casos/${c.codigo}`), todos: ruta('/casos'),
    },
    verCasos && {
      clave: 'sin-ejecutar', icono: 'bi-play-circle', accent: '#00c2a8', titulo: 'Casos sin ejecutar',
      items: data.casos.filter((c) => !c.ultimaEjecucion),
      a: (c) => ruta(`/casos/${c.codigo}`), todos: ruta('/casos'),
    },
    {
      clave: 'auditor', icono: 'bi-x-octagon-fill', accent: '#dc3c3d', titulo: 'Historias con errores del auditor',
      items: data.hu.filter((h) => h.auditoria?.estado === 'con_errores'),
      a: (h) => ruta(`/proyecto?hu=${h.codigo}`), todos: ruta('/proyecto'),
    },
    verCasos && {
      clave: 'sin-casos', icono: 'bi-journal-x', accent: '#7c8cff', titulo: 'Historias sin casos de prueba',
      items: data.hu.filter((h) => !conCasos.has(h.id)),
      a: (h) => ruta(`/proyecto?hu=${h.codigo}`), todos: ruta('/proyecto'),
    },
  ].filter((g) => g && g.items.length);

  return (
    <section className="qf-card p-4 mb-4" aria-labelledby="qf-atencion-t">
      <div className="d-flex justify-content-between align-items-center mb-3 gap-2">
        <h2 className="h5 mb-0" id="qf-atencion-t">Requiere tu atención</h2>
        {grupos.length > 0 && <span className="small text-body-secondary">{grupos.reduce((n, g) => n + g.items.length, 0)} pendiente(s)</span>}
      </div>
      {!grupos.length ? (
        <div className="qf-finding"><i aria-hidden="true" className="bi bi-check-circle-fill text-success" />Todo al día: no hay defectos graves, reprueba pendiente ni casos o historias sin cubrir.</div>
      ) : (
        <div className="row g-3">
          {grupos.map((g) => (
            <div key={g.clave} className="col-12 col-md-6 col-xxl-4">
              <div className="qf-atencion" style={{ '--accent': g.accent }} data-testid={`atencion-${g.clave}`}>
                <div className="d-flex align-items-center gap-2 mb-2">
                  <i aria-hidden="true" className={`bi ${g.icono}`} style={{ color: g.accent }} />
                  <span className="fw-semibold small flex-grow-1">{g.titulo}</span>
                  <span className="qf-atencion-n">{g.items.length}</span>
                </div>
                <ul className="list-unstyled mb-0 d-grid gap-1">
                  {g.items.slice(0, MAX).map((x) => (
                    <li key={x.id} className="text-truncate small">
                      <Link to={g.a(x)} className="text-decoration-none"><span className="qf-mono text-body-secondary me-2">{x.codigo}</span>{x.titulo}</Link>
                    </li>
                  ))}
                </ul>
                {g.items.length > MAX && <Link to={g.todos} className="small d-inline-block mt-1">y {g.items.length - MAX} más</Link>}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
