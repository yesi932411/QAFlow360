import { useEffect, useRef, useState } from 'react';
import { useProyecto } from '../context/ProyectoContext.jsx';
import { imagenes as api } from '../services/qaflow.service.js';
import { IMAGEN } from '../services/validation.js';
import { Modal } from './ui.jsx';

// Imágenes de evidencias y defectos (guardadas en S3, servidas por la API con la sesión).
// El estado de las imágenes de un formulario vive en useImagenesPegadas (hooks.js).


function Visor({ url, nombre, onClose }) {
  return (
    <Modal title={nombre || 'Imagen'} icon="bi-image" size="modal-xl" onClose={onClose}
      footer={<a className="btn btn-soft" href={url} target="_blank" rel="noopener noreferrer"><i aria-hidden="true" className="bi bi-box-arrow-up-right me-1" />Abrir en otra pestaña</a>}>
      <div className="qf-visor"><img src={url} alt={nombre || 'Imagen adjunta'} /></div>
    </Modal>
  );
}

// Miniatura: local (recién pegada, url) o guardada (id). Clic → visor grande.
function Miniatura({ id, url: local, nombre, estado, onQuitar, indice }) {
  const remota = useImagen(local ? null : id);
  const url = local || remota;
  const [ver, setVer] = useState(false);
  const etiqueta = `${nombre || 'Imagen'}${indice ? ` ${indice}` : ''}`;
  return (
    <div className="qf-thumb">
      {url && url !== 'error'
        ? <button type="button" className="qf-thumb-ver" onClick={() => setVer(true)} aria-label={`Ver ${etiqueta}`}><img src={url} alt={etiqueta} /></button>
        : <div className="qf-thumb-estado">{url === 'error' ? 'Imagen no disponible' : 'Cargando…'}</div>}
      {estado === 'subiendo' && <div className="qf-thumb-estado"><span className="spinner-border spinner-border-sm" aria-label="Subiendo imagen" /></div>}
      {estado === 'error' && <div className="qf-thumb-estado text-danger">No se subió</div>}
      {onQuitar && <button type="button" className="qf-thumb-quitar" onClick={onQuitar} aria-label={`Quitar ${etiqueta}`}><i aria-hidden="true" className="bi bi-x-lg" /></button>}
      {ver && <Visor url={url} nombre={nombre} onClose={() => setVer(false)} />}
    </div>
  );
}

// URL local (blob) de una imagen guardada: null mientras carga, 'error' si ya no está.
// Sin id (miniatura recién pegada) no pide nada.
function useImagen(id) {
  const { slug } = useProyecto();
  const [estado, setEstado] = useState({ id: null, url: null });
  useEffect(() => {
    if (!id) return undefined;
    let vivo = true;
    let local;
    api.blob(slug, id)
      .then((b) => { local = URL.createObjectURL(b); if (vivo) setEstado({ id, url: local }); else URL.revokeObjectURL(local); })
      .catch(() => { if (vivo) setEstado({ id, url: 'error' }); });
    return () => { vivo = false; if (local) URL.revokeObjectURL(local); };
  }, [slug, id]);
  return estado.id === id ? estado.url : null;
}

// Galería de imágenes ya guardadas (solo lectura, o con quitar).
export function Galeria({ ids = [], onQuitar }) {
  if (!ids.length) return null;
  return (
    <div className="qf-thumbs">
      {ids.map((id, i) => <Miniatura key={id} id={id} nombre="Imagen" indice={i + 1} onQuitar={onQuitar ? () => onQuitar(id) : undefined} />)}
    </div>
  );
}

// Zona para pegar (Ctrl+V), arrastrar o elegir imágenes. Recibe el estado de useImagenesPegadas.
export function ZonaImagenes({ id, imagenes, label = 'Imágenes', ayuda, compacta = false }) {
  const archivo = useRef(null);
  const [encima, setEncima] = useState(false);
  const soltar = (e) => { e.preventDefault(); setEncima(false); imagenes.agregar(e.dataTransfer.files); };
  return (
    <div>
      {label && <span className="form-label d-block" id={`${id}-label`}>{label}</span>}
      <div id={id} tabIndex={0} role="group" aria-labelledby={label ? `${id}-label` : undefined} aria-label={label ? undefined : 'Pegar imágenes'}
        className={`qf-pegar ${encima ? 'is-over' : ''} ${imagenes.error ? 'is-invalid' : ''}`}
        onPaste={imagenes.onPaste}
        onDragOver={(e) => { e.preventDefault(); setEncima(true); }} onDragLeave={() => setEncima(false)} onDrop={soltar}>
        {imagenes.items.length > 0 && (
          <div className="qf-thumbs mb-2">
            {imagenes.items.map((x, i) => (
              <Miniatura key={x.clave} id={x.id} url={x.url} nombre={x.nombre} estado={x.estado} indice={i + 1} onQuitar={() => imagenes.quitar(x.clave)} />
            ))}
          </div>
        )}
        <div className={`d-flex flex-wrap align-items-center gap-2 small text-body-secondary ${compacta ? '' : 'py-1'}`}>
          <i aria-hidden="true" className="bi bi-clipboard-image fs-5 text-primary" />
          <span className="flex-grow-1">{ayuda || 'Pega una captura con Ctrl+V, arrástrala aquí o'}</span>
          <button type="button" className="btn btn-soft btn-sm" onClick={() => archivo.current?.click()}><i aria-hidden="true" className="bi bi-paperclip me-1" />Elegir imagen</button>
          <input ref={archivo} type="file" accept={IMAGEN.tipos.join(',')} multiple hidden data-testid={`${id}-archivo`}
            onChange={(e) => { imagenes.agregar(e.target.files); e.target.value = ''; }} />
        </div>
      </div>
      {imagenes.error && <div className="invalid-feedback d-block">{imagenes.error}</div>}
    </div>
  );
}

