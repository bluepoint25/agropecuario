FROM ruby:3.4-slim AS base
WORKDIR /app
ENV BUNDLE_WITHOUT=test \
    BUNDLE_PATH=/usr/local/bundle \
    BUNDLE_DEPLOYMENT=1

FROM base AS build
RUN apt-get update && apt-get install -y --no-install-recommends build-essential && rm -rf /var/lib/apt/lists/*
COPY Gemfile Gemfile.lock ./
RUN bundle install --jobs 4

FROM base
COPY --from=build /usr/local/bundle /usr/local/bundle
COPY . .
RUN useradd --system --uid 10001 agente && chmod +x bin/agente
USER agente
# ANTHROPIC_API_KEY y AGENT_API_TOKEN llegan como variables de entorno desde
# las variables cifradas de Vercel. No se copian a la imagen.
ENV PORT=8090
EXPOSE 8090
CMD ["bundle", "exec", "bin/agente", "servidor"]
