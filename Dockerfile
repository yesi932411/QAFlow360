# syntax=docker/dockerfile:1
#
# QAFlow 360 · Frontend
# Dockerfile multi-etapa:
#   development → Vite con recarga automática para trabajar en local (compose.yaml, pruebas E2E)
#   build       → compila el sitio estático (npm run build)
#   production  → Nginx sin privilegios que sirve el build y reenvía /api a la API (servidor on-premise).
#                 En AWS el frontend no usa Docker: Amplify publica el mismo build estático.
#
#   docker build --target development -t qaflow360-frontend:dev .
#   docker build --target production --platform linux/amd64 -t qaflow360-frontend:prod .

# Línea 26 LTS: cada rebuild trae el último parche de seguridad de Node 26.
ARG NODE_VERSION=26

# ---------- development ----------
FROM node:${NODE_VERSION}-alpine AS development

# tini como PID 1: reenvía SIGTERM/SIGINT a Vite (apagado limpio) y recoge procesos zombi.
# /app se crea y se entrega al usuario node antes de WORKDIR (WORKDIR la crearía con dueño root).
RUN apk add --no-cache tini \
    && mkdir -p /app \
    && chown node:node /app

WORKDIR /app

# Usuario sin privilegios (incluido en la imagen oficial, uid 1000).
USER node

ENV NODE_ENV=development \
    PORT=3000

COPY --chown=node:node package.json package-lock.json ./
RUN npm ci --no-fund --no-audit && npm cache clean --force

COPY --chown=node:node . .

EXPOSE 3000

# Docker marca el contenedor healthy/unhealthy consultando el servidor de Vite.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD wget -q -O /dev/null "http://127.0.0.1:${PORT}/" || exit 1

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["npm", "run", "dev"]

# ---------- build: sitio estático ----------
FROM node:${NODE_VERSION}-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-fund --no-audit
COPY . .
# Queda embebida en el JavaScript y es pública: nunca un secreto. /api/v1 = mismo origen (Nginx reenvía).
ARG VITE_API_URL=/api/v1
ENV VITE_API_URL=${VITE_API_URL}
RUN npm run build

# ---------- production: Nginx sin privilegios (uid 101, puerto 8080) ----------
FROM nginxinc/nginx-unprivileged:1.30-alpine AS production

# Al arrancar, la imagen reemplaza ${API_UPSTREAM} en las plantillas (templates → conf.d).
ENV API_UPSTREAM=http://api:8000
COPY nginx/templates/ /etc/nginx/templates/
COPY nginx/snippets/ /etc/nginx/snippets/
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
