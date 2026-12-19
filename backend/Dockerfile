# API Java de Garantía Viva. En Vercel corre como servicio con runtime "container"
# y escucha en $PORT. Los secretos llegan como variables de entorno, nunca en la imagen.
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src
COPY pom.xml .
RUN mvn -q -B dependency:go-offline
COPY src ./src
RUN mvn -q -B package -DskipTests

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --from=build /src/target/api.jar /app/api.jar
RUN adduser -S -u 10001 api
USER api
ENV PORT=8080
EXPOSE 8080
# Arranque rápido y poca memoria: importa en funciones con arranque en frío
CMD ["java", "-XX:+UseSerialGC", "-XX:TieredStopAtLevel=1", "-Xss512k", "-XX:MaxRAMPercentage=75", "-jar", "/app/api.jar"]
