# QAFlow 360 · Frontend

> Intelligent Quality & Governance — La calidad no solo se prueba, se anticipa.

Interfaz web del MVP QAFlow 360: dashboard de indicadores, proyectos e historias de usuario, casos y ejecuciones, defectos, comparación de Excel y trazabilidad.
Proyecto académico, asignatura Ingeniería Web (CUN), 2026.

La API y la documentación del proyecto viven en el repositorio del backend (`QAFlow360-Backend`).

## Stack

| Capa | Tecnología |
| --- | --- |
| UI | React 19 |
| Runtime | Node.js 26 LTS |
| Build | Vite 8 |
| Estilos | Bootstrap 5 (responsive: escritorio, tableta y móvil) |
| Gráficas | Chart.js + react-chartjs-2 |
| Rutas | React Router 7 |
| Hosting | AWS Amplify Hosting (producción) · Nginx en Docker (servidor on-premise de staging) |

## Estructura

```
src/
├── components/   Layout (navbar), ApiStatus
├── pages/        Dashboard, Login, NotFound y vistas por módulo
├── routes/       AppRouter, TenantRoute (/t/{slug}/...) y menú
├── context/      sesión (AuthContext) y proyecto activo = tenant de la URL (ProyectoContext)
├── services/     api.js (cliente HTTP) y servicios por recurso
├── main.jsx      punto de entrada
└── styles.css
public/           archivos estáticos
```

## Roles y permisos (RBAC)

Cada miembro de un proyecto tiene un rol, y cada rol, permisos `modulo:accion` que el backend
sincroniza desde sus endpoints (ADR-006 del backend). El front los recibe con el proyecto
(`misPermisos`) y con ellos arma el menú, las pestañas y los botones (`puede()` en
[ProyectoContext.jsx](src/context/ProyectoContext.jsx)). Si alguien entra por URL a un módulo sin
permiso, ve un aviso. El backend siempre vuelve a validar (403).

- **Roles y permisos** (`/roles`, admin de plataforma): roles del sistema (Admin del proyecto, fijo;
  QA, con permisos editables) y roles globales, con casillas por módulo.
- **Proyecto → Roles**: roles propios del proyecto, para quien tenga `roles:gestionar`. Solo se
  pueden marcar los permisos que uno mismo tiene (tope).
- **Proyecto → Miembros**: el rol de cada miembro, entre los que quien gestiona puede asignar.

## Puesta en marcha

1. Copiar `.env.example` a `.env`.
2. Levantar la app (ver sección Contenedores).

| Script | Uso |
| --- | --- |
| `npm run dev` | Servidor de desarrollo en http://localhost:3000 |
| `npm run build` | Build de producción en `dist/` |
| `npm run preview` | Sirve el build localmente |

## Variables de entorno

| Variable | Ejemplo | Uso |
| --- | --- | --- |
| `VITE_API_URL` | `/api/v1` | URL base de la API. En Amplify: la URL de API Gateway + `/api/v1` |
| `VITE_PROXY_TARGET` | `http://api:8000` | Destino del proxy `/api` de Vite (en Docker, la API por la red `qaflow360-net`) |
| `VITE_USE_POLLING` | `true` | Detección de cambios por sondeo (Docker en Windows) |

Las variables `VITE_*` quedan embebidas en el build y son públicas: nunca poner secretos en ellas.

## Contenedores

Un solo servicio, `web`: Vite con recarga automática sobre `node:26-alpine`, usuario no root, `tini` como PID 1 y HEALTHCHECK. Los servicios pesados (API, base de datos, gateway) viven en el repo del backend.

1. Levantar primero el compose del backend: crea la red `qaflow360-net`, la API y el gateway.
2. En este repo:

```bash
docker compose up --build        # levanta el frontend
docker compose exec web <cmd>    # comandos dentro del contenedor (p. ej. npm test)
docker compose down              # apaga
```

