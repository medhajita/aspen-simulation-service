# --- Construction ---------------------------------------------------------------------------
# Les tests ne sont pas relancés ici : l'image n'est publiée qu'après une CI verte sur main.
FROM eclipse-temurin:25-jdk AS build
WORKDIR /workspace

COPY .mvn/ .mvn/
COPY mvnw pom.xml ./
RUN --mount=type=cache,target=/root/.m2 ./mvnw -B -ntp dependency:go-offline

COPY src/ src/
RUN --mount=type=cache,target=/root/.m2 ./mvnw -B -ntp package -DskipTests \
    && java -Djarmode=tools -jar target/aspen-simulation-service-*.jar \
       extract --layers --launcher --destination extracted

# --- Exécution ------------------------------------------------------------------------------
FROM eclipse-temurin:25-jre
WORKDIR /app

RUN groupadd --system aspen && useradd --system --gid aspen --no-create-home aspen

# Couches Spring Boot : les dépendances changent moins souvent que le code.
COPY --from=build /workspace/extracted/dependencies/ ./
COPY --from=build /workspace/extracted/spring-boot-loader/ ./
COPY --from=build /workspace/extracted/snapshot-dependencies/ ./
COPY --from=build /workspace/extracted/application/ ./

USER aspen
EXPOSE 8080

# Identifiants fournis uniquement par variables d'environnement (voir .env.example).
ENTRYPOINT ["java", "org.springframework.boot.loader.launch.JarLauncher"]
