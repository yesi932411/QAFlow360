# Casos de prueba · plantilla de importación de QAFlow 360

> Cada caso empieza con una línea «## Caso: título» y debajo van sus campos, uno por línea.
> La historia de usuario a la que pertenecen se elige en el formulario, antes de cargar el archivo.
> Prioridad: alta, media o baja (si falta, queda media). Precondiciones: texto libre.
> Pasos: un número (1.) o una viñeta (-) por paso. Para indicar los datos del paso,
> sepáralos de la acción con « | », por ejemplo «Escribir el correo | ana@ejemplo.com».
> Obligatorios: título, al menos un paso y el resultado esperado.
> Las líneas que empiezan con «>» son comentarios y se ignoran.

## Caso: Registrar un defecto con severidad alta
Prioridad: alta
Precondiciones: El caso tiene una ejecución fallida.
Pasos:
1. Abrir la ejecución fallida
2. Pulsar «Registrar defecto»
3. Elegir la severidad | alta
4. Pulsar «Registrar defecto» en el formulario
Resultado esperado: Se crea el defecto DEF-n en estado Abierto, ligado a la ejecución.

## Caso: Validar los campos obligatorios del defecto
Prioridad: media
Pasos:
1. Abrir el formulario de defecto
2. Pulsar «Registrar defecto» sin escribir el título
Resultado esperado: El formulario marca el título como obligatorio y no registra nada.