| URL | Qué es |
| --- | --- |
| http://localhost:3000 | Vite directo; su proxy envía `/api` a la API |
| http://localhost:8080 | Gateway Nginx del backend: `/` a este servicio, `/api` a la API |

En la red compartida este servicio se publica con el alias `frontend`. Si cambias `package.json`, reconstruye con `docker compose up --build -V` para renovar `node_modules`.


## Calidad de código y CI

ESLint 10 (flat config, [eslint.config.js](eslint.config.js)): reglas recomendadas, React Hooks (incluye
las del React Compiler) y React Refresh para Vite, más `eqeqeq`, `no-var`, `prefer-const` y sin
variables sin usar. `eslint-plugin-react` aún no es compatible con ESLint 10; ESLint 10 ya reconoce las
variables usadas en JSX.

```bash
docker compose exec web npm run lint        # revisar
docker compose exec web npm run lint:fix    # corregir lo automático
```

[.github/workflows/ci.yml](.github/workflows/ci.yml) corre en cada push y pull request a `develop` y
`main`:

| Job | Qué hace |
| --- | --- |
| Lint y auditoría | `npm run lint` y `npm audit --omit=dev --audit-level=high` |
| Build de producción | `npm run build` y guarda `dist/` como artefacto (7 días) |
| Imágenes Docker | construye la imagen de desarrollo y la de producción (Nginx), y prueba la de producción: SPA, cabeceras de seguridad y 503 sin API |
| Pruebas E2E (Playwright) | levanta front + API + PostgreSQL en memoria + S3Mock, corre los 112 casos y guarda el reporte como artefacto (14 días) |
| Despliegue (CD) | solo en push a `develop` o `main`: llama a [cd.yml](.github/workflows/cd.yml) |

## Pruebas E2E (Playwright)

La carpeta [e2e/](e2e/) tiene la suite de extremo a extremo: 112 casos (seguridad, proyectos e
HU, casos y ejecuciones, defectos, Excel, trazabilidad y Quality Gate, multi-proyecto, roles y permisos (RBAC), imágenes, reprueba y mensajes, importación desde documentos, interfaz (panel, tablero Kanban, Ctrl+K), diseño adaptable y un flujo completo de una HU),
mapeados a los requisitos de la propuesta. El plan, los resultados, los bugs corregidos y las mejoras
propuestas están en [e2e/PLAN-DE-PRUEBAS.md](e2e/PLAN-DE-PRUEBAS.md).

Corre en un entorno aislado (tablas `qaflow-e2e-`, sin puertos publicados) y necesita el repo del Backend
al lado (`../Backend`) o la variable `BACKEND_DIR`:

```bash
docker compose -f e2e/compose.yaml run --rm --build e2e            # toda la suite
docker compose -f e2e/compose.yaml run --rm e2e npx playwright test m04   # un módulo
docker compose -f e2e/compose.yaml down -v                          # apagar y borrar
```


## Despliegue

El [Dockerfile](Dockerfile) tiene tres etapas: `development` (Vite, para local y E2E), `build` y
`production`. Esta última es Nginx sin privilegios (puerto 8080) y sirve el build con:

- las rutas de la SPA;
- caché larga en `/assets`;
- las cabeceras de seguridad (CSP estricta, sin orígenes externos);
- el reenvío de `/api` a `API_UPSTREAM`.

La configuración está en [nginx/](nginx/).

| Rama | Ambiente | Cómo lo publica [cd.yml](.github/workflows/cd.yml) |
| --- | --- | --- |
| `develop` | staging (servidor on-premise) | Imagen `production` `linux/amd64` en Amazon ECR (`sha-<commit>`); el runner del servidor corre `desplegar.sh --web <etiqueta>` |
| `main` | produccion (AWS) | Build estático con `VITE_API_URL=<PROD_API_URL>/api/v1`, subido a una app de Amplify de despliegue manual, con aprobación |

El stack del servidor, los scripts y qué configurar en AWS y en GitHub están en el repo del Backend:
`deploy/README.md` y `deploy/onprem/README.md`.
