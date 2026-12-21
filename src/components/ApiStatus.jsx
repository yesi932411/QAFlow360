import { useEffect, useState } from 'react';
import { getHealth, getReadiness } from '../services/health.service.js';
import { Pill } from './ui.jsx';

const ESTADOS = {
  up: { color: '#22c55e', texto: 'en línea' },
  down: { color: '#ff5c7a', texto: 'sin conexión' },
  checking: { color: '#a3a6bf', texto: 'verificando…' },
};

// Conectividad frontend → API → DynamoDB. Útil para verificar el despliegue.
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

  return (
    <div className="d-flex flex-wrap gap-2">
      <Pill dot accent={ESTADOS[state.api].color}>API {ESTADOS[state.api].texto}</Pill>
      <Pill dot accent={ESTADOS[state.db].color}>Base de datos {ESTADOS[state.db].texto}</Pill>
    </div>
  );
}
