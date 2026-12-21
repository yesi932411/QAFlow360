# syntax=docker/dockerfile:1
#
# QAFlow 360 · Frontend — entorno de desarrollo (Vite con recarga automática).
# En producción el frontend lo compila y publica AWS Amplify desde GitHub, sin Docker.
#
#   docker build -t qaflow360-frontend:dev .

# Línea 26 LTS: cada rebuild trae el último parche de seguridad de Node 26.
ARG NODE_VERSION=26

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
