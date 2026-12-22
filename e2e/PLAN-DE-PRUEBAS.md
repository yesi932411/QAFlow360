# QAFlow 360 · Plan y resultados de pruebas E2E

Pruebas de extremo a extremo con **Playwright 1.66** (Chromium) sobre el stack completo: front (Vite),
API (Express), DynamoDB Local en memoria y S3Mock (imágenes), todo en contenedores. Cada escenario crea su propio proyecto
y sus cuentas (correos `*@e2e.qaflow360.test`), así que los casos son independientes y corren en
paralelo. Las tablas usan el prefijo `qaflow-e2e-` y se borran al apagar el stack: **no se toca la base
de desarrollo**.

Los identificadores entre paréntesis remiten a los requisitos de la propuesta
([Backend/docs/propuesta/QAFlow_360_Propuesta.pdf](../../Backend/docs/propuesta/QAFlow_360_Propuesta.pdf)):
RF01–RF08 (funcionales), API01–API10 (servicios), AUT01–AUT04 (automatizaciones) y UI01–UI02 (interfaz).
CLOUD01 (despliegue en AWS) queda fuera de este plan hasta que exista el ambiente.

## Resultado

| Corrida | Casos | Aprobados | Fallidos | Duración |
| --- | --- | --- | --- | --- |
| Final (dos corridas seguidas, 21-dic-2026) | 78 | 78 | 0 | 1,7 min c/u |
| Con el flujo completo FLU-01 (21-dic-2026) | 79 | 79 | 0 | 1,9 min |
| Con RBAC M07 (dos corridas seguidas, 21-dic-2026) | 88 | 88 | 0 | 2,1 min c/u |
| Con las mejoras M08 (dos corridas seguidas, 21-dic-2026) | 95 | 95 | 0 | 2,6 min c/u |

Además: 101/101 pruebas de integración del backend (Jest + Supertest) y lint sin errores en ambos repos.

## Cómo se ejecuta

Desde `Frontend/`, con el repo `Backend/` al lado (o la variable `BACKEND_DIR` apuntando a él):

```bash
docker compose -f e2e/compose.yaml run --rm --build e2e   # levanta el stack y corre toda la suite
docker compose -f e2e/compose.yaml down -v           # apaga y borra los datos
```

Un solo archivo o un solo caso: `... run --rm e2e npx playwright test m04 -g "M04-06"`.
El reporte HTML queda en `e2e/playwright-report/`; las trazas, capturas y videos de los fallos en
`e2e/test-results/`. En CI ([.github/workflows/ci.yml](../.github/workflows/ci.yml)) ambos se suben como
artefacto.

## Escenarios y casos

### M01 · Seguridad y cuentas (RF01, API07, API08, UI01)

| ID | Caso | Resultado |
| --- | --- | --- |
| M01-00 | La API y el admin de plataforma responden (prueba de humo) | ✅ |
| M01-01 | Credenciales válidas: el admin de un solo proyecto entra directo a él | ✅ |
| M01-02 | Contraseña errada: se rechaza con un mensaje visible | ✅ |
| M01-03 | Login vacío o con correo inválido: errores por campo sin llamar a la API | ✅ |
| M01-04 | El botón del ojo muestra y oculta la contraseña | ✅ |
| M01-05 | Sin sesión, una ruta protegida lleva al login y luego **vuelve a la ruta pedida** | ✅ (tras corregir B1) |
| M01-06 | Cerrar sesión borra los tokens y protege las rutas | ✅ |
| M01-07 | El rol QA no administra usuarios: sin menú y `/usuarios` lo devuelve | ✅ |
| M01-08 | El admin crea una cuenta QA sin proyecto y aparece en la lista | ✅ |
| M01-09 | Admin de proyecto sin proyecto y contraseña débil se marcan en el formulario | ✅ |
| M01-10 | Un correo ya registrado muestra el error del servidor (409) | ✅ |
| M01-11 | Una cuenta desactivada no inicia sesión; al reactivarla sí | ✅ |
| M01-12 | La sesión sobrevive a recargar y a un access token vencido (refresh) | ✅ |
| M01-13 | Si la sesión vence (refresh inválido), el login lo explica | ✅ (mejora M2) |

### M02 · Proyectos, versiones e historias de usuario (RF02, RF03, API01–API05, API10, AUT01)

