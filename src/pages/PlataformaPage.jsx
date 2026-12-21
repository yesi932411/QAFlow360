import { useState } from 'react';
import { Link } from 'react-router-dom';
import ApiStatus from '../components/ApiStatus.jsx';
import { BarrasApiladas, BarrasCategoria } from '../components/charts.jsx';
import { Alert, Kpi, Spinner } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCarga } from '../hooks.js';
import { QUALITY_GATE, RESULTADOS, SEVERIDADES, STATUS, pct } from '../services/catalogos.js';
import { plataforma as api } from '../services/qaflow.service.js';

const RES = ['aprobado', 'fallido', 'bloqueado'];
const SEV = ['critica', 'alta', 'media', 'baja'];
// Estado de liberación de cada proyecto (Quality Gate de su versión actual).
const DECISIONES = [
  ...['candidata', 'requiere_revision', 'bloqueada', 'pendiente'].map((k) => ({ key: k, ...QUALITY_GATE[k] })),
  { key: 'sin_version', label: 'Sin versión', accent: '#d3d5e3' },
];
const diaCorto = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('es-CO', { day: '2-digit', month: 'short' });
const parte = (n, total) => (total ? Math.round((n / total) * 100) : 0);

// M06 · Tablero del administrador de plataforma: solo cifras agregadas de todos los proyectos.
// No muestra el detalle de ningún proyecto (el admin no participa en su trabajo de calidad).
export default function PlataformaPage() {
  const { usuario } = useAuth();
  const { data: r, cargando, error } = useCarga(() => api.resumen(), []);
  const [tabla, setTabla] = useState(false);

  return (
    <>
      <section className="qf-hero mb-4">
        <div className="position-relative d-flex flex-wrap justify-content-between align-items-center gap-3" style={{ zIndex: 1 }}>
          <div>
            <p className="mb-1 opacity-75">Administración de la plataforma</p>
            <h1 className="h2 mb-2">Hola, {usuario.nombre.split(' ')[0]}</h1>
            <p className="mb-0 opacity-75">Así va la calidad en todos los proyectos.</p>
          </div>
          <div className="d-flex flex-wrap gap-2 align-items-center">
            <Link to="/proyectos" className="btn btn-light btn-sm"><i aria-hidden="true" className="bi bi-kanban me-1" />Gestionar proyectos</Link>
            <Link to="/usuarios" className="btn btn-light btn-sm"><i aria-hidden="true" className="bi bi-people me-1" />Usuarios</Link>
            <div className="bg-white rounded-3 px-3 py-2"><ApiStatus /></div>
          </div>
        </div>
      </section>

      <Alert tipo="danger">{error}</Alert>
      {cargando || !r ? (!error && <Spinner />) : (
        <>
          {r.totales.proyectosSinAdmin > 0 && (
            <Alert tipo="warning">
              {r.totales.proyectosSinAdmin === 1 ? 'Hay 1 proyecto sin administrador.' : `Hay ${r.totales.proyectosSinAdmin} proyectos sin administrador.`}
              {' '}<Link to="/proyectos">Asígnalo desde Proyectos</Link>.
            </Alert>
          )}

          <div className="row g-3 mb-4">
            <div className="col-12 col-sm-6 col-xl-3"><Kpi label="Proyectos" value={r.totales.proyectos} hint={`${r.totales.usuariosAsignados} personas asignadas`} icon="bi-kanban-fill" accent="#4facfe" meta={`${pct(r.porcentajes.proyectosCandidatos)} candidatos`} /></div>
            <div className="col-12 col-sm-6 col-xl-3"><Kpi label="Cobertura global" value={pct(r.porcentajes.cobertura)} hint="HU con casos / todas las HU" icon="bi-bullseye" accent="#6c5ce7" meta="Meta ≥ 90 %" /></div>
            <div className="col-12 col-sm-6 col-xl-3"><Kpi label="Éxito global" value={pct(r.porcentajes.exito)} hint="Aprobadas / (aprobadas + fallidas)" icon="bi-patch-check-fill" accent="#00c2a8" meta="Meta ≥ 95 %" /></div>
            <div className="col-12 col-sm-6 col-xl-3"><Kpi label="Defectos abiertos" value={r.totales.defectosAbiertos} hint={`${r.defectosAbiertosPorSeveridad.critica} críticos · ${r.defectosAbiertosPorSeveridad.alta} altos`} icon="bi-bug-fill" accent="#ff5c7a" meta={`de ${r.totales.defectos} registrados`} /></div>
          </div>

          <div className="row g-3 mb-4">
            <div className="col-12 col-xl-4">
              <div className="qf-card p-4 h-100">
                <h2 className="h5">Proyectos por estado de liberación</h2>
                <p className="small text-body-secondary">Quality Gate de la versión actual de cada proyecto</p>
                {r.totales.proyectos ? (
                  <>
                    <div className="qf-chart" style={{ height: 200 }}>
                      <BarrasCategoria horizontal nombre="Proyectos"
                        etiquetas={DECISIONES.map((d) => `${d.label} · ${parte(r.proyectosPorDecision[d.key], r.totales.proyectos)} %`)}
                        valores={DECISIONES.map((d) => r.proyectosPorDecision[d.key])}
                        colores={DECISIONES.map((d) => d.accent)} />
                    </div>
                  </>
                ) : <p className="text-body-secondary small">Aún no hay proyectos.</p>}
              </div>
            </div>
            <div className="col-12 col-md-6 col-xl-4">
              <div className="qf-card p-4 h-100">
                <h2 className="h5">Ejecuciones por resultado</h2>
                <p className="small text-body-secondary">{r.totales.ejecuciones} ejecuciones en la plataforma</p>
                {r.totales.ejecuciones ? (
                  <div className="qf-chart" style={{ height: 180 }}>
                    <BarrasCategoria horizontal nombre="Ejecuciones"
                      etiquetas={RES.map((k) => `${RESULTADOS[k].label} · ${parte(r.ejecucionesPorResultado[k], r.totales.ejecuciones)} %`)}
                      valores={RES.map((k) => r.ejecucionesPorResultado[k])} colores={RES.map((k) => RESULTADOS[k].accent)} />
                  </div>
                ) : <p className="text-body-secondary small">Aún no hay ejecuciones.</p>}
              </div>
            </div>
            <div className="col-12 col-md-6 col-xl-4">
              <div className="qf-card p-4 h-100">
                <h2 className="h5">Defectos abiertos por severidad</h2>
                <p className="small text-body-secondary">Sumados entre todos los proyectos</p>
                {r.totales.defectosAbiertos ? (
                  <div className="qf-chart" style={{ height: 180 }}>
                    <BarrasCategoria nombre="Defectos abiertos" etiquetas={SEV.map((k) => SEVERIDADES[k].label)}
                      valores={SEV.map((k) => r.defectosAbiertosPorSeveridad[k])} colores={SEV.map((k) => SEVERIDADES[k].accent)} />
                  </div>
                ) : <div className="qf-finding"><i aria-hidden="true" className="bi bi-check-circle-fill" style={{ color: STATUS.good }} />No hay defectos abiertos.</div>}
              </div>
            </div>
          </div>

          <div className="row g-3 mb-4">
            <div className="col-12 col-xl-8">
              <div className="qf-card p-4 h-100">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <h2 className="h5 mb-0">Ejecuciones de los últimos 14 días</h2>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setTabla(!tabla)} aria-pressed={tabla}>
                    <i aria-hidden="true" className={`bi ${tabla ? 'bi-bar-chart' : 'bi-table'} me-1`} />{tabla ? 'Ver gráfico' : 'Ver tabla'}
                  </button>
                </div>
                {tabla ? (
                  <div className="table-responsive" style={{ maxHeight: 260 }}>
                    <table className="table table-sm qf-table">
                      <thead><tr><th>Día</th>{RES.map((k) => <th key={k} className="text-end">{RESULTADOS[k].label}</th>)}</tr></thead>
                      <tbody>{r.tendencia.map((d) => <tr key={d.dia}><td>{diaCorto(d.dia)}</td>{RES.map((k) => <td key={k} className="text-end">{d[k]}</td>)}</tr>)}</tbody>
                    </table>
                  </div>
                ) : (
                  <div className="qf-chart" style={{ height: 260 }}>
                    <BarrasApiladas nombre="Ejecuciones por día y resultado" etiquetas={r.tendencia.map((d) => diaCorto(d.dia))}
                      series={RES.map((k) => ({ label: RESULTADOS[k].label, color: RESULTADOS[k].accent, data: r.tendencia.map((d) => d[k]) }))} />
                  </div>
                )}
              </div>
            </div>
            <div className="col-12 col-xl-4">
              <div className="qf-card p-4 h-100">
                <h2 className="h5 mb-3">Plataforma en cifras</h2>
                {[
                  ['Proyectos', r.totales.proyectos, 'bi-kanban'],
                  ['Personas asignadas', r.totales.usuariosAsignados, 'bi-people'],
                  ['Versiones', r.totales.versiones, 'bi-tag'],
                  ['Historias de usuario', r.totales.historias, 'bi-journal-text'],
                  ['Casos de prueba', r.totales.casos, 'bi-check2-square'],
                  ['Ejecuciones', r.totales.ejecuciones, 'bi-play-circle'],
                  ['Validaciones Excel', r.totales.validaciones, 'bi-file-earmark-spreadsheet'],
                ].map(([l, n, i]) => (
                  <div key={l} className="d-flex align-items-center gap-2 py-2 border-bottom">
                    <i aria-hidden="true" className={`bi ${i} text-primary`} /><span className="flex-grow-1 small">{l}</span><b>{n}</b>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}
