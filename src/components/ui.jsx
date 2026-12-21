import { createPortal } from 'react-dom';
// Componentes visuales reutilizables del sistema de diseño.

const AVATAR_COLORS = ['#6c5ce7', '#fd79a8', '#4facfe', '#00c2a8', '#ffb020', '#a55eea'];

const initials = (nombre = '') => nombre.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || '?';

// Color estable por usuario (mismo nombre → mismo color).
const colorFor = (seed = '') => AVATAR_COLORS[[...seed].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_COLORS.length];

export function Avatar({ nombre, seed, size }) {
  const style = { '--avatar-bg': colorFor(seed || nombre), ...(size ? { width: size, height: size } : {}) };
  return <span className="qf-avatar" style={style} aria-hidden="true">{initials(nombre)}</span>;
}

export function Pill({ accent, dot = false, children }) {
  return (
    <span className="qf-pill" style={accent ? { '--accent': accent } : undefined}>
      {dot && <span className="qf-dot" />}
      {children}
    </span>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4">
      <div>
        <h1 className="h3 mb-1">{title}</h1>
        {subtitle && <p className="text-body-secondary mb-0">{subtitle}</p>}
      </div>
      {actions && <div className="d-flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ icon = 'bi-inbox', accent, title, children }) {
  return (
    <div className="qf-empty" style={accent ? { '--accent': accent } : undefined}>
      <div className="qf-empty-icon"><i aria-hidden="true" className={`bi ${icon}`} /></div>
      <h2 className="h5">{title}</h2>
      {children && <p className="text-body-secondary mb-0 mx-auto" style={{ maxWidth: 420 }}>{children}</p>}
    </div>
  );
}

export function Spinner({ label = 'Cargando…' }) {
  return (
    <div className="d-flex justify-content-center py-5">
      <div className="spinner-border text-primary" role="status"><span className="visually-hidden">{label}</span></div>
    </div>
  );
}

// Pill a partir de un catálogo ({ label, accent, icon }): color + texto, nunca solo color.
export function Tag({ item, fallback }) {
  if (!item) return fallback ? <Pill>{fallback}</Pill> : null;
  return (
    <span className="qf-pill" style={{ '--accent': item.accent }}>
      {item.icon && <i aria-hidden="true" className={`bi ${item.icon}`} />}
      {item.label}
    </span>
  );
}

export function Alert({ tipo = 'success', children, onClose }) {
  if (!children) return null;
  const icon = { success: 'bi-check-circle-fill', danger: 'bi-exclamation-circle-fill', warning: 'bi-exclamation-triangle-fill', info: 'bi-info-circle-fill' }[tipo];
  return (
    <div className={`alert alert-${tipo} d-flex align-items-center gap-2 py-2 qf-fade`} role={tipo === 'danger' ? 'alert' : 'status'}>
      <i aria-hidden="true" className={`bi ${icon}`} />
      <div className="flex-grow-1">{children}</div>
      {onClose && <button type="button" className="btn-close btn-sm" onClick={onClose} aria-label="Cerrar" />}
    </div>
  );
}

// Modal controlado por React (sin el JS de Bootstrap). Esc o clic fuera lo cierran.
// Se monta en <body> con un portal para que los modales anidados se apilen bien.
export function Modal({ title, icon, accent = "#6c5ce7", size = "", onClose, children, footer }) {
  return createPortal(
    <>
      <div className="modal d-block qf-fade" tabIndex="-1" role="dialog" aria-modal="true" aria-label={title}
        onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
        onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}>
        <div className={`modal-dialog modal-dialog-centered modal-dialog-scrollable modal-fullscreen-sm-down ${size}`}>
          <div className="modal-content qf-modal">
            <div className="modal-header">
              <div className="d-flex align-items-center gap-2">
                {icon && <span className="qf-nav-icon" style={{ '--accent': accent }}><i aria-hidden="true" className={`bi ${icon}`} /></span>}
                <h2 className="modal-title h5 mb-0">{title}</h2>
              </div>
              <button type="button" className="btn-close" onClick={onClose} aria-label="Cerrar" autoFocus />
            </div>
            <div className="modal-body">{children}</div>
            {footer && <div className="modal-footer">{footer}</div>}
          </div>
        </div>
      </div>
      <div className="modal-backdrop show" />
    </>,
    document.body,
  );
}

// Campo de formulario con etiqueta y error del servidor o del cliente.
export function Field({ id, label, error, hint, children, className = '' }) {
  return (
    <div className={className}>
      {label && <label htmlFor={id} className="form-label">{label}</label>}
      {children}
      {error && <div className="invalid-feedback d-block">{error}</div>}
      {!error && hint && <div className="form-text">{hint}</div>}
    </div>
  );
}

// Aviso cuando la pantalla necesita un proyecto activo.
export function SinProyecto() {
  return (
    <div className="qf-card">
      <EmptyState icon="bi-kanban" accent="#4facfe" title="No tienes proyectos">
        Cuando el administrador te agregue a un proyecto aparecerá en el selector de la barra superior.
      </EmptyState>
    </div>
  );
}

export function Stat({ label, value, icon, accent, hint }) {
  return (
    <div className="qf-card qf-stat d-flex align-items-center gap-3" style={{ '--accent': accent }}>
      <div className="qf-stat-icon"><i aria-hidden="true" className={`bi ${icon}`} /></div>
      <div>
        <div className="qf-stat-value" style={{ fontSize: '1.6rem' }}>{value}</div>
        <div className="small text-body-secondary">{label}</div>
        {hint && <div className="small text-body-secondary" style={{ fontSize: '.72rem' }}>{hint}</div>}
      </div>
    </div>
  );
}

// Indicador destacado de un tablero: valor grande, meta a la derecha y una pista debajo.
export function Kpi({ label, value, hint, icon, accent, meta }) {
  return (
    <div className="qf-card qf-stat" style={{ '--accent': accent }}>
      <div className="d-flex justify-content-between align-items-start mb-3">
        <div className="qf-stat-icon"><i aria-hidden="true" className={`bi ${icon}`} /></div>
        <span className="small text-body-secondary position-relative" style={{ zIndex: 1 }}>{meta}</span>
      </div>
      <div className="text-body-secondary small fw-semibold">{label}</div>
      <div className="qf-stat-value my-1">{value}</div>
      <div className="small text-body-secondary">{hint}</div>
    </div>
  );
}
