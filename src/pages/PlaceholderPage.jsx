import { useLocation } from 'react-router-dom';
import { EmptyState, PageHeader } from '../components/ui.jsx';
import { findNavItem } from '../routes/navigation.js';

export default function PlaceholderPage({ title, module, description }) {
  const item = findNavItem(useLocation().pathname);
  return (
    <>
      <PageHeader title={title} subtitle={description} />
      <div className="qf-card">
        <EmptyState icon={item?.icon} accent={item?.accent} title={`Módulo ${module} en construcción`}>
          Esta sección se habilitará en las próximas entregas del MVP.
        </EmptyState>
      </div>
    </>
  );
}
