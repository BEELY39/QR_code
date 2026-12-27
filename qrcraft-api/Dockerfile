# Stage 1 : compilation Maven avec JDK 21 (wrapper du projet)
FROM eclipse-temurin:21-jdk-alpine AS build
WORKDIR /workspace

# Plafonne la RAM Maven pendant le docker build sur un VPS 4 Go (évite les pics mémoire)
ENV MAVEN_OPTS="-Xmx384m -XX:+UseSerialGC"

COPY mvnw pom.xml ./
COPY .mvn .mvn
RUN sed -i 's/\r$//' mvnw && chmod +x mvnw
RUN ./mvnw -B dependency:go-offline

COPY src src
RUN ./mvnw -B -DskipTests package \
    && cp target/qrcraft-api-*.jar /workspace/app.jar

# Stage 2 : exécution légère JRE 21 Alpine (budget RAM VPS OVH 4 Go)
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app

RUN addgroup -S app && adduser -S -G app app
COPY --from=build --chown=app:app /workspace/app.jar /app/app.jar

USER app
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=45s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/actuator/health || exit 1

ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75.0", "-XX:+ExitOnOutOfMemoryError", "-Djava.security.egd=file:/dev/./urandom", "-jar", "/app/app.jar"]
