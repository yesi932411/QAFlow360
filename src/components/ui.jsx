import { useState } from 'react';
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
// panel: se abre como panel lateral a la derecha (detalle de un caso o un defecto), con la lista
// todavía a la vista; acciones: botones extra en la cabecera (p. ej. copiar el enlace).
export function Modal({ title, icon, accent = "#6c5ce7", size = "", onClose, children, footer, panel = false, acciones }) {
  return createPortal(
    <>
      <div className={`modal d-block ${panel ? 'qf-panel' : 'qf-fade'}`} tabIndex="-1" role="dialog" aria-modal="true" aria-label={title}
        onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
        onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}>
        <div className={panel ? 'modal-dialog modal-dialog-scrollable qf-panel-dialog' : `modal-dialog modal-dialog-centered modal-dialog-scrollable modal-fullscreen-sm-down ${size}`}>
          <div className="modal-content qf-modal">
            <div className="modal-header">
              <div className="d-flex align-items-center gap-2 min-w-0">
                {icon && <span className="qf-nav-icon" style={{ '--accent': accent }}><i aria-hidden="true" className={`bi ${icon}`} /></span>}
                <h2 className="modal-title h5 mb-0 text-break">{title}</h2>
              </div>
              <div className="d-flex align-items-center gap-1 ms-2 flex-shrink-0">
                {acciones}
                <button type="button" className="btn-close ms-1" onClick={onClose} aria-label="Cerrar" autoFocus />
              </div>
            </div>
            <div className="modal-body">{children}</div>
            {footer && <div className="modal-footer">{footer}</div>}
          </div>
        </div>
      </div>
      <div className={`modal-backdrop show ${panel ? 'qf-panel-fondo' : ''}`} />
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
        <div className="qf-stat-value" style={{ fontSize: '1.35rem' }}>{value}</div>
        <div className="small text-body-secondary">{label}</div>
        {hint && <div className="small text-body-secondary" style={{ fontSize: '.72rem' }}>{hint}</div>}
      </div>
    </div>
  );
}

// Copia la dirección actual (el elemento abierto tiene su propia URL) para compartirla.
export function CopiarEnlace({ onCopiado }) {
  const copiar = async () => {
    try { await navigator.clipboard.writeText(window.location.href); onCopiado?.(); } catch { /* sin permiso del portapapeles */ }
  };
  return (
    <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={copiar} title="Copiar enlace" aria-label="Copiar enlace">
      <i aria-hidden="true" className="bi bi-link-45deg fs-5" />
    </button>
  );
}

// Resumen de la lista filtrada: cuántos hay, un chip por filtro activo (con "×" para quitarlo) y
// "Limpiar filtros". activos: [{ clave, texto, quitar }].
export function FiltrosActivos({ resumen, activos, onLimpiar }) {
  return (
    <div className="qf-filtros-activos d-flex flex-wrap align-items-center gap-2 px-3 py-2 border-bottom small" aria-live="polite">
      <span className="text-body-secondary">{resumen}</span>
      {activos.map((a) => (
        <span key={a.clave} className="qf-filtro-chip">
          <span>{a.texto}</span>
          <button type="button" onClick={a.quitar} aria-label={`Quitar filtro ${a.texto}`}><i aria-hidden="true" className="bi bi-x-lg" style={{ fontSize: '.7rem' }} /></button>
        </span>
      ))}
      {activos.length > 0 && <button type="button" className="btn btn-link btn-sm p-0 ms-1" onClick={onLimpiar}>Limpiar filtros</button>}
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

// Fila "+ Nueva …" al pie de una lista: se escribe el título y Enter crea (o abre el formulario).
// onCrear(titulo) puede ser async; si lanza un error, se muestra debajo y el texto se conserva.
export function CrearEnLinea({ id, texto, onCrear, min = 3, max = 150 }) {
  const [titulo, setTitulo] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    const t = titulo.trim();
    if (!t) return;
    if (t.length < min || t.length > max) { setError(`El título debe tener entre ${min} y ${max} caracteres.`); return; }
    setEnviando(true);
    try { await onCrear(t); setTitulo(''); setError(''); } catch (err) { setError(err.message); } finally { setEnviando(false); }
  };
  return (
    <form className="qf-en-linea" onSubmit={submit} noValidate>
      <i aria-hidden="true" className="bi bi-plus-lg" />
      <input id={id} className={`form-control ${error ? 'is-invalid' : ''}`} value={titulo} maxLength={max} disabled={enviando}
        onChange={(e) => { setError(''); setTitulo(e.target.value); }} onKeyDown={(e) => { if (e.key === 'Escape') { setTitulo(''); setError(''); } }}
        placeholder={`${texto}: escribe el título y pulsa Enter`} aria-label={texto} aria-describedby={error ? `${id}-error` : undefined} />
      {error && <div id={`${id}-error`} className="invalid-feedback d-block">{error}</div>}
    </form>
  );
}