| ID | Caso | Resultado |
| --- | --- | --- |
| M02-01 | El admin crea un proyecto y se muestra su dirección `/t/{slug}` | ✅ |
| M02-02 | Crear un proyecto sin nombre marca el campo | ✅ |
| M02-03 | Dos proyectos con el mismo nombre reciben slugs distintos | ✅ |
| M02-04 | Editar el proyecto persiste tras recargar y el slug no cambia | ✅ |
| M02-05 | El admin elimina un proyecto vacío | ✅ |
| M02-06 | Un proyecto con historias no se elimina: mensaje 409 | ✅ |
| M02-07 | El admin del proyecto crea una versión con fecha objetivo | ✅ |
| M02-08 | HU sin criterios: el auditor reporta el hallazgo AUD01 | ✅ |
| M02-09 | HU con título muy corto: 400, campo marcado y no se crea | ✅ |
| M02-10 | HU bien escrita: sin hallazgos y el QA la marca como revisada | ✅ |
| M02-11 | Un criterio con un término ambiguo genera la advertencia AUD06 | ✅ |
| M02-12 | Una HU con casos no se elimina y el QA no ve el botón de borrar | ✅ |
| M02-13 | Al editar se puede **quitar** la prioridad de una HU y la fecha de una versión | ✅ (tras corregir B4) |

### M03 · Casos de prueba, ejecuciones y evidencias (RF04, API09, UI01)

| ID | Caso | Resultado |
| --- | --- | --- |
| M03-01 | Sin historias, "Nuevo caso" está deshabilitado y se explica por qué | ✅ |
| M03-02 | Crear un caso asociado a una HU con pasos y resultado esperado | ✅ |
| M03-03 | Caso sin título ni resultado esperado: campos marcados | ✅ |
| M03-04 | Una ejecución aprobada queda en el historial con versión, fecha y autor | ✅ |
| M03-05 | Una ejecución fallida ofrece registrar el defecto de inmediato | ✅ |
| M03-06 | Sin versiones no se puede registrar una ejecución (aviso) | ✅ |
| M03-07 | Se agregan evidencias de tipo enlace y texto a una ejecución | ✅ |
| M03-08 | Una evidencia de tipo enlace con URL inválida se rechaza | ✅ |
| M03-09 | Buscar, filtrar por historia y ver la última ejecución de una versión | ✅ |
| M03-10 | Editar un caso persiste los pasos nuevos | ✅ |
| M03-11 | Un caso con ejecuciones no se elimina; el QA no ve el botón | ✅ |

### M04 · Defectos (RF05, AUT03)

| ID | Caso | Resultado |
| --- | --- | --- |
| M04-01 | Registrar un defecto desde la ejecución fallida con severidad y prioridad | ✅ |
| M04-02 | Un defecto sin título no se registra | ✅ |
| M04-03 | Flujo abierto → en progreso → resuelto queda en el historial | ✅ |
| M04-04 | "Solo comentar" agrega una nota sin cambiar el estado | ✅ |
| M04-05 | Cambiar la severidad y la prioridad de un defecto | ✅ |
| M04-06 | La reprueba aprobada cierra sola el defecto resuelto | ✅ |
| M04-07 | Solo se ofrecen las transiciones permitidas (cerrado → solo reabrir) | ✅ |
| M04-08 | Filtrar defectos por estado y severidad | ✅ |
| M04-09 | El enlace con `?id=` abre el detalle del defecto (desde la matriz) | ✅ |
| M04-10 | El detalle muestra el caso, la ejecución y quién lo reportó | ✅ |

### M05 · Validación de Excel (RF06, AUT02)

| ID | Caso | Resultado |
| --- | --- | --- |
| M05-01 | Detecta las claves duplicadas en cada archivo | ✅ |
| M05-02 | Informa los registros que faltan en B y en A | ✅ |
| M05-03 | Muestra cada diferencia por columna con el valor de A y de B | ✅ |
| M05-04 | Dos archivos idénticos dan resultado "Iguales" | ✅ |
| M05-05 | Archivos sin columnas en común: aviso y no se puede comparar | ✅ |
| M05-06 | Un archivo que no es Excel muestra el error del servidor | ✅ |
| M05-07 | Un archivo de más de 2 MB se rechaza antes de enviarlo | ✅ |
| M05-08 | La validación queda en el historial y se puede volver a abrir (resumen) | ✅ |
| M05-09 | Filas sin clave y columnas que solo están en un archivo se informan | ✅ |
| M05-10 | La validación se asocia a un caso de prueba como evidencia | ✅ |

