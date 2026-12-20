export default function PlaceholderPage({ title, module }) {
  return (
    <>
      <h1 className="h3">{title}</h1>
      <p className="text-body-secondary">Módulo {module} · en construcción.</p>
    </>
  );
}
