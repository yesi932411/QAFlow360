# QAFlow 360 · Frontend

> Intelligent Quality & Governance — La calidad no solo se prueba, se anticipa.

Interfaz web del MVP QAFlow 360: dashboard de indicadores, proyectos e historias de usuario, casos y ejecuciones, defectos, comparación de Excel y trazabilidad.
Proyecto académico, asignatura Ingeniería Web (CUN), 2026.

La API y la documentación del proyecto viven en el repositorio del backend (`QAFlow360-Backend`).

## Stack

| Capa | Tecnología |
| --- | --- |
| UI | React 19 |
| Build | Vite 8 |
| Estilos | Bootstrap 5 (responsive: escritorio, tableta y móvil) |
| Gráficas | Chart.js + react-chartjs-2 |
| Rutas | React Router 7 |
| Hosting | AWS Amplify Hosting |

## Estructura

```
src/
├── components/   Layout (navbar), ApiStatus
├── pages/        Dashboard, Login, NotFound y vistas por módulo
├── routes/       AppRouter
├── services/     api.js (cliente HTTP) y servicios por recurso
├── main.jsx      punto de entrada
└── styles.css
public/           archivos estáticos
```

## Puesta en marcha

1. Copiar `.env.example` a `.env`.
2. Levantar la app (ver sección Contenedores).

| Script | Uso |
| --- | --- |
| `npm run dev` | Servidor de desarrollo en http://localhost:5173 |
| `npm run build` | Build de producción en `dist/` |
| `npm run preview` | Sirve el build localmente |

## Variables de entorno

| Variable | Ejemplo | Uso |
| --- | --- | --- |
| `VITE_API_URL` | `/api/v1` | URL base de la API. En Amplify: la URL de API Gateway + `/api/v1` |
| `VITE_PROXY_TARGET` | `http://localhost:3000` | Destino del proxy `/api` en `npm run dev` |
| `VITE_USE_POLLING` | `true` | Detección de cambios por sondeo (Docker en Windows) |
| `VITE_HMR_CLIENT_PORT` | `8080` | Puerto HMR cuando se sirve detrás de un reverse proxy |

Las variables `VITE_*` quedan embebidas en el build y son públicas: nunca poner secretos en ellas.

## Contenedores

Pendiente: Dockerfile y `compose.yaml`.

## Despliegue

Amplify Hosting conectado a este repositorio: comando `npm run build`, salida `dist/`, y `VITE_API_URL` configurada en las variables del entorno de Amplify.
