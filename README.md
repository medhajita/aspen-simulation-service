# ASPEN : service de simulation

Backend du service de simulation d'ASPEN (apprentissage de la gestion de projet par une
simulation jour par jour). La référence du projet est [`CLAUDE.md`](CLAUDE.md).

## Stack

Java 25, Spring Boot 4.2, Maven (wrapper fourni), Spring Data JDBC, Flyway, PostgreSQL,
MongoDB, springdoc OpenAPI. Tests : JUnit, Testcontainers, ArchUnit.

## Prérequis

- JDK 25
- Docker (pour les tests d'intégration Testcontainers)

## Commandes

```bash
./mvnw spotless:apply                  # formater le code
./mvnw test                            # tests unitaires et ArchUnit
./mvnw test -Dgroups=architecture      # tests ArchUnit seuls
./mvnw verify                          # tous les tests, dont l'intégration (Docker requis)
```

## Lancer en local

```bash
cp .env.example .env                   # puis remplir avec vos identifiants de dev
set -a && . ./.env && set +a
./mvnw spring-boot:run
```

Documentation de l'API : <http://localhost:8080/swagger-ui.html>.

## Modules

Package racine `fr.ece.simulation` : `scenario`, `simulation`, `engine` (Java pur, sans
Spring), `decision`, `ai`, `projection`, `security`, `shared`. Les règles entre modules sont
vérifiées par `ArchitectureTest`.

## CI/CD

- `ci.yml` (chaque push et pull request) : Spotless, compilation, tests unitaires, ArchUnit,
  tests d'intégration, gitleaks, construction de l'image Docker.
- `publish.yml` : publication de l'image sur `ghcr.io` après une CI verte sur `main`.
