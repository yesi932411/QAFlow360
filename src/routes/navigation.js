// Menú principal: cada módulo con su ícono y color de acento.
// tenant: true → la ruta es relativa al proyecto activo (/t/{slug}{to}).
export const NAV_SECTIONS = [
  {
    label: 'General',
    items: [
      { to: '', tenant: true, label: 'Dashboard', icon: 'bi-grid-1x2-fill', accent: '#6c5ce7', end: true },
      { to: '/proyectos', label: 'Proyectos', icon: 'bi-kanban-fill', accent: '#4facfe', module: 'M02' },
    ],
  },
  {
    label: 'Calidad',
    items: [
      { to: '/proyecto', tenant: true, label: 'Historias y versiones', icon: 'bi-journal-text', accent: '#7c8cff', module: 'M02' },
      { to: '/casos', tenant: true, label: 'Casos y ejecuciones', icon: 'bi-check2-square', accent: '#00c2a8', module: 'M03' },
      { to: '/defectos', tenant: true, label: 'Defectos', icon: 'bi-bug-fill', accent: '#ff5c7a', module: 'M04' },
      { to: '/validaciones', tenant: true, label: 'Comparación Excel', icon: 'bi-file-earmark-spreadsheet-fill', accent: '#22c55e', module: 'M05' },
      { to: '/trazabilidad', tenant: true, label: 'Trazabilidad', icon: 'bi-diagram-3-fill', accent: '#ffb020', module: 'M06' },
    ],
  },
  {
    label: 'Administración',
    admin: true,
    items: [
      { to: '/usuarios', label: 'Usuarios', icon: 'bi-people-fill', accent: '#fd79a8', module: 'M01' },
    ],
  },
];

// Ítem del menú de la ruta actual. Las rutas de tenant se comparan sin el prefijo /t/{slug}.
export function findNavItem(pathname) {
  const m = pathname.match(/^\/t\/[^/]+(\/.*)?$/);
  const items = NAV_SECTIONS.flatMap((s) => s.items);
  if (m) {
    const resto = (m[1] || '').replace(/\/$/, '');
    return items.filter((i) => i.tenant).find((i) => (i.end ? resto === i.to : i.to && resto.startsWith(i.to)));
  }
  return items.filter((i) => !i.tenant).find((i) => pathname.startsWith(i.to));
}
