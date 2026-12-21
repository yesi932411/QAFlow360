import { useCallback, useEffect, useState } from 'react';

// Carga asíncrona con estado { data, cargando, error, recargar }.
export function useCarga(fn, deps) {
  const [data, setData] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const recargar = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      setData(await fn());
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { recargar(); }, [recargar]);
  return { data, setData, cargando, error, recargar };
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
