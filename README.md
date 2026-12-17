# ASPEN Security Service (minimal)

Service d'autorisation de développement : `POST /api/v1/authorization/decisions`
(`{permission, scopeType, scopeId}`) avec le JWT Keycloak de l'utilisateur en `Authorization: Bearer`.
Réponse `{"decision":"ALLOW|DENY"}` ; 401 si le jeton est invalide (signature, expiration, émetteur,
audience `security-service`). Les rôles Keycloak sont convertis en permissions dans `application.yml`.

Démarrage : Keycloak local d'abord (voir `ASPEN/docker/keycloak`), puis
`./mvnw spring-boot:run` (port 8190).
