import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useProyecto } from '../context/ProyectoContext.jsx';
import { navPara } from '../routes/navigation.js';
import { casos, defectos, historias } from '../services/qaflow.service.js';

// Sin tildes ni mayúsculas, para que "regresion" encuentre "Regresión".
const normal = (t) => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const MAX_POR_GRUPO = 6;

// Búsqueda rápida (Ctrl+K / ⌘K): historias, casos y defectos del proyecto activo, los módulos
// y las acciones de crear. Flechas para moverse, Enter para abrir, Esc para cerrar.
export default function Buscador() {
  const { esAdmin } = useAuth();
  const { activo, ruta, puede } = useProyecto();
  const navigate = useNavigate();
  const [abierto, setAbierto] = useState(false);
  const [apertura, setApertura] = useState(0); // cada apertura vuelve a traer los datos
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const [cargados, setCargados] = useState({ slug: null, apertura: -1, hu: [], casos: [], defectos: [] });
  const entrada = useRef(null);
  const slug = activo?.slug;

  useEffect(() => {
    const tecla = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setAbierto((a) => { if (!a) setApertura((n) => n + 1); return !a; }); }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);

  // Al abrir se traen los datos del proyecto (lo que el rol puede ver).
  useEffect(() => {
    if (!abierto || !slug || esAdmin) return undefined;
    let vigente = true;
    const vacio = Promise.resolve([]);
    Promise.allSettled([
      historias.list(slug),
      puede('casos:ver') ? casos.list(slug) : vacio,
      puede('defectos:ver') ? defectos.list(slug) : vacio,
    ]).then(([h, c, d]) => {
      if (!vigente) return;
      const v = (r) => (r.status === 'fulfilled' ? r.value : []);
      setCargados({ slug, apertura, hu: v(h), casos: v(c), defectos: v(d) });
    });
    return () => { vigente = false; };
  }, [abierto, apertura, slug, esAdmin, puede]);
  const datos = useMemo(() => (cargados.slug === slug ? cargados : { hu: [], casos: [], defectos: [] }), [cargados, slug]);
  const cargando = Boolean(slug) && !esAdmin && cargados.apertura !== apertura;

  const cerrar = () => { setAbierto(false); setQ(''); setSel(0); };

  const resultados = useMemo(() => {
    const t = normal(q.trim());
    const coincide = (...campos) => !t || campos.some((c) => normal(c).includes(t));
    const tenant = Boolean(slug) && !esAdmin;
    const acciones = [
      tenant && puede('historias:crear') && { id: 'a-hu', grupo: 'Acciones', icono: 'bi-plus-lg', texto: 'Nueva historia de usuario', ir: () => navigate(ruta('/proyecto'), { state: { crear: 'historia' } }) },
      tenant && puede('casos:crear') && { id: 'a-caso', grupo: 'Acciones', icono: 'bi-plus-lg', texto: 'Nuevo caso de prueba', ir: () => navigate(ruta('/casos'), { state: { crear: 'caso' } }) },
    ].filter(Boolean).filter((a) => coincide(a.texto));
    const modulos = navPara(esAdmin, puede).flatMap((s) => s.items)
      .filter((i) => coincide(i.label, 'ir a'))
      .map((i) => ({ id: `m-${i.label}`, grupo: 'Ir a', icono: i.icon, texto: i.label, ir: () => navigate(i.tenant ? ruta(i.to) : i.to) }));
    if (!t) return [...acciones, ...modulos];
    const de = (lista, grupo, icono, a) => lista.filter((x) => coincide(x.codigo, x.titulo)).slice(0, MAX_POR_GRUPO)
      .map((x) => ({ id: `${grupo}-${x.id}`, grupo, icono, codigo: x.codigo, texto: x.titulo, ir: () => navigate(a(x)) }));
    return [
      ...de(datos.hu, 'Historias', 'bi-journal-text', (x) => ruta(`/proyecto?hu=${x.codigo}`)),
      ...de(datos.casos, 'Casos', 'bi-check2-square', (x) => ruta(`/casos/${x.codigo}`)),
      ...de(datos.defectos, 'Defectos', 'bi-bug-fill', (x) => ruta(`/defectos/${x.codigo}`)),
      ...acciones,
      ...modulos,
    ];
  }, [q, datos, slug, esAdmin, puede, ruta, navigate]);

  const elegido = Math.min(sel, Math.max(resultados.length - 1, 0));
  const ejecutar = (r) => { cerrar(); r.ir(); };
  const teclas = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel((elegido + 1) % Math.max(resultados.length, 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((elegido - 1 + resultados.length) % Math.max(resultados.length, 1)); }
    else if (e.key === 'Enter' && resultados[elegido]) { e.preventDefault(); ejecutar(resultados[elegido]); }
    else if (e.key === 'Escape') { e.preventDefault(); cerrar(); }
  };
  useEffect(() => { document.getElementById(`qf-bus-${elegido}`)?.scrollIntoView({ block: 'nearest' }); }, [elegido]);

  return (
    <>
      <button type="button" className="qf-buscar" onClick={() => { setApertura((n) => n + 1); setAbierto(true); }} aria-label="Buscar (Ctrl+K)" aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K">
        <i aria-hidden="true" className="bi bi-search" />
        <span className="qf-buscar-texto">{slug && !esAdmin ? 'Buscar historias, casos, defectos…' : 'Ir a…'}</span>
        <kbd className="qf-buscar-kbd">Ctrl K</kbd>
      </button>
      {abierto && createPortal(
        <div className="qf-paleta-fondo" onMouseDown={(e) => { if (e.target === e.currentTarget) cerrar(); }}>
          <div className="qf-paleta" role="dialog" aria-modal="true" aria-label="Búsqueda rápida">
            <div className="qf-paleta-entrada">
              <i aria-hidden="true" className="bi bi-search" />
              <input ref={entrada} autoFocus value={q} onChange={(e) => { setQ(e.target.value); setSel(0); }} onKeyDown={teclas}
                placeholder={slug && !esAdmin ? `Buscar en ${activo.nombre}…` : 'Buscar un módulo…'} aria-label="Buscar"
                role="combobox" aria-expanded="true" aria-controls="qf-paleta-lista" aria-autocomplete="list"
                aria-activedescendant={resultados.length ? `qf-bus-${elegido}` : undefined} />
              <kbd>Esc</kbd>
            </div>
            <ul id="qf-paleta-lista" className="qf-paleta-lista" role="listbox" aria-label="Resultados">
              {resultados.map((r, i) => (
                <li key={r.id} role="presentation">
                  {(i === 0 || resultados[i - 1].grupo !== r.grupo) && <div className="qf-paleta-grupo" aria-hidden="true">{r.grupo}</div>}
                  <div id={`qf-bus-${i}`} role="option" aria-selected={i === elegido} className={`qf-paleta-item ${i === elegido ? 'is-activo' : ''}`}
                    onMouseMove={() => setSel(i)} onClick={() => ejecutar(r)}>
                    <i aria-hidden="true" className={`bi ${r.icono}`} />
                    {r.codigo && <span className="qf-mono small text-body-secondary">{r.codigo}</span>}
                    <span className="text-truncate">{r.texto}</span>
                  </div>
                </li>
              ))}
            </ul>
            {!resultados.length && (
              <div className="qf-paleta-vacia" role="status">{cargando ? 'Buscando…' : `Nada coincide con "${q.trim()}".`}</div>
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
