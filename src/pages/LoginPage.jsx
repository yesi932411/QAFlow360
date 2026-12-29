import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { EMAIL_RE } from '../services/validation.js';

const FEATURES = [
  { icon: 'bi-shield-check', title: 'Auditor preventivo', text: 'Detecta historias sin criterios antes de probar.' },
  { icon: 'bi-diagram-3', title: 'Trazabilidad completa', text: 'De la historia de usuario al defecto, en una sola matriz.' },
  { icon: 'bi-speedometer2', title: 'Quality Gate', text: 'Cobertura, avance y éxito para decidir cada liberación.' },
];

export default function LoginPage() {
  const { usuario, login, sesionExpirada } = useAuth();
  const location = useLocation();
  const [form, setForm] = useState({ correo: '', password: '' });
  const [verPassword, setVerPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [recienIngresado, setRecienIngresado] = useState(false);

  // Un enlace profundo (p. ej. /t/proyecto-1/defectos?id=…) se respeta tras el login. Si no lo hay,
  // quien acaba de entrar elige proyecto (o entra directo si tiene uno) y quien ya tenía sesión va al inicio.
  // Es el único punto de salida: al guardarse el usuario en el contexto este componente se vuelve a pintar.
  if (usuario) {
    const from = location.state?.from;
    const desde = from?.pathname && from.pathname !== '/' ? `${from.pathname}${from.search || ''}` : null;
    return <Navigate to={desde || (recienIngresado ? '/elegir' : '/')} replace />;
  }

  const validar = () => {
    const e = {};
    if (!form.correo.trim()) e.correo = 'Ingresa tu correo.';
    else if (!EMAIL_RE.test(form.correo.trim())) e.correo = 'El correo no es válido.';
    if (!form.password) e.password = 'Ingresa tu contraseña.';
    return e;
  };

  const onSubmit = async (ev) => {
    ev.preventDefault();
    setError('');
    const e = validar();
    setErrors(e);
    if (Object.keys(e).length) return;
    setEnviando(true);
    try {
      setRecienIngresado(true);
      await login(form.correo.trim(), form.password);
    } catch (err) {
      setRecienIngresado(false);
      setError(err.status === 401 ? 'Correo o contraseña incorrectos.' : err.message);
      setEnviando(false);
    }
  };

  const set = (campo) => (ev) => setForm({ ...form, [campo]: ev.target.value });

  return (
    <div className="qf-auth row g-0">
      {/* En escritorio es la mitad izquierda; en celular y tablet se vuelve una banda compacta arriba del formulario. */}
      <section className="qf-auth-hero col-12 col-lg-6">
        <div className="d-flex align-items-center gap-3 position-relative" style={{ zIndex: 1 }}>
          <span className="qf-brand-mark" style={{ background: 'rgba(255,255,255,.2)', boxShadow: 'none' }}>QA</span>
          <span className="fw-bold fs-5">QAFlow 360</span>
        </div>
        <div className="position-relative" style={{ zIndex: 1, maxWidth: 460 }}>
          <h1 className="qf-auth-title fw-bold mb-2 mb-lg-3">La calidad no solo se prueba, se anticipa.</h1>
          <p className="qf-auth-lead opacity-75 mb-0 mb-lg-5">Gestiona historias, casos, ejecuciones y defectos en un solo flujo verificable.</p>
          <div className="qf-auth-features d-none d-md-grid">
            {FEATURES.map((f) => (
              <div className="qf-auth-feature" key={f.title}>
                <i aria-hidden="true" className={`bi ${f.icon}`} />
                <div>
                  <div className="fw-semibold">{f.title}</div>
                  <div className="opacity-75 small">{f.text}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
        {/* Solo en celular vertical: las funciones en una fila compacta al final de la banda. */}
        <div className="qf-auth-strip" role="list" aria-label="Funciones principales">
          {FEATURES.map((f) => (
            <div className="qf-auth-strip-item" role="listitem" key={f.title}>
              <i aria-hidden="true" className={`bi ${f.icon}`} />
              <span>{f.title}</span>
            </div>
          ))}
        </div>
        <div className="small opacity-50 position-relative d-none d-lg-block" style={{ zIndex: 1 }}>Intelligent Quality &amp; Governance</div>
      </section>

      <section className="qf-auth-panel col-12 col-lg-6 d-flex justify-content-center p-4 bg-white">
        <div className="qf-auth-form qf-fade">
          <h2 className="h3 mb-1">Bienvenido de nuevo 👋</h2>
          <p className="text-body-secondary mb-4">Ingresa con tu cuenta para continuar.</p>
          <form onSubmit={onSubmit} noValidate>
            <div className="mb-3">
              <label htmlFor="correo" className="form-label">Correo</label>
              <div className="position-relative">
                <input id="correo" type="email" placeholder="tu@correo.com" className={`form-control ps-5 ${errors.correo ? 'is-invalid' : ''}`} autoComplete="username" value={form.correo} onChange={set('correo')} />
                <i aria-hidden="true" className="bi bi-envelope position-absolute text-body-secondary" style={{ left: '1rem', top: '.7rem' }} />
                {errors.correo && <div className="invalid-feedback">{errors.correo}</div>}
              </div>
            </div>
            <div className="mb-4">
              <label htmlFor="password" className="form-label">Contraseña</label>
              <div className="position-relative">
                <input id="password" type={verPassword ? 'text' : 'password'} placeholder="••••••••" className={`form-control ps-5 pe-5 ${errors.password ? 'is-invalid' : ''}`} autoComplete="current-password" value={form.password} onChange={set('password')} />
                <i aria-hidden="true" className="bi bi-lock position-absolute text-body-secondary" style={{ left: '1rem', top: '.7rem' }} />
                <button type="button" className="btn btn-ghost btn-icon position-absolute" style={{ right: '.25rem', top: '.2rem' }} onClick={() => setVerPassword((v) => !v)} aria-label={verPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
                  <i aria-hidden="true" className={`bi ${verPassword ? 'bi-eye-slash' : 'bi-eye'}`} />
                </button>
                {errors.password && <div className="invalid-feedback">{errors.password}</div>}
              </div>
            </div>
            {sesionExpirada && !error && (
              <div className="alert alert-info d-flex align-items-center gap-2 py-2" role="status">
                <i aria-hidden="true" className="bi bi-clock-history" />Tu sesión expiró. Vuelve a ingresar para continuar.
              </div>
            )}
            {error && (
              <div className="alert alert-danger d-flex align-items-center gap-2 py-2" role="alert">
                <i aria-hidden="true" className="bi bi-exclamation-circle-fill" />{error}
              </div>
            )}
            <button type="submit" className="btn btn-primary w-100 py-2" disabled={enviando}>
              {enviando ? <><span className="spinner-border spinner-border-sm me-2" />Ingresando…</> : <>Entrar <i aria-hidden="true" className="bi bi-arrow-right ms-1" /></>}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
