// Ayudas de la importación desde un documento (componentes en components/Importar.jsx).
export const ETIQUETAS_IMPORTACION = {
  titulo: 'Título', historia: 'Historia', criterios: 'Criterios', prioridad: 'Prioridad', version: 'Versión', versionId: 'Versión',
  precondiciones: 'Precondiciones', pasos: 'Pasos', resultadoEsperado: 'Resultado esperado',
  resultado: 'Resultado', fecha: 'Fecha', observaciones: 'Observaciones', evidencia: 'Evidencia', archivo: 'Archivo',
};

const NOMBRE = { historias: ['historia', 'historias'], casos: ['caso', 'casos'], ejecucion: ['ejecución', 'ejecuciones'] };
export const plural = (tipo, n) => `${n} ${NOMBRE[tipo][n === 1 ? 0 : 1]}`;

// Errores del archivo → { campo del formulario: mensaje } (la versión del archivo llena versionId).
export const erroresDeCampo = (errores) => Object.fromEntries(errores.map((e) => [e.campo === 'version' ? 'versionId' : e.campo, e.mensaje]));

export const importados = (tipo, n) => (n === 1 ? `Se importó ${plural(tipo, 1)}.` : `Se importaron ${plural(tipo, n)}.`);

// Solo los campos que trae el archivo (lo demás queda como estaba en el formulario).
export const camposDe = (datos, campos) => Object.fromEntries(campos.filter((k) => datos[k] !== undefined).map((k) => [k, datos[k]]));
