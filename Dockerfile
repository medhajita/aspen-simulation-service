# --- Construction ---------------------------------------------------------------------------
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# Adresses publiques utilisées par le navigateur (intégrées au build).
ARG VITE_AUTH_MODE=keycloak
ARG VITE_KEYCLOAK_URL=http://localhost:8180
ARG VITE_KEYCLOAK_REALM=aspen
ARG VITE_KEYCLOAK_CLIENT=aspen-front
ENV VITE_AUTH_MODE=$VITE_AUTH_MODE \
    VITE_KEYCLOAK_URL=$VITE_KEYCLOAK_URL \
    VITE_KEYCLOAK_REALM=$VITE_KEYCLOAK_REALM \
    VITE_KEYCLOAK_CLIENT=$VITE_KEYCLOAK_CLIENT
RUN npm run build

# --- Exécution ------------------------------------------------------------------------------
FROM nginx:1.29-alpine
# Le modèle est rendu au démarrage : ASPEN_API_URL = adresse du backend (relayé sous /api).
ENV ASPEN_API_URL=http://backend:8080
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
