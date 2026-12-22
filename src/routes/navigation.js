// Menú principal: cada módulo con su ícono y color de acento.
//   tenant: true    ruta relativa al proyecto activo (/t/{slug}{to}); solo miembros de proyectos
//   soloAdmin: true solo el administrador de plataforma (que no entra a los módulos de calidad)
//   permiso         RBAC: el módulo se muestra si el rol del usuario en el proyecto tiene alguno
export const NAV_SECTIONS = [
  {
    label: 'General',
    items: [
      { to: '/', soloAdmin: true, label: 'Dashboard', icon: 'bi-grid-1x2-fill', accent: '#6c5ce7', end: true },
      { to: '', tenant: true, label: 'Dashboard', icon: 'bi-grid-1x2-fill', accent: '#6c5ce7', end: true },
      { to: '/proyectos', label: 'Proyectos', icon: 'bi-kanban-fill', accent: '#4facfe', module: 'M02' },
    ],
  },
  {
    label: 'Calidad',
    items: [
      { to: '/proyecto', tenant: true, label: 'Historias y versiones', icon: 'bi-journal-text', accent: '#7c8cff', module: 'M02' },
      { to: '/casos', tenant: true, label: 'Casos y ejecuciones', icon: 'bi-check2-square', accent: '#00c2a8', module: 'M03', permiso: ['casos:ver'] },
      { to: '/defectos', tenant: true, label: 'Defectos', icon: 'bi-bug-fill', accent: '#ff5c7a', module: 'M04', permiso: ['defectos:ver'] },
      { to: '/validaciones', tenant: true, label: 'Comparación Excel', icon: 'bi-file-earmark-spreadsheet-fill', accent: '#22c55e', module: 'M05', permiso: ['validaciones:ver', 'validaciones:comparar'] },
      { to: '/trazabilidad', tenant: true, label: 'Trazabilidad', icon: 'bi-diagram-3-fill', accent: '#ffb020', module: 'M06', permiso: ['trazabilidad:ver'] },
    ],
  },
  {
    label: 'Administración',
    items: [
      { to: '/usuarios', soloAdmin: true, label: 'Usuarios', icon: 'bi-people-fill', accent: '#fd79a8', module: 'M01' },
      { to: '/roles', soloAdmin: true, label: 'Roles y permisos', icon: 'bi-shield-check', accent: '#8b5cf6', module: 'RBAC' },
    ],
  },
];

// Secciones e ítems visibles para el usuario. puede(permisos) dice si su rol tiene alguno.
export const navPara = (esAdmin, puede = () => true) => NAV_SECTIONS
  .map((s) => ({ ...s, items: s.items.filter((i) => (esAdmin ? !i.tenant : !i.soloAdmin && (!i.permiso || puede(i.permiso)))) }))
  .filter((s) => s.items.length);

// Ítem del menú (con su permiso) de una ruta del tenant, aunque el rol no lo vea.
export const itemDelTenant = (resto) => NAV_SECTIONS.flatMap((s) => s.items)
  .filter((i) => i.tenant && i.to)
  .find((i) => resto === i.to || resto.startsWith(`${i.to}/`));

// Ítem del menú de la ruta actual. Las rutas de tenant se comparan sin el prefijo /t/{slug}.
export function findNavItem(pathname, esAdmin = false) {
  const items = navPara(esAdmin).flatMap((s) => s.items);
  const m = pathname.match(/^\/t\/[^/]+(\/.*)?$/);
  if (m) {
    const resto = (m[1] || '').replace(/\/$/, '');
    // El admin de plataforma solo abre la gestión del proyecto: cuenta como "Proyectos".
    if (esAdmin) return items.find((i) => i.to === '/proyectos');
    return items.filter((i) => i.tenant).find((i) => (i.end ? resto === i.to : i.to && resto.startsWith(i.to)));
  }
  return items.filter((i) => !i.tenant).find((i) => (i.end ? pathname === i.to : pathname.startsWith(i.to)));
}
