import { useState } from 'react';

// Formulario base del login (M01). La integración con /auth/login se implementa en el módulo de autenticación.
export default function LoginPage() {
  const [form, setForm] = useState({ correo: '', password: '' });
  const [error, setError] = useState('');

  const onSubmit = (e) => {
    e.preventDefault();
    if (!form.correo || !form.password) {
      setError('Ingresa correo y contraseña.');
      return;
    }
    setError('El inicio de sesión se habilitará con el módulo M01.');
  };

  return (
    <div className="row justify-content-center">
      <div className="col-12 col-sm-10 col-md-6 col-lg-4">
        <div className="card shadow-sm">
          <div className="card-body p-4">
            <h1 className="h4 mb-3 text-center">Iniciar sesión</h1>
            <form onSubmit={onSubmit} noValidate>
              <div className="mb-3">
                <label htmlFor="correo" className="form-label">Correo</label>
                <input id="correo" type="email" className="form-control" autoComplete="username" value={form.correo} onChange={(e) => setForm({ ...form, correo: e.target.value })} />
              </div>
              <div className="mb-3">
                <label htmlFor="password" className="form-label">Contraseña</label>
                <input id="password" type="password" className="form-control" autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
              </div>
              {error && <div className="alert alert-warning py-2" role="alert">{error}</div>}
              <button type="submit" className="btn btn-primary w-100">Entrar</button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
