import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui.jsx';

export default function NotFoundPage() {
  return (
    <div className="qf-card">
      <EmptyState icon="bi-signpost-split" accent="#a55eea" title="Página no encontrada">
        La página que buscas no existe o cambió de lugar.
      </EmptyState>
      <div className="text-center pb-5"><Link to="/" className="btn btn-primary">Volver al dashboard</Link></div>
    </div>
  );
}
