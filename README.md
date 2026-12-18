# aspen-accelerated_simulated_project_for_engineering

## Frontend — React + TypeScript + Vite

This project contains the frontend implementation for the Aspen Accelerated Simulated Project for Engineering.

The frontend is built with:
- React
- TypeScript
- Vite

## Development

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

## Docker et CI

- `docker build -t aspen-front .` construit l'image nginx. Adresses du navigateur au build : `--build-arg VITE_KEYCLOAK_URL=...`. Au démarrage, `ASPEN_API_URL` désigne le backend (relayé sous `/api`, défaut `http://backend:8080`).
- GitHub Actions : `ci.yml` (lint, build, gitleaks, image) à chaque push et pull request ; `publish.yml` publie l'image sur ghcr.io à la fusion sur `main`, seulement si la CI est verte.
