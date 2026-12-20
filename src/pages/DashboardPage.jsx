import ApiStatus from '../components/ApiStatus.jsx';

const kpis = [
  { label: 'Cobertura', hint: 'HU con casos / HU en alcance' },
  { label: 'Avance', hint: 'Casos ejecutados / planificados' },
  { label: 'Éxito', hint: 'Aprobados / (aprobados + fallidos)' },
  { label: 'Quality Gate', hint: 'Pendiente de evaluación' },
];

export default function DashboardPage() {
  return (
    <>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <h1 className="h3 mb-0">Dashboard</h1>
        <ApiStatus />
      </div>
      <div className="row g-3">
        {kpis.map((k) => (
          <div className="col-12 col-sm-6 col-xl-3" key={k.label}>
            <div className="card kpi-card h-100 shadow-sm">
              <div className="card-body">
                <div className="text-body-secondary small">{k.label}</div>
                <div className="display-6">N/A</div>
                <div className="small text-body-secondary">{k.hint}</div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