### M06 · Trazabilidad, Quality Gate y tableros (RF07, RF08, AUT03, AUT04)

| ID | Caso | Resultado |
| --- | --- | --- |
| M06-01 | La matriz muestra las HU sin casos con su aviso | ✅ |
| M06-02 | La matriz relaciona HU → caso → última ejecución → defecto | ✅ |
| M06-03 | Una versión sin pruebas queda Pendiente | ✅ |
| M06-04 | Un defecto crítico abierto bloquea la versión | ✅ |
| M06-05 | Un defecto alto abierto deja la versión en "Requiere revisión" | ✅ |
| M06-06 | Cobertura por debajo del 90 % pide revisión | ✅ |
| M06-07 | Todo aprobado y sin defectos: "Candidata a liberar" con la nota de decisión humana | ✅ |
| M06-08 | El tablero del proyecto refleja los datos guardados | ✅ |
| M06-09 | El tablero de plataforma cuenta los proyectos y avisa de los que no tienen admin | ✅ |
| M06-10 | El enlace del Quality Gate abre la matriz filtrada por versión | ✅ |

### TEN · Multi-proyecto y roles de plataforma

| ID | Caso | Resultado |
| --- | --- | --- |
| TEN-01 | Con dos proyectos se elige en `/elegir` y se entra al elegido | ✅ |
| TEN-02 | Sin proyectos se muestra un aviso en lugar de la lista | ✅ |
| TEN-03 | El selector de la barra cambia de proyecto conservando el módulo | ✅ |
| TEN-04 | La URL de un proyecto ajeno muestra un aviso y no sus datos | ✅ |
| TEN-05 | El admin de plataforma no entra a los módulos de calidad: solo gestiona Miembros y Roles | ✅ |
| TEN-06 | El admin de plataforma no puede ser miembro de un proyecto | ✅ |
| TEN-07 | Agregar a alguien sin cuenta pide nombre y contraseña y la crea | ✅ (tras corregir B3) |

### M07 · Roles y permisos (RBAC)

Roles configurables por proyecto con permisos `modulo:accion` que el backend sincroniza desde sus
endpoints al levantar Docker (ADR-006 del backend).

| ID | Caso | Resultado |
| --- | --- | --- |
| RBAC-01 | El admin de plataforma ve el catálogo sincronizado: Admin del proyecto fijo, con todos los permisos y sus endpoints | ✅ |
| RBAC-02 | Crear un rol global con casillas y usarlo como tipo de cuenta al crear un usuario | ✅ |
| RBAC-03 | Un rol con pocos permisos solo ve sus módulos y sus acciones (cambia el estado del defecto, no la severidad) | ✅ |
| RBAC-04 | Entrar por URL a un módulo sin permiso muestra un aviso y la API responde 403 | ✅ |
| RBAC-05 | El líder crea un rol propio del proyecto, lo asigna en Miembros y no existe en otro proyecto | ✅ |
| RBAC-06 | Tope: quien gestiona por delegación no otorga permisos que no tiene ni toca al líder | ✅ |
| RBAC-07 | Un rol en uso no se elimina (409); uno sin uso sí | ✅ |
| RBAC-08 | El QA no ve Roles ni gestiona miembros; los roles del sistema no se editan desde el proyecto | ✅ |
| RBAC-09 | Al editar los permisos del rol QA, un QA puede crear versiones en cualquier proyecto | ✅ |

La sincronización la cubren además las pruebas de integración del backend: no hay endpoints del
tenant sin permiso declarado, un permiso que desaparece se borra de los roles y una segunda corrida
no cambia nada.

### M08 · Mejoras de uso (imágenes, reprueba, mensajes y validación)

Mejoras pedidas tras probar la app a mano:
- mensajes de éxito en cada acción, validación por campo antes de enviar y confirmación propia antes
  de eliminar o cerrar;
- pegar capturas en las evidencias y en el defecto;
- cierre automático del defecto desde una reprueba;
- estado "Pendiente de reprueba" del caso.

