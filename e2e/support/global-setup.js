// Espera a que la API y el frontend respondan antes de empezar (en CI arrancan en frío).
import { API } from './api.js';

const BASE = process.env.BASE_URL || 'http://frontend:3000';

async function esperar(url, nombre, intentos = 60) {
  for (let i = 0; i < intentos; i += 1) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch { /* aún no responde */ }
    await new Promise((ok) => setTimeout(ok, 1000));
  }
  throw new Error(`${nombre} no respondió en ${url}`);
}

export default async function globalSetup() {
  await esperar(`${API}/health/ready`, 'La API');
  await esperar(BASE, 'El frontend');
}
