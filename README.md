# Garantía Viva

Agente de postventa y mantenimiento predictivo para inmobiliarias. Equipo **Agropecuario**, Hack 2026 CChC (18 al 20 de diciembre de 2026), Track 03 *Agentes para la cadena de valor*.

**Demo:** https://garantia-viva.vercel.app · **Ficha:** [docs/ficha.md](docs/ficha.md) · **Guion de demo:** [docs/demo.md](docs/demo.md)

## El problema

Después de entregar una vivienda, la inmobiliaria responde por ella durante años: 3 años las terminaciones, 5 las instalaciones y 10 la estructura (LGUC art. 18). Cada reclamo pasa hoy por un correo o una llamada, una visita de diagnóstico y una discusión sobre si la garantía cubre o no y quién paga. El propietario no sabe en qué va su caso, postventa clasifica a mano casos que se repiten, y las fallas que se veían venir (humedad, mantenciones que nadie hizo) llegan cuando ya hay daño.

## Qué hace

1. **El propietario reporta** desde la app o conversando con el agente: describe la falla y adjunta una foto.
2. **El agente clasifica en segundos.** El modelo (Google Gemini) lee el reclamo, la foto, el manual del propietario y las correcciones recientes de postventa, y propone categoría, responsable, costo y una cita textual del manual. Las reglas con consecuencia legal o de costo (plazos de garantía, cobertura, quién paga, cuándo decide una persona) se calculan en código.
3. **Postventa solo revisa lo que importa.** Los casos simples salen con orden de trabajo y visita propuesta sin que nadie los toque. Estructura, garantía vencida, baja confianza o costo alto esperan aprobación en la bandeja, con el motivo explicado. Cada corrección humana entra como ejemplo en las decisiones siguientes.
4. **Mantenimiento predictivo.** Una revisión diaria cruza sensores (humedad, consumo de agua), garantías por vencer y mantenciones de equipos, y genera alertas antes de que aparezca el daño.
5. **Finanzas.** Cada reclamo queda con quién paga y la regla que lo decidió, su costo real, el estado del gasto y un expediente con la evidencia listo para pagar o repetir el costo contra la constructora o el subcontratista.

```mermaid
flowchart LR
  P[Propietario] -->|reclamo + foto| API[API Java]
  P -->|chat| API
  API -->|/procesar| AG[Agente Ruby<br/>RubyLLM + Gemini]
  AG -->|contexto| API
  AG -->|decisión| R{Reglas en código}
  R -->|simple| O[Orden de trabajo]
  R -->|estructura, vencida,<br/>baja confianza, costo alto| B[Bandeja de postventa]
  B -->|aprueba o corrige| O
  B -.->|corrección = ejemplo| AG
  S[Sensores y garantías] -->|revisión diaria| AG --> A[Alertas]
  O --> F[Finanzas: quién paga,<br/>gasto y expediente]
```

## Roles

| Rol | Ve |
|---|---|
| **Cliente** (propietario o arrendatario) | Sus solicitudes, reportar un problema, su vivienda y garantías, calendario de mantención, manual, chat con el agente |
| **Trabajador** (postventa) | Reclamos con filtros y evidencia, bandeja del agente, viviendas, garantías, mantenimiento predictivo, órdenes, agenda, cierre con evidencia, desempeño, proveedores y las 4 pantallas de finanzas |
| **Admin** | Gestión de usuarios y roles |
| **Superadmin** | Todo lo anterior, más las instrucciones del agente (el texto que la inmobiliaria agrega a su prompt) |

## Arquitectura

```
frontend/   React + Vite. Panel plano, sin librerías de UI.
backend/    API Java 21 (Javalin). Única puerta a la base de datos: autenticación, permisos por rol, validación.
agent/      Agente Ruby (RubyLLM 2.2 + Google Gemini, gemini-3.5-flash-lite; también admite Claude). Clasificación, revisión diaria y chat.
supabase/   Migraciones de Postgres (esquema, datos demo, rol de la API, finanzas) y bucket de fotos.
contracts/  OpenAPI y JSON Schema compartidos entre API y agente.
infra/      Terraform para AWS (alternativa no usada en la demo; ver abajo).
```

Todo se despliega como **un solo proyecto de Vercel con Services** ([vercel.json](vercel.json)): `frontend` (Vite), `api` (contenedor Java) y `agente` (contenedor Ruby). La base de datos y las fotos están en **Supabase** (Postgres + Storage).

