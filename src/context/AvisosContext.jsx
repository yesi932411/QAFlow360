import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Modal } from '../components/ui.jsx';

// Mensajes de las acciones:
//  - exito(texto, accion?): confirmación breve abajo a la derecha que se oculta sola. accion =
//    { label, to } agrega un enlace para ir a lo que se creó o cambió (p. ej. "Ver DEF-3").
//  - confirmar({...}): diálogo propio antes de eliminar o de acciones que no se deshacen.
//    Devuelve una promesa con true (confirmó) o false (canceló).
const AvisosContext = createContext(null);
const DURACION_MS = 5000;

function Confirmacion({ titulo, mensaje, confirmar = 'Confirmar', peligro = true, onResponder }) {
  return (
    <Modal title={titulo} icon={peligro ? 'bi-exclamation-triangle-fill' : 'bi-question-circle-fill'} accent={peligro ? '#dc3c3d' : '#6c5ce7'}
      onClose={() => onResponder(false)}
      footer={<>
        <button type="button" className="btn btn-ghost" onClick={() => onResponder(false)}>Cancelar</button>
        <button type="button" className={`btn ${peligro ? 'btn-danger' : 'btn-primary'} qf-confirmar`} onClick={() => onResponder(true)} autoFocus>{confirmar}</button>
      </>}>
      <p className="mb-0">{mensaje}</p>
    </Modal>
  );
}

export function AvisosProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [pregunta, setPregunta] = useState(null);
  const siguiente = useRef(0);

  const cerrar = useCallback((id) => setToasts((l) => l.filter((x) => x.id !== id)), []);
  const exito = useCallback((texto, accion) => {
    if (!texto) return;
    const id = ++siguiente.current;
    // El más reciente queda primero.
    setToasts((l) => [{ id, texto, accion }, ...l].slice(0, 4));
    setTimeout(() => cerrar(id), DURACION_MS);
  }, [cerrar]);
  const confirmar = useCallback((opciones) => new Promise((resolver) => {
    setPregunta({ ...opciones, resolver });
  }), []);
  const responder = (si) => { pregunta?.resolver(si); setPregunta(null); };

  const valor = useMemo(() => ({ exito, confirmar }), [exito, confirmar]);
  return (
    <AvisosContext.Provider value={valor}>
      {children}
      {pregunta && <Confirmacion {...pregunta} onResponder={responder} />}
      {createPortal(
        <div className="qf-toasts" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className="alert alert-success d-flex align-items-center gap-2 py-2 mb-0 shadow qf-fade" role="status">
              <i aria-hidden="true" className="bi bi-check-circle-fill" />
              <div className="flex-grow-1">
                {t.texto}
                {t.accion && <> <Link to={t.accion.to} className="alert-link text-nowrap" onClick={() => cerrar(t.id)}>{t.accion.label}</Link></>}
              </div>
              <button type="button" className="btn-close btn-sm" onClick={() => cerrar(t.id)} aria-label="Cerrar mensaje" />
            </div>
          ))}
        </div>,
        document.body,
      )}
    </AvisosContext.Provider>
  );
}

export const useAvisos = () => useContext(AvisosContext);
