# Historias de usuario · plantilla de importación de QAFlow 360

> Cada historia empieza con una línea «## HU: título» y debajo van sus campos, uno por línea.
> Historia: el texto «Como… quiero… para…». Puede ocupar varias líneas.
> Prioridad: alta, media o baja. Versión: el nombre de una versión del proyecto, como v1.0.
> Criterios: una viñeta (-) o un número (1.) por criterio.
> Solo el título es obligatorio. Las líneas que empiezan con «>» son comentarios y se ignoran.
> Borra los ejemplos y escribe tus historias. También sirve guardarlo como .txt o exportarlo a PDF.

## HU: Registrar un defecto desde una ejecución fallida
Historia: Como QA quiero registrar un defecto desde la ejecución fallida
para no perder el hallazgo ni la evidencia.
Prioridad: alta
Versión: v1.0
Criterios:
- Dado un caso con una ejecución fallida, cuando registro el defecto, entonces queda ligado a esa ejecución.
- El defecto nace en estado Abierto.

## HU: Consultar el tablero del proyecto
Historia: Como líder quiero ver la cobertura, el avance y el éxito para decidir si libero la versión.
Prioridad: media
Criterios:
- Muestra los tres indicadores por versión.
- Muestra los defectos abiertos por severidad.
