import { useCallback, useEffect, useRef, useState } from 'react';

// Carga asíncrona con estado { data, cargando, error, recargar }.
// - El estado solo cambia cuando llega la respuesta (sin setState síncrono en el efecto).
// - Si cambian las dependencias mientras hay una carga en curso, gana la última: una respuesta
//   vieja nunca pisa a una nueva.
// - recargar() se puede esperar (await) para encadenar avisos tras guardar.
export function useCarga(fn, deps) {
  const [estado, setEstado] = useState({ data: null, cargando: true, error: '' });
  const ultima = useRef(0);
  // Hook genérico: las dependencias las define quien lo usa (igual que useEffect).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const pedir = useCallback(fn, deps);
  const recargar = useCallback(async () => {
    const id = ++ultima.current;
    try {
      const data = await pedir();
      if (id === ultima.current) setEstado({ data, cargando: false, error: '' });
    } catch (err) {
      if (id === ultima.current) setEstado((e) => ({ ...e, cargando: false, error: err.message }));
    }
  }, [pedir]);
  useEffect(() => { recargar(); }, [recargar]);
  const setData = useCallback((valor) => setEstado((e) => ({
    ...e, data: typeof valor === 'function' ? valor(e.data) : valor,
  })), []);
  return { ...estado, setData, recargar };
}

// Estado de un formulario enviado al backend: errores por campo + mensaje general.
export function useEnvio() {
  const [errores, setErrores] = useState({});
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const enviar = async (fn) => {
    setErrores({});
    setError('');
    setEnviando(true);
    try {
      return await fn();
    } catch (err) {
      setErrores(err.fieldErrors?.() || {});
      setError(err.status === 400 && err.details?.length ? 'Revisa los campos marcados.' : err.message);
      return undefined;
    } finally {
      setEnviando(false);
    }
  };
  return { errores, error, enviando, enviar, setErrores, setError };
}
