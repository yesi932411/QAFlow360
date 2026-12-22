import { useState } from 'react';
import { useProyecto } from '../context/ProyectoContext.jsx';
import { useEnvio, useImagenesPegadas } from '../hooks.js';
import { PRIORIDADES, SEVERIDADES, opciones } from '../services/catalogos.js';
import { defectos as api } from '../services/qaflow.service.js';
import { reglas, validar } from '../services/validation.js';
import { ZonaImagenes } from './Imagenes.jsx';
import { Alert, Field, Modal } from './ui.jsx';

// RF05: defecto creado desde una ejecución fallida o bloqueada.
// Las capturas se pegan (Ctrl+V) en cualquier campo; las de la ejecución llegan ya adjuntas.
export default function DefectoForm({ ejecucion, caso, onClose, onCreado }) {
  const { slug } = useProyecto();
  const [form, setForm] = useState({
    titulo: caso ? `Falla en ${caso.codigo}: ${caso.titulo}`.slice(0, 150) : '',
    descripcion: ejecucion.observaciones || '',
    severidad: 'media',
    prioridad: 'media',
  });
  const imagenes = useImagenesPegadas({ iniciales: ejecucion.imagenes || [] });
  const { errores, error, enviando, enviar, revisar, limpiar } = useEnvio();
  const set = (k) => (e) => { limpiar(k); setForm({ ...form, [k]: e.target.value }); };
  const submit = async (e) => {
    e.preventDefault();
    if (!revisar(validar(form, {
      titulo: [reglas.requerido('Escribe un título para el defecto.'), reglas.largo(3, 150)],
      descripcion: [reglas.largo(1, 3000)],
    }))) return;
    const res = await enviar(() => api.create(slug, {
      ejecucionId: ejecucion.id, ...form, titulo: form.titulo.trim(), descripcion: form.descripcion.trim(),
      ...(imagenes.ids.length ? { imagenes: imagenes.ids } : {}),
    }));
    if (res) onCreado(res);
  };
  return (
    <Modal title={`Registrar defecto · ${ejecucion.codigo}`} icon="bi-bug-fill" accent="#ff5c7a" size="modal-lg" onClose={onClose}
      footer={<><button type="button" className="btn btn-ghost" onClick={onClose}>Ahora no</button><button type="submit" form="f-def" className="btn btn-primary" disabled={enviando || imagenes.subiendo}>{imagenes.subiendo ? 'Subiendo imágenes…' : 'Registrar defecto'}</button></>}>
      <form id="f-def" onSubmit={submit} onPaste={imagenes.onPaste} noValidate className="row g-3">
        <div className="col-12"><Alert tipo="danger">{error}</Alert></div>
        <Field id="d-titulo" label="Título" error={errores.titulo} className="col-12">
          <input id="d-titulo" className={`form-control ${errores.titulo ? 'is-invalid' : ''}`} value={form.titulo} onChange={set('titulo')} autoFocus />
        </Field>
        <Field id="d-desc" label="Descripción" error={errores.descripcion} className="col-12" hint="Pasos para reproducir, resultado obtenido y esperado. Pega capturas con Ctrl+V.">
          <textarea id="d-desc" rows="3" className={`form-control ${errores.descripcion ? 'is-invalid' : ''}`} value={form.descripcion} onChange={set('descripcion')} />
        </Field>
        <div className="col-12">
          <ZonaImagenes id="d-img" imagenes={imagenes} label="Capturas del defecto" />
          {errores.imagenes && <div className="invalid-feedback d-block">{errores.imagenes}</div>}
        </div>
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
