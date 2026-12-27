import { Link, useSearchParams } from 'react-router-dom';
import QualityGate from '../components/QualityGate.jsx';
import { Alert, EmptyState, PageHeader, SinProyecto, Spinner, Stat, Tag } from '../components/ui.jsx';
import { useProyecto } from '../context/ProyectoContext.jsx';
import { useCarga } from '../hooks.js';
import { ESTADOS_DEFECTO, PRIORIDADES, RESULTADOS, SEVERIDADES, fecha } from '../services/catalogos.js';
import { proyectos as api, versiones as vApi } from '../services/qaflow.service.js';

// M06 · Matriz HU → caso → última ejecución → defectos, y Quality Gate por versión (RF07, RF08).
export default function TrazabilidadPage() {
  const { activo, versiones, ruta } = useProyecto();
  const [params, setParams] = useSearchParams();
  const pid = activo?.slug;
  const versionId = versiones.some((v) => v.id === params.get('versionId')) ? params.get('versionId') : '';
  const { data, cargando, error } = useCarga(() => (pid ? api.trazabilidad(pid, versionId || undefined) : Promise.resolve(null)), [pid, versionId]);
  const { data: gate, cargando: cargandoGate } = useCarga(() => (versionId ? vApi.qualityGate(pid, versionId) : Promise.resolve(null)), [pid, versionId]);

  if (!activo) return <><PageHeader title="Trazabilidad" /><SinProyecto /></>;

  return (
    <>
      <PageHeader title="Trazabilidad y Quality Gate" subtitle={`Proyecto ${activo.nombre}`}
        actions={
          <select className="form-select" style={{ minWidth: 220 }} value={versionId} onChange={(e) => setParams(e.target.value ? { versionId: e.target.value } : {})} aria-label="Versión">
            <option value="">Todas las historias (sin versión)</option>
            {versiones.map((v) => <option key={v.id} value={v.id}>Versión {v.nombre}</option>)}
          </select>
        } />
      <Alert tipo="danger">{error}</Alert>
      <div className="row g-3 mb-4">
        <div className="col-12 col-xl-5">
          <div className="qf-card p-4 h-100">
            {!versionId ? (
              <EmptyState icon="bi-speedometer2" accent="#ffb020" title="Elige una versión">El Quality Gate evalúa las historias asignadas a una versión y sus ejecuciones.</EmptyState>
            ) : cargandoGate || !gate ? <Spinner /> : <QualityGate data={gate} />}
          </div>
        </div>
        <div className="col-12 col-xl-7">
          {data && (
            <div className="row g-3">
              <div className="col-6"><Stat label="Historias" value={data.totales.historias} icon="bi-journal-text" accent="#4facfe" /></div>
              <div className="col-6"><Stat label="Historias sin casos" value={data.totales.historiasSinCasos} icon="bi-exclamation-diamond-fill" accent="#ffb020" hint="Brechas de cobertura" /></div>
              <div className="col-6"><Stat label="Casos" value={data.totales.casos} icon="bi-check2-square" accent="#00c2a8" /></div>
              <div className="col-6"><Stat label="Casos sin ejecutar" value={data.totales.casosSinEjecutar} icon="bi-hourglass" accent="#a3a6bf" hint={versionId ? 'En esta versión' : 'En cualquier versión'} /></div>
            </div>
          )}
        </div>
      </div>

      <div className="qf-card overflow-hidden">
        <div className="p-3 border-bottom fw-semibold"><i aria-hidden="true" className="bi bi-diagram-3 me-2" />Matriz de trazabilidad</div>
        {cargando ? <Spinner /> : !data?.filas.length ? (
          <EmptyState icon="bi-diagram-3" accent="#ffb020" title="Sin historias">{versionId ? 'Esta versión no tiene historias asignadas.' : 'El proyecto aún no tiene historias.'}</EmptyState>
        ) : (
          <div className="table-responsive">
            <table className="table qf-table qf-matrix">
              <thead><tr><th>Historia</th><th>Caso</th><th>Última ejecución</th><th>Defectos</th></tr></thead>
              <tbody>
                {data.filas.flatMap((h) => {
                  const celdaHu = (n) => (
                    <td rowSpan={n} className="qf-hu-cell">
                      <div className="fw-semibold"><span className="qf-mono text-body-secondary me-2">{h.codigo}</span>{h.titulo}</div>
                      <div className="mt-1 d-flex gap-1 flex-wrap"><Tag item={PRIORIDADES[h.prioridad]} />{h.sinCasos && <Tag item={{ label: 'Sin casos', accent: '#dc3c3d', icon: 'bi-exclamation-diamond-fill' }} />}</div>
                    </td>
                  );
                  if (h.sinCasos) {
                    return [<tr key={h.id}>{celdaHu(1)}<td colSpan={3} className="text-body-secondary small align-middle"><Link to={ruta('/casos')}>Crea un caso de prueba</Link> para cubrir esta historia.</td></tr>];
                  }
                  return h.casos.map((c, i) => (
                    <tr key={c.id}>
                      {i === 0 && celdaHu(h.casos.length)}
                      <td><span className="qf-mono text-body-secondary me-2">{c.codigo}</span>{c.titulo}</td>
                      <td>{c.ultimaEjecucion ? <><Tag item={RESULTADOS[c.ultimaEjecucion.resultado]} /><div className="small text-body-secondary">{c.ultimaEjecucion.codigo} · {fecha(c.ultimaEjecucion.fecha)}</div></> : <span className="small text-body-secondary">Sin ejecutar</span>}</td>
                      <td>
                        {!c.defectos.length && <span className="small text-body-secondary">—</span>}
                        <div className="d-flex flex-wrap gap-1">
                          {c.defectos.map((d) => (
                            <Link key={d.id} to={ruta(`/defectos/${d.codigo}`)} className="qf-chip" title={`${d.titulo} · ${SEVERIDADES[d.severidad].label} · ${ESTADOS_DEFECTO[d.estado].label}`}>
                              <i aria-hidden="true" className={`bi ${SEVERIDADES[d.severidad].icon}`} style={{ color: SEVERIDADES[d.severidad].accent }} />{d.codigo}
                              <span className="text-body-secondary fw-normal">{ESTADOS_DEFECTO[d.estado].label}</span>
                            </Link>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ));
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
