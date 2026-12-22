import { useCallback, useEffect, useRef, useState } from 'react';
import { useProyecto } from './context/ProyectoContext.jsx';
import { imagenes as imagenesApi } from './services/qaflow.service.js';
import { IMAGEN } from './services/validation.js';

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
  // Validación del navegador antes de enviar: marca los campos y devuelve si se puede seguir.
  const revisar = (nuevos) => {
    const hay = Object.keys(nuevos).length > 0;
    setErrores(nuevos);
    setError(hay ? 'Revisa los campos marcados.' : '');
    return !hay;
  };
  // Al corregir un campo se quita su mensaje.
  const limpiar = (campo) => setErrores((e) => {
    if (!e[campo]) return e;
    const { [campo]: _quitado, ...resto } = e;
    return resto;
  });
  return { errores, error, enviando, enviar, setErrores, setError, revisar, limpiar };
}

const MB = Math.round(IMAGEN.maxBytes / 1024 / 1024);
// Las capturas pegadas llegan como "image.png": se les pone un nombre con la fecha.
const nombreDe = (archivo) => (archivo.name && archivo.name !== 'image.png'
  ? archivo.name
  : `captura-${new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')}.${(archivo.type.split('/')[1] || 'png').replace('jpeg', 'jpg')}`);

// Estado de las imágenes de un formulario: se suben al pegarlas y el formulario envía sus ids.
// onSubida(imagen) permite guardar cada imagen apenas sube (p. ej. como evidencia suelta).
export function useImagenesPegadas({ iniciales = [], onSubida } = {}) {
  const { slug } = useProyecto();
  const [items, setItems] = useState(() => iniciales.map((id) => ({ clave: id, id, estado: 'lista', nombre: 'Imagen' })));
  const [error, setError] = useState('');
  const siguiente = useRef(0);
  const cambiar = (clave, cambios) => setItems((l) => l.map((x) => (x.clave === clave ? { ...x, ...cambios } : x)));

  const agregar = (archivos) => {
    setError('');
    const lista = [...archivos];
    const imagenes = lista.filter((a) => IMAGEN.tipos.includes(a.type));
    if (imagenes.length < lista.length) setError('Solo se aceptan imágenes PNG, JPG, GIF o WEBP.');
    const grandes = imagenes.filter((a) => a.size > IMAGEN.maxBytes);
    if (grandes.length) setError(`Cada imagen puede pesar máximo ${MB} MB.`);
    let validas = imagenes.filter((a) => a.size <= IMAGEN.maxBytes);
    const libres = IMAGEN.maxPorRegistro - items.filter((x) => x.estado !== 'error').length;
    if (validas.length > libres) { setError(`Máximo ${IMAGEN.maxPorRegistro} imágenes por registro.`); validas = validas.slice(0, Math.max(libres, 0)); }
    validas.forEach((archivo) => {
      const clave = `n${++siguiente.current}`;
      const nombre = nombreDe(archivo);
      const url = URL.createObjectURL(archivo);
      setItems((l) => [...l, { clave, url, nombre, estado: 'subiendo' }]);
      imagenesApi.subir(slug, archivo, nombre)
        .then(async (img) => {
          if (onSubida) { await onSubida(img); setItems((l) => l.filter((x) => x.clave !== clave)); URL.revokeObjectURL(url); return; }
          cambiar(clave, { id: img.id, estado: 'lista' });
        })
        .catch((err) => { cambiar(clave, { estado: 'error' }); setError(err.fieldErrors?.().imagen || err.message); });
    });
  };
  const quitar = (clave) => setItems((l) => {
    const item = l.find((x) => x.clave === clave);
    if (item?.url) URL.revokeObjectURL(item.url);
    return l.filter((x) => x.clave !== clave);
  });
  // Pegar en cualquier campo del formulario: si trae imágenes se adjuntan; el texto se pega normal.
  const onPaste = (e) => {
    const archivos = [...(e.clipboardData?.files || [])];
    if (!archivos.length) return;
    e.preventDefault();
    agregar(archivos);
  };
  const limpiar = () => { items.forEach((x) => x.url && URL.revokeObjectURL(x.url)); setItems([]); setError(''); };

  return {
    items, error, setError, agregar, quitar, onPaste, limpiar,
    ids: items.filter((x) => x.estado === 'lista' && x.id).map((x) => x.id),
    subiendo: items.some((x) => x.estado === 'subiendo'),
  };
}

