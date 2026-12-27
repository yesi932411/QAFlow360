import { useState } from 'react';
import { Link } from 'react-router-dom';
import ApiStatus from '../components/ApiStatus.jsx';
import Atencion from '../components/Atencion.jsx';
import { BarrasApiladas, BarrasCategoria } from '../components/charts.jsx';
import QualityGate from '../components/QualityGate.jsx';
import { EmptyState, Kpi, SinProyecto, Spinner, Tag } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useProyecto } from '../context/ProyectoContext.jsx';
import { useCarga } from '../hooks.js';
import { QUALITY_GATE, RESULTADOS, SEVERIDADES, fecha, pct } from '../services/catalogos.js';
import { proyectos as api } from '../services/qaflow.service.js';

const FLUJO = [
  { label: 'Proyecto e historias', to: '/proyecto', accent: '#4facfe' },
  { label: 'Auditor preventivo', to: '/proyecto', accent: '#a55eea' },
  { label: 'Casos y ejecución', to: '/casos', accent: '#00c2a8' },
  { label: 'Defectos y reprueba', to: '/defectos', accent: '#ff5c7a' },
  { label: 'Comparación Excel', to: '/validaciones', accent: '#22c55e' },
  { label: 'Matriz y Quality Gate', to: '/trazabilidad', accent: '#ffb020' },
];

const saludo = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Buenos días';
  if (h < 19) return 'Buenas tardes';
  return 'Buenas noches';
};

const RES = ['aprobado', 'fallido', 'bloqueado'];
const SEV = ['critica', 'alta', 'media', 'baja'];
const diaCorto = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('es-CO', { day: '2-digit', month: 'short' });

