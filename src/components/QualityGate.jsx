import { QUALITY_GATE, STATUS, pct } from '../services/catalogos.js';
import { Tag } from './ui.jsx';

const INDICADORES = [
  { id: 'cobertura', label: 'Cobertura', hint: 'HU con casos / HU en alcance' },
  { id: 'avance', label: 'Avance', hint: 'Casos con veredicto / casos en alcance' },
  { id: 'exito', label: 'Éxito', hint: 'Aprobados / (aprobados + fallidos)' },
];

// Barra con la marca del umbral: verde si cumple, ámbar si no, gris si N/A.
function Medidor({ valor, umbral }) {
  const accent = valor === null ? STATUS.neutral : valor >= umbral ? STATUS.good : STATUS.warning;
  return (
    <div className="qf-meter" style={{ '--accent': accent }} role="img" aria-label={`${pct(valor)}; umbral ${umbral} %`}>
      <span style={{ width: `${valor ?? 0}%` }} />
      <em style={{ left: `calc(${umbral}% - 1px)` }} title={`Umbral ${umbral} %`} />
    </div>
  );
}

// RF08: recomendación del Quality Gate con sus motivos. La decisión final es humana.
export default function QualityGate({ data, compacto = false }) {
  const g = QUALITY_GATE[data.qualityGate.decision];
  return (
    <div>
      <div className="qf-gate mb-3" style={{ background: g.bg }}>
        <i aria-hidden="true" className={`bi ${g.icon}`} style={{ color: g.accent }} />
        <div>
          <div className="small text-body-secondary">Quality Gate · {data.version.nombre}</div>
          <div className="fw-bold fs-5">{g.label}</div>
          {!compacto && <ul className="small mb-1 ps-3 mt-1">{data.qualityGate.motivos.map((m) => <li key={m}>{m}</li>)}</ul>}
          <div className="text-body-secondary" style={{ fontSize: '.72rem' }}><i aria-hidden="true" className="bi bi-person-raised-hand me-1" />{data.qualityGate.nota}</div>
        </div>
      </div>
      <div className="d-grid gap-3">
        {INDICADORES.map((k) => (
          <div key={k.id}>
            <div className="d-flex justify-content-between small mb-1">
              <span className="fw-semibold">{k.label} <span className="text-body-secondary fw-normal d-none d-sm-inline">· {k.hint}</span></span>
              <span><b>{pct(data.indicadores[k.id])}</b> <span className="text-body-secondary">/ {data.umbrales[k.id]} %</span></span>
            </div>
            <Medidor valor={data.indicadores[k.id]} umbral={data.umbrales[k.id]} />
          </div>
        ))}
      </div>
      {!compacto && (
        <div className="d-flex flex-wrap gap-2 mt-3 small">
          <Tag item={{ label: `${data.conteos.historias} HU · ${data.conteos.historiasSinCasos} sin casos`, accent: '#4facfe', icon: 'bi-journal-text' }} />
          <Tag item={{ label: `${data.conteos.casos} casos · ${data.conteos.casosSinEjecutar} sin ejecutar`, accent: '#00c2a8', icon: 'bi-check2-square' }} />
          <Tag item={{ label: `${data.conteos.defectosAbiertosPorSeveridad.critica} críticos · ${data.conteos.defectosAbiertosPorSeveridad.alta} altos abiertos`, accent: STATUS.critical, icon: 'bi-bug-fill' }} />
        </div>
      )}
    </div>
  );
}