## Decisiones técnicas

- **El modelo propone, el código decide.** El modelo clasifica y cita el manual en una sola llamada con salida estructurada (`with_schema`). La cobertura, el responsable final y la aprobación humana los calcula [agent/lib/agro/reglas.rb](agent/lib/agro/reglas.rb), que tiene tests. Un modelo con 0,99 de confianza no puede aprobar una garantía vencida.
- **Clasificación de una llamada, chat con herramientas.** Para clasificar, el contexto es siempre el mismo, así que se trae antes: costo y latencia predecibles, sin ciclos. El chat sí es un agente con herramientas (`RubyLLM::Tool`), porque la pregunta es abierta.
- **El agente actúa con los permisos de quien conversa.** La API reenvía el JWT del usuario y las herramientas llaman a la API con ese token. Un cliente no puede ver la vivienda de otro aunque el modelo lo intente.
- **Humano en el ciclo, y aprende de él.** Las correcciones de postventa entran al prompt como ejemplos.
- **Si el modelo falla, nada se pierde.** Un rechazo o un error deja la solicitud en la bandeja para revisión manual. Si se usa Claude, además se activa el fallback del lado de Anthropic (`server-side-fallback-2026-07-01`).
- **Secretos solo del lado del servidor.** La clave del modelo, la del rol de servicio de Supabase, el secreto JWT y la contraseña de la base viven en variables cifradas de Vercel. La API entra a Postgres con un rol propio con permisos mínimos (no el de servicio) y sirve las fotos con URLs firmadas de 1 hora. El agente solo acepta llamadas con `X-Agent-Token`.
- **Una sola plataforma de despliegue.** Partimos con Terraform sobre AWS (`infra/`). Para el plazo de la hackathon movimos todo a Vercel + Supabase: un despliegue atómico de los tres servicios, previews por rama y sin infraestructura que mantener. El Terraform queda como camino a producción en AWS.

## Correr en local

Requisitos: Docker y Node 20.

```bash
# 1. Base de datos: Postgres con las migraciones de supabase/migrations aplicadas en orden
# 2. API (puerto 8081)
docker build -t gv-api backend
docker run -p 8081:8080 -e DATABASE_URL=... -e DB_USER=... -e DB_PASSWORD=... -e JWT_SECRET=... \
  -e AGENT_API_TOKEN=... -e AGENTE_URL=http://host.docker.internal:8090 -e DEMO_ABIERTO=true gv-api
# 3. Agente (puerto 8090). Sin GEMINI_API_KEY (ni otra clave de modelo) todo va a revisión manual y el chat lo avisa.
docker build -t gv-agente agent
docker run -p 8090:8090 -e AGENT_API_TOKEN=... -e AGRO_API_URL=http://host.docker.internal:8081 -e GEMINI_API_KEY=... gv-agente
# 4. Frontend (http://localhost:5173)
cd frontend && npm install
VITE_API_MODE=http API_PROXY_TARGET=http://localhost:8081 npm run dev
```

Sin backend, `VITE_API_MODE=mock npm run dev` levanta el frontend con datos en el navegador.

Tests del agente: `cd agent && docker run --rm -v "$PWD:/app" -w /app ruby:3.4 sh -c "bundle install && bundle exec rake test"` (21 tests: reglas de garantía, procesador y herramientas del chat).

## Variables de entorno (Vercel)

| Servicio | Variables |
|---|---|
| api | `DATABASE_URL`, `DB_USER`, `DB_PASSWORD`, `JWT_SECRET`, `AGENT_API_TOKEN`, `AGENTE_URL` (URL pública + `/agente`), `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `DEMO_ABIERTO` |
| agente | `GEMINI_API_KEY` (se usa primero), o `ANTHROPIC_API_KEY` / `AI_GATEWAY_API_KEY`, `AGENT_API_TOKEN`, `AGRO_API_URL`, opcionales `AGRO_MODELO_GEMINI`, `AGRO_MODELO`, `AGRO_ESFUERZO`, `AGRO_FALLBACK` |

Ninguna de estas variables va en el repositorio.

## Equipo

Equipo Agropecuario. Trabajo en ramas (`dev-a`, `dev-b`) con PR a `main`.
