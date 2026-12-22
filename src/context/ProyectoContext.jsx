import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useMatch, useNavigate } from 'react-router-dom';
import { useAuth } from './AuthContext.jsx';
import { useCarga } from '../hooks.js';
import { proyectos as proyectosApi, versiones as versionesApi } from '../services/qaflow.service.js';

// Proyecto activo = tenant de la URL (/t/{slug}/...). Fuera de un tenant (p. ej. /proyectos)
// se recuerda el último visitado para el selector y los enlaces del menú.
// El backend vuelve a validar la pertenencia en cada solicitud.
const ProyectoContext = createContext(null);
const KEY = 'qaflow360.proyectoActivo';
const SIN_VERSIONES = [];
const SIN_PERMISOS = [];

export function ProyectoProvider({ children }) {
  const { usuario } = useAuth();
  const navigate = useNavigate();
  const match = useMatch('/t/:slug/*');
  const slugUrl = match?.params.slug;
  const resto = match?.params['*'] || '';
  const [lista, setLista] = useState([]);
  const [ultimo, setUltimo] = useState(() => localStorage.getItem(KEY));
  const [cargando, setCargando] = useState(true);

  // El proveedor solo existe con sesión iniciada (va dentro de ProtectedRoute).
  const recargar = useCallback(async () => {
    try {
      setLista(await proyectosApi.list());
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => { recargar(); }, [recargar, usuario?.id]);

  // En un tenant manda la URL; si el slug no está en la lista, no hay proyecto activo (la ruta
  // muestra el aviso). Fuera de un tenant: el último visitado o el primero.
  const activo = slugUrl
    ? lista.find((p) => p.slug === slugUrl) || null
    : lista.find((p) => p.slug === ultimo) || lista[0] || null;
  const slug = activo?.slug || null;
  // Último proyecto visitado, si sigue siendo del usuario (para entrar directo desde /).
  const recordado = lista.some((p) => p.slug === ultimo) ? ultimo : null;
  const esAdmin = usuario?.rol === 'admin';

  // Recordar el último tenant visitado: estado derivado de la URL (se ajusta en el render,
  // patrón recomendado por React) y copia en localStorage (sistema externo, en un efecto).
  if (slugUrl && activo && ultimo !== slugUrl) setUltimo(slugUrl);
  useEffect(() => { if (ultimo) localStorage.setItem(KEY, ultimo); }, [ultimo]);

  // Versiones del proyecto activo, guardadas junto al slug al que pertenecen: al cambiar de
  // proyecto no se muestran las del anterior mientras llegan las nuevas. El admin de plataforma
  // no participa en los proyectos: no las pide.
  const { data: versionesDe, recargar: recargarVersiones } = useCarga(
    () => (slug && !esAdmin ? versionesApi.list(slug).then((items) => ({ slug, items })) : Promise.resolve(null)),
    [slug, esAdmin],
  );
  const versiones = slug && versionesDe?.slug === slug ? versionesDe.items : SIN_VERSIONES;

  // Ruta dentro del tenant activo: ruta('/casos') → /t/proyecto-1/casos
  const ruta = useCallback((path = '', s = slug) => (s ? `/t/${s}${path}` : '/proyectos'), [slug]);

  // Cambiar de proyecto conserva el módulo (casos, defectos...) pero no los filtros ni ids,
  // que pertenecen al proyecto anterior.
  const seleccionar = useCallback((nuevo) => {
    localStorage.setItem(KEY, nuevo);
    setUltimo(nuevo);
    const modulo = slugUrl ? resto.split('/')[0] : '';
    navigate(`/t/${nuevo}${modulo ? `/${modulo}` : ''}`);
  }, [navigate, slugUrl, resto]);

  // RBAC: permisos "modulo:accion" del usuario en el proyecto activo (el backend los vuelve a exigir).
  const permisos = activo?.misPermisos || SIN_PERMISOS;
  // puede('casos:crear') o puede(['casos:ver', 'defectos:ver']) (basta uno).
  const puede = useCallback((p) => (Array.isArray(p) ? p : [p]).some((x) => permisos.includes(x)), [permisos]);

  const value = useMemo(() => ({
    proyectos: lista,
    activo,
    slug,
    recordado,
    enTenant: Boolean(slugUrl),
    versiones,
    cargando,
    permisos,
    puede,
    // Gobierno del proyecto (sus datos): quien tenga proyecto:editar (incluye al admin de plataforma).
    puedeGestionar: Boolean(activo && puede('proyecto:editar')),
    ruta,
    seleccionar,
    recargar,
    recargarVersiones,
  }), [lista, activo, slug, recordado, slugUrl, versiones, cargando, permisos, puede, ruta, seleccionar, recargar, recargarVersiones]);

  return <ProyectoContext.Provider value={value}>{children}</ProyectoContext.Provider>;
}

export const useProyecto = () => useContext(ProyectoContext);