| ID | Caso | Resultado |
| --- | --- | --- |
| M08-01 | Pegar una captura (Ctrl+V) al ejecutar un caso fallido. El texto del campo se conserva, la captura pasa sola al formulario del defecto, se pega otra y ambas se ven en el defecto y en el visor | ✅ |
| M08-02 | Agregar una captura a una ejecución ya registrada ("Elegir imagen"). Un archivo que no es imagen se rechaza con su mensaje | ✅ |
| M08-03 | Al resolver el defecto, el caso muestra "Pendiente de reprueba" en la lista, en las cifras y en el detalle; la ejecución fallida no cambia | ✅ |
| M08-04 | Reprueba desde el defecto. Sin resultado, la validación la pide; fallida reabre el defecto con una nota; aprobada (con captura) lo cierra y el caso queda aprobado | ✅ |
| M08-05 | La validación del navegador marca el campo, no envía nada al servidor y quita el mensaje al corregirlo | ✅ |
| M08-06 | Eliminar pide confirmación en un diálogo propio: cancelar no borra, confirmar sí, con mensaje de éxito | ✅ |
| M08-07 | Cerrar un defecto a mano pide confirmación y muestra el mensaje de éxito | ✅ |

Las pruebas de integración del backend cubren además lo siguiente:
- la firma real del archivo: un `.png` falso se rechaza;
- una imagen de otro proyecto o un id inválido se rechaza;
- al borrar una evidencia de imagen se borra el archivo de S3;
- la reprueba solo se permite sobre un defecto resuelto (409);
- `pendienteReprueba` en cada estado del defecto.

### FLU · Flujo completo de una historia de usuario (RF03–RF05, RF07, RF08, AUT01, AUT03, AUT04)

Una sola HU recorrida de punta a punta por la interfaz, con los roles reales (líder del proyecto y QA). La
HU es sobre la propia gestión de defectos:

> **HU · Registrar defecto desde una ejecución fallida** — Como analista QA quiero registrar un defecto desde
> una ejecución fallida para darle seguimiento hasta su cierre.
>
> 1. Dado una ejecución fallida cuando el QA registra el defecto entonces queda abierto con la severidad y la
>    prioridad elegidas.
> 2. Dado un defecto resuelto cuando la reprueba del caso se aprueba entonces el defecto se cierra
>    automáticamente.

| Paso | Quién | Qué se verifica | Resultado |
| --- | --- | --- | --- |
| 1 | Líder | Escribe la HU (prioridad alta, versión v1.0); el auditor dice "cumple todas las reglas" | ✅ |
| 2 | QA | Revisa la HU y la marca como revisada con un comentario | ✅ |
| 3 | QA | La matriz muestra la HU como "Sin casos" | ✅ |
| 4 | QA | Diseña un caso por criterio (CP-1 y CP-2) con sus pasos | ✅ |
| 5 | QA | CP-1 se ejecuta y pasa | ✅ |
| 6 | QA | CP-2 falla y desde la ejecución registra el defecto (severidad y prioridad altas) | ✅ |
| 7 | QA | Quality Gate "Requiere revisión" por el defecto alto abierto; la matriz enlaza el defecto | ✅ |
| 8 | Líder | Lleva el defecto a En progreso y luego a Resuelto, con comentarios en el historial | ✅ |
| 9 | QA | Reprueba de CP-2 aprobada: el defecto se cierra solo | ✅ |
| 10 | QA | Matriz con los dos casos aprobados, defecto cerrado y Quality Gate "Candidata a liberar" | ✅ |
| 11 | Líder | El tablero muestra cobertura y éxito al 100 % y la versión candidata | ✅ |

No encontró bugs. Al primer intento falló una aserción de la prueba, no de la aplicación: la matriz agrupa
los casos de una HU en una celda que abarca varias filas.

### UI02 · Diseño adaptable

Recorre todas las pantallas en escritorio (1440×900), tableta (820×1180) y móvil (390×844) y verifica
que ninguna se desborde horizontalmente. Las capturas quedan como artefacto de CI.

| ID | Caso | Resultado |
| --- | --- | --- |
| UI02-escritorio | Ninguna pantalla se desborda a 1440×900 | ✅ |
| UI02-tableta | Ninguna pantalla se desborda a 820×1180 | ✅ |
| UI02-móvil | Ninguna pantalla se desborda a 390×844 | ✅ |

