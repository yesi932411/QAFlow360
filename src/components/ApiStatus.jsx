import { useEffect, useState } from 'react';
import { getHealth, getReadiness } from '../services/health.service.js';

// Indicador de conectividad frontend → API → DynamoDB. Útil para verificar el despliegue.
export default function ApiStatus() {
  const [state, setState] = useState({ api: 'checking', db: 'checking' });

  useEffect(() => {
    let alive = true;
    getHealth()
      .then(() => alive && setState((s) => ({ ...s, api: 'up' })))
      .catch(() => alive && setState((s) => ({ ...s, api: 'down' })));
    getReadiness()
      .then(() => alive && setState((s) => ({ ...s, db: 'up' })))
      .catch(() => alive && setState((s) => ({ ...s, db: 'down' })));
    return () => { alive = false; };
  }, []);

  const badge = (v) => ({ up: 'success', down: 'danger', checking: 'secondary' }[v]);
  const text = (v) => ({ up: 'en línea', down: 'sin conexión', checking: 'verificando…' }[v]);

  return (
    <div className="d-flex flex-wrap gap-2">
      <span className={`badge text-bg-${badge(state.api)}`}>API: {text(state.api)}</span>
      <span className={`badge text-bg-${badge(state.db)}`}>Base de datos: {text(state.db)}</span>
    </div>
  );
}
