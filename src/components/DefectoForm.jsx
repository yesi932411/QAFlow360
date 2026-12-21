import { useState } from 'react';
import { useProyecto } from '../context/ProyectoContext.jsx';
import { useEnvio } from '../hooks.js';
import { PRIORIDADES, SEVERIDADES, opciones } from '../services/catalogos.js';
import { defectos as api } from '../services/qaflow.service.js';
import { Alert, Field, Modal } from './ui.jsx';

// RF05: defecto creado desde una ejecución fallida o bloqueada.
export default function DefectoForm({ ejecucion, caso, onClose, onCreado }) {
  const { slug } = useProyecto();
  const [form, setForm] = useState({
    titulo: caso ? `Falla en ${caso.codigo}: ${caso.titulo}`.slice(0, 150) : '',
    descripcion: ejecucion.observaciones || '',
    severidad: 'media',
    prioridad: 'media',
  });
  const { errores, error, enviando, enviar } = useEnvio();
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    const res = await enviar(() => api.create(slug, { ejecucionId: ejecucion.id, ...form, titulo: form.titulo.trim(), descripcion: form.descripcion.trim() }));
    if (res) onCreado(res);
  };
  return (
    <Modal title={`Registrar defecto · ${ejecucion.codigo}`} icon="bi-bug-fill" accent="#ff5c7a" onClose={onClose}
      footer={<><button type="button" className="btn btn-ghost" onClick={onClose}>Ahora no</button><button type="submit" form="f-def" className="btn btn-primary" disabled={enviando}>Registrar defecto</button></>}>
      <form id="f-def" onSubmit={submit} noValidate className="row g-3">
        <div className="col-12"><Alert tipo="danger">{error}</Alert></div>
        <Field id="d-titulo" label="Título" error={errores.titulo} className="col-12">
          <input id="d-titulo" className={`form-control ${errores.titulo ? 'is-invalid' : ''}`} value={form.titulo} onChange={set('titulo')} autoFocus />
        </Field>
        <Field id="d-desc" label="Descripción" className="col-12" hint="Pasos para reproducir, resultado obtenido y esperado.">
          <textarea id="d-desc" rows="3" className="form-control" value={form.descripcion} onChange={set('descripcion')} />
        </Field>
        <Field id="d-sev" label="Severidad" className="col-6" hint="Crítica bloquea el Quality Gate.">
          <select id="d-sev" className="form-select" value={form.severidad} onChange={set('severidad')}>
            {opciones(SEVERIDADES).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </Field>
        <Field id="d-prio" label="Prioridad" className="col-6">
          <select id="d-prio" className="form-select" value={form.prioridad} onChange={set('prioridad')}>
            {opciones(PRIORIDADES).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </Field>
      </form>
    </Modal>
  );
}