## Bugs encontrados y corregidos

| # | Bug | Cómo se detectó | Corrección |
| --- | --- | --- | --- |
| B1 | Tras iniciar sesión se perdía el enlace profundo: siempre se iba a `/elegir` o al inicio | M01-05 | `LoginPage` redirige a la ruta pedida (`from.pathname + from.search`) y solo usa `/elegir` si no había una |
| B2 | La búsqueda de Usuarios solo filtraba las páginas ya cargadas (20 cuentas por página) | Revisión pantalla a pantalla | La API acepta `GET /usuarios?q=` (nombre o correo) y la pantalla busca en el servidor con retardo de 300 ms |
| B3 | En Miembros, cualquier error (403, 409…) activaba "crear cuenta" | Revisión pantalla a pantalla; cubierto por TEN-07 | Solo se ofrece crear la cuenta ante un 400 que pide `nombre` o `password`, con un aviso informativo propio |
| B4 | No se podía quitar la prioridad de una HU ni la fecha objetivo de una versión: el campo vacío no se enviaba | M02-13 | El front envía `null` al vaciar el campo; la API acepta `null` y elimina el atributo |
| B5 | "El cierre automático no cierra el defecto" | Prueba manual (proyecto-2) | No era un error del cierre: el defecto estaba resuelto, pero nadie había registrado la reprueba (el caso solo tenía la ejecución fallida) y nada en la pantalla lo indicaba. Ahora el defecto resuelto tiene el botón "Registrar reprueba" y el caso muestra "Pendiente de reprueba" (M08-03, M08-04) |
| B6 | Al resolver el defecto, el caso seguía viéndose solo como "Fallido" | Prueba manual | El caso muestra "Pendiente de reprueba" junto a la ejecución fallida, que se conserva como historial (RF04) |

## Mejoras hechas

| # | Mejora |
| --- | --- |
| M1 | Accesibilidad: los 89 íconos decorativos llevan `aria-hidden="true"` (los lectores de pantalla ya no leen el glifo) y el ícono "Revisada por QA" tiene `role="img"` y nombre accesible |
| M2 | Cuando la sesión vence, el login lo explica ("Tu sesión expiró. Vuelve a ingresar para continuar.") en vez de aparecer sin contexto |
| M3 | Vite acepta hosts adicionales por `VITE_ALLOWED_HOSTS`, lo que permite correr el front dentro de la red de pruebas |
| M4 | RBAC: roles configurables por proyecto con permisos sincronizados desde los endpoints (antes, solo admin del proyecto y QA fijos) |
| M5 | Capturas pegadas (Ctrl+V), arrastradas o adjuntas en la ejecución, en las evidencias, en el defecto y en la reprueba, guardadas en S3 (S3Mock en local) |
| M6 | Mensajes de éxito en todas las acciones; validación por campo en el navegador con los mismos límites que la API; confirmación propia (no la del navegador) antes de eliminar, quitar miembros, desactivar cuentas o cerrar o rechazar defectos |

## Mejoras propuestas (no implementadas)

1. **Filtro por versión en Casos de prueba.** Hoy el selector de versión solo cambia la "última
   ejecución" mostrada; un filtro "sin ejecutar en esta versión" ayudaría a planificar la regresión.
2. **Búsqueda de usuarios indexada.** `?q=` recorre la tabla completa; con miles de cuentas conviene un
   índice (o OpenSearch) en lugar de un Scan.
3. **Historial completo de validaciones de Excel.** Al reabrir una validación solo se ve el resumen; guardar
   el detalle en S3 permitiría revisarlo después.
4. **Exportar la matriz de trazabilidad y el Quality Gate** a Excel o PDF para las actas de liberación.
5. **Paginación del lado del servidor** en Historias, Casos y Defectos cuando un proyecto pase de unos cientos
   de registros.
6. **Notificaciones** al QA cuando un defecto pasa a "resuelto" (lista para reprueba).
7. **Pruebas de accesibilidad automáticas** con `@axe-core/playwright` en cada pantalla.
8. **Pruebas en Firefox y WebKit** además de Chromium.
9. **CLOUD01:** repetir esta suite contra el ambiente de AWS cuando exista (cambiando `BASE_URL` y `API_URL`).
