import { BarElement, CategoryScale, Chart as ChartJS, Legend, LinearScale, Tooltip } from 'chart.js';
import { Bar } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

// Estilo común: ejes y rejilla recesivos, texto en tinta secundaria, barras finas con
// extremos redondeados anclados a la base. El color de estado va siempre con su etiqueta.
const INK = '#666666';
const GRID = '#e7e7e7';
const BASE = '#c2c2c2';
ChartJS.defaults.font.family = "'Inter Variable', system-ui, sans-serif";
ChartJS.defaults.color = INK;

const tooltip = {
  backgroundColor: '#1f2140', padding: 10, cornerRadius: 8, boxPadding: 4,
  titleFont: { weight: '600' }, bodyFont: { size: 12 },
};

const escalas = ({ horizontal = false, stacked = false } = {}) => {
  const valor = { beginAtZero: true, stacked, ticks: { precision: 0 }, grid: { color: GRID }, border: { display: false } };
  const cat = { stacked, grid: { display: false }, border: { color: BASE } };
  return horizontal ? { x: valor, y: cat } : { x: cat, y: valor };
};

// Una sola serie por categoría (ej. resultados o severidades): sin leyenda, la categoría
// está en el eje. Pasa la paleta de estado de cada categoría.
export function BarrasCategoria({ etiquetas, valores, colores, horizontal = false, nombre }) {
  return (
    <Bar
      aria-label={`${nombre}: ${etiquetas.map((e, i) => `${e} ${valores[i]}`).join(', ')}`}
      role="img"
      data={{ labels: etiquetas, datasets: [{ label: nombre, data: valores, backgroundColor: colores, borderRadius: 4, borderSkipped: 'start', maxBarThickness: 28 }] }}
      options={{
        indexAxis: horizontal ? 'y' : 'x', maintainAspectRatio: false, animation: { duration: 400 },
        plugins: { legend: { display: false }, tooltip },
        scales: escalas({ horizontal }),
      }}
    />
  );
}

// Varias series apiladas (ej. ejecuciones por día y resultado): leyenda arriba, tooltip por
// índice y 2px de separación entre segmentos.
export function BarrasApiladas({ etiquetas, series, nombre }) {
  return (
    <Bar
      aria-label={nombre}
      role="img"
      data={{
        labels: etiquetas,
        datasets: series.map((s) => ({ label: s.label, data: s.data, backgroundColor: s.color, borderColor: '#ffffff', borderWidth: { top: 2 }, borderRadius: 4, borderSkipped: 'start', maxBarThickness: 22 })),
      }}
      options={{
        maintainAspectRatio: false, animation: { duration: 400 },
        interaction: { mode: 'index', intersect: false },
        plugins: { legend: { position: 'top', align: 'end', labels: { usePointStyle: true, pointStyle: 'rectRounded', boxWidth: 10, boxHeight: 10 } }, tooltip },
        scales: escalas({ stacked: true }),
      }}
    />
  );
}