export default function DashboardPage() {
  const { usuario } = useAuth();
  const { activo, ruta, puede, cargando: cargandoProyectos } = useProyecto();
  // RBAC: el tablero son indicadores (trazabilidad:ver); sin ese permiso no se piden.
  const verTablero = puede('trazabilidad:ver');
  const pid = verTablero ? activo?.slug : null;
  const { data: r, cargando } = useCarga(() => (pid ? api.resumen(pid) : Promise.resolve(null)), [pid]);
  const [versionSel, setVersionSel] = useState('');
  const [tabla, setTabla] = useState(false);

  // Versión destacada: la elegida, o la que está en pruebas, o la última.
  const vs = r?.versiones || [];
  const diasConDatos = (r?.tendencia || []).filter((d) => RES.some((k) => d[k] > 0)).length;
  const v = vs.find((x) => x.version.id === versionSel) || vs.find((x) => x.version.estado === 'en_pruebas') || vs[vs.length - 1];

  return (
    <>
      <section className="qf-hero qf-hero-compacto mb-4">
        <div className="position-relative d-flex flex-wrap justify-content-between align-items-center gap-3" style={{ zIndex: 1 }}>
          <div>
            <h1 className="h4 mb-1">{saludo()}, {usuario.nombre}</h1>
            <p className="mb-0 opacity-75">{activo ? <>Estado de calidad de <b>{activo.nombre}</b>{v && <> · versión {v.version.nombre}</>}.</> : 'Este es el estado de calidad de tus proyectos.'}</p>
          </div>
          <div className="bg-white rounded-3 px-3 py-2"><ApiStatus /></div>
        </div>
      </section>

      {cargandoProyectos ? <Spinner /> : !activo ? <SinProyecto /> : !verTablero ? (
        <div className="qf-card">
          <EmptyState icon="bi-person-badge" accent="#8b5cf6" title={`Tu rol: ${activo.miRolNombre || activo.miRol}`}>
            Tu rol en este proyecto no incluye el tablero de indicadores. Usa el menú para entrar a los módulos a los que tienes acceso.
          </EmptyState>
        </div>
      ) : cargando || !r ? <Spinner /> : (
        <>
          <Atencion />
          <div className="row g-3 mb-4">
            <div className="col-12 col-sm-6 col-xl-3"><Kpi label="Cobertura" value={pct(v?.indicadores.cobertura)} hint="HU con casos / HU en alcance" icon="bi-bullseye" accent="#6c5ce7" meta="Meta ≥ 90 %" /></div>
            <div className="col-12 col-sm-6 col-xl-3"><Kpi label="Avance" value={pct(v?.indicadores.avance)} hint="Casos con veredicto / en alcance" icon="bi-graph-up-arrow" accent="#4facfe" meta="Meta 100 %" /></div>
            <div className="col-12 col-sm-6 col-xl-3"><Kpi label="Éxito" value={pct(v?.indicadores.exito)} hint="Aprobados / (aprobados + fallidos)" icon="bi-patch-check-fill" accent="#00c2a8" meta="Meta ≥ 95 %" /></div>
            <div className="col-12 col-sm-6 col-xl-3"><Kpi label="Defectos abiertos" value={r.totales.defectosAbiertos} hint={`${r.defectosAbiertosPorSeveridad.critica} críticos · ${r.defectosAbiertosPorSeveridad.alta} altos`} icon="bi-bug-fill" accent="#ff5c7a" meta="Meta 0 críticos" /></div>
          </div>

          <div className="row g-3 mb-4">
            <div className="col-12 col-xl-4">
              <div className="qf-card p-4 h-100">
                <div className="d-flex justify-content-between align-items-center mb-3 gap-2">
                  <h2 className="h5 mb-0">Quality Gate</h2>
                  {vs.length > 1 && (
                    <select className="form-select form-select-sm w-auto" value={v?.version.id || ''} onChange={(e) => setVersionSel(e.target.value)} aria-label="Versión">
                      {vs.map((x) => <option key={x.version.id} value={x.version.id}>{x.version.nombre}</option>)}
                    </select>
                  )}
                </div>
                {v ? <><QualityGate data={v} compacto /><Link to={ruta(`/trazabilidad?versionId=${v.version.id}`)} className="btn btn-soft btn-sm w-100 mt-3">Ver motivos y matriz</Link></> : (
                  <EmptyState icon="bi-hourglass-split" accent="#ffb020" title="Sin versiones">Crea una versión y asígnale historias para evaluar la liberación.</EmptyState>
                )}
              </div>
            </div>
            <div className="col-12 col-md-6 col-xl-4">
              <div className="qf-card p-4 h-100">
                <h2 className="h5">Ejecuciones por resultado</h2>
                <p className="small text-body-secondary">{r.totales.ejecuciones} ejecuciones en el proyecto</p>
                {r.totales.ejecuciones ? (
                  <div className="qf-chart" style={{ height: 180 }}>
                    <BarrasCategoria horizontal nombre="Ejecuciones" etiquetas={RES.map((k) => RESULTADOS[k].label)} valores={RES.map((k) => r.ejecucionesPorResultado[k])} colores={RES.map((k) => RESULTADOS[k].accent)} />
                  </div>
                ) : <p className="text-body-secondary small">Aún no hay ejecuciones.</p>}
              </div>
            </div>
            <div className="col-12 col-md-6 col-xl-4">
              <div className="qf-card p-4 h-100">
                <h2 className="h5">Defectos abiertos por severidad</h2>
                <p className="small text-body-secondary">Críticos bloquean; altos requieren revisión</p>
                {r.totales.defectosAbiertos ? (
                  <div className="qf-chart" style={{ height: 180 }}>
                    <BarrasCategoria nombre="Defectos abiertos" etiquetas={SEV.map((k) => SEVERIDADES[k].label)} valores={SEV.map((k) => r.defectosAbiertosPorSeveridad[k])} colores={SEV.map((k) => SEVERIDADES[k].accent)} />
                  </div>
                ) : <div className="qf-finding"><i aria-hidden="true" className="bi bi-check-circle-fill text-success" />No hay defectos abiertos.</div>}
              </div>
            </div>
          </div>

          <div className="row g-3 mb-4">
            <div className="col-12 col-xl-8">
              <div className="qf-card p-4 h-100">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <h2 className="h5 mb-0">Ejecuciones de los últimos 14 días</h2>
                  {diasConDatos > 0 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setTabla(!tabla)} aria-pressed={tabla}>
                    <i aria-hidden="true" className={`bi ${tabla ? 'bi-bar-chart' : 'bi-table'} me-1`} />{tabla ? 'Ver gráfico' : 'Ver tabla'}
                  </button>}
                </div>
                {!diasConDatos ? (
                  <p className="text-body-secondary small mb-0">No hubo ejecuciones en los últimos 14 días.</p>
                ) : tabla ? (
                  <div className="table-responsive" style={{ maxHeight: 260 }}>
                    <table className="table table-sm qf-table">
                      <thead><tr><th>Día</th>{RES.map((k) => <th key={k} className="text-end">{RESULTADOS[k].label}</th>)}</tr></thead>
                      <tbody>{r.tendencia.map((d) => <tr key={d.dia}><td>{diaCorto(d.dia)}</td>{RES.map((k) => <td key={k} className="text-end">{d[k]}</td>)}</tr>)}</tbody>
                    </table>
                  </div>
                ) : (
                  <div className="qf-chart" style={{ height: diasConDatos > 1 ? 260 : 180 }}>
                    <BarrasApiladas nombre="Ejecuciones por día y resultado" etiquetas={r.tendencia.map((d) => diaCorto(d.dia))}
                      series={RES.map((k) => ({ label: RESULTADOS[k].label, color: RESULTADOS[k].accent, data: r.tendencia.map((d) => d[k]) }))} />
                  </div>
                )}
              </div>
            </div>
            <div className="col-12 col-xl-4">
              <div className="qf-card p-4 h-100">
                <h2 className="h5 mb-3">Proyecto en cifras</h2>
                {[
                  ['Historias de usuario', r.totales.historias, 'bi-journal-text', `${r.totales.historiasSinCasos} sin casos`],
                  ['Casos de prueba', r.totales.casos, 'bi-check2-square'],
                  ['Ejecuciones', r.totales.ejecuciones, 'bi-play-circle'],
                  ['Defectos', r.totales.defectos, 'bi-bug'],
                  ['Validaciones Excel', r.totales.validaciones, 'bi-file-earmark-spreadsheet'],
                ].map(([l, n, i, h]) => (
                  <div key={l} className="d-flex align-items-center gap-2 py-2 border-bottom">
                    <i aria-hidden="true" className={`bi ${i} text-primary`} /><span className="flex-grow-1 small">{l}{h && <span className="text-body-secondary"> · {h}</span>}</span><b>{n}</b>
                  </div>
                ))}
                {r.ultimasValidaciones[0] && (
                  <div className="small text-body-secondary mt-3">Última validación {r.ultimasValidaciones[0].codigo} el {fecha(r.ultimasValidaciones[0].creadoEn)}</div>
                )}
              </div>
            </div>
          </div>

          {vs.length > 0 && (
            <div className="qf-card overflow-hidden mb-4">
              <div className="p-3 border-bottom fw-semibold">Versiones</div>
              <div className="table-responsive">
                <table className="table qf-table align-middle">
                  <thead><tr><th>Versión</th><th className="text-end">Cobertura</th><th className="text-end">Avance</th><th className="text-end">Éxito</th><th>Quality Gate</th></tr></thead>
                  <tbody>{vs.map((x) => (
                    <tr key={x.version.id}>
                      <td className="fw-semibold">{x.version.nombre}</td>
                      <td className="text-end">{pct(x.indicadores.cobertura)}</td><td className="text-end">{pct(x.indicadores.avance)}</td><td className="text-end">{pct(x.indicadores.exito)}</td>
                      <td><Link to={ruta(`/trazabilidad?versionId=${x.version.id}`)} className="text-decoration-none"><Tag item={QUALITY_GATE[x.qualityGate.decision]} /></Link></td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      <div className="qf-card p-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h2 className="h5 mb-0">Flujo de calidad</h2>
          <span className="small text-body-secondary">De la historia a la liberación</span>
        </div>
        <div className="row g-2">
          {FLUJO.map((p, i) => (
            <div className="col-12 col-md-6 col-xxl-4" key={p.label}>
              <Link to={ruta(p.to)} className="qf-step" style={{ '--accent': p.accent }}>
                <span className="qf-step-num">{i + 1}</span>
                <span className="fw-semibold small">{p.label}</span>
              </Link>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
