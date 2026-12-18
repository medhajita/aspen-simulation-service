# ASPEN Security Service (minimal)

Service d'autorisation de développement : `POST /api/v1/authorization/decisions`
(`{permission, scopeType, scopeId}`) avec le JWT Keycloak de l'utilisateur en `Authorization: Bearer`.
Réponse `{"decision":"ALLOW|DENY"}` ; 401 si le jeton est invalide (signature, expiration, émetteur,
audience `security-service`). Les rôles Keycloak sont convertis en permissions dans `application.yml`.

Démarrage : Keycloak local d'abord (voir `ASPEN/docker/keycloak`), puis
`./mvnw spring-boot:run` (port 8190).

## Annuaire de la classe

`GET /api/v1/organizations/{classe}/members` liste les étudiants (réservé à `class.read`).
Il lit Keycloak avec le client `security-annuaire` (droit `view-users` seulement). Créer le
client et le secret : `ASPEN/docker/keycloak/creer-client-annuaire.ps1` (écrit `.env`, ignoré par Git).

## Docker et CI

- `docker build -t aspen-security-service .` construit l'image (port 8190, configuration par variables d'environnement, voir `.env.example`).
- GitHub Actions : `ci.yml` (tests, gitleaks, construction de l'image) à chaque push et pull request ; `publish.yml` publie l'image sur ghcr.io à la fusion sur `main`, seulement si la CI est verte. Le déploiement reste manuel.
