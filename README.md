# Garantía Viva

Agente de postventa y mantenimiento predictivo para inmobiliarias. Equipo **Agropecuario**, Hack 2026 CChC (18 al 20 de diciembre de 2026), Track 03 *Agentes para la cadena de valor*.

**Demo:** https://garantia-viva.vercel.app · **Ficha:** [docs/ficha.md](docs/ficha.md) · **Guion de demo:** [docs/demo.md](docs/demo.md)

## El problema

Después de entregar una vivienda, la inmobiliaria responde por ella durante años: 3 años las terminaciones, 5 las instalaciones y 10 la estructura (LGUC art. 18). Cada reclamo pasa hoy por un correo o una llamada, una visita de diagnóstico y una discusión sobre si la garantía cubre o no y quién paga. El propietario no sabe en qué va su caso, postventa clasifica a mano casos que se repiten, y las fallas que se veían venir (humedad, mantenciones que nadie hizo) llegan cuando ya hay daño.

## Qué hace

1. **El propietario reporta** desde la app o conversando con el agente: describe la falla y adjunta una foto.
2. **El agente clasifica en segundos.** El modelo (Google Gemini) lee el reclamo, la foto, el manual del propietario y las correcciones recientes de postventa, y propone categoría, responsable, costo y una cita textual del manual. Las reglas con consecuencia legal o de costo (plazos de garantía, cobertura, quién paga, cuándo decide una persona) se calculan en código.
3. **Postventa solo revisa lo que importa.** Los casos simples salen con orden de trabajo y visita propuesta sin que nadie los toque. Estructura, garantía vencida, baja confianza o costo alto esperan aprobación en la bandeja, con el motivo explicado. Cada corrección humana entra como ejemplo en las decisiones siguientes.
4. **Mantenimiento predictivo.** La revisión de mantenimiento (`POST /api/agente/revision`) cruza sensores (humedad, consumo de agua), garantías por vencer y mantenciones de equipos, y genera alertas antes de que aparezca el daño. No llama al modelo: es determinista. Corre sola todos los días a las 8:00 de Chile (Vercel Schedules).
5. **Urgencias y agenda de maestros.** Una regla en código marca como urgente lo que no puede esperar ("se rompió", "fuga", "sin luz"), aunque el modelo esté caído. El agente propone la visita en el primer bloque libre de los 3 maestros (lunes a viernes, sin feriados) y el trabajador la confirma. El cliente confirma por llamada o WhatsApp (Twilio) y recibe el respaldo por correo (Resend). Sin credenciales, los avisos quedan registrados como simulados.
6. **Finanzas.** Cada reclamo queda con quién paga y la regla que lo decidió, su costo real, el estado del gasto y un expediente con la evidencia listo para pagar o repetir el costo contra la constructora o el subcontratista.
7. **Propiedades en arriendo.** El propietario ve a sus arrendatarios y el estado del arriendo (en UF del día) y de las cuentas de luz, agua, gas y gastos comunes. El arrendatario paga con Mercado Pago (o una pasarela de prueba sin credenciales) y también puede reportar fallas.
8. **Métricas y mapa.** Indicadores por rol (reclamos abiertos y urgentes, decisiones automáticas, tiempo de cierre, ocupación de maestros, cobros atrasados) y un mapa 3D de los edificios con la criticidad de cada unidad.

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
  S[Sensores y garantías] -->|revisión| AG --> A[Alertas]
  O --> F[Finanzas: quién paga,<br/>gasto y expediente]
```

## Roles

| Rol | Ve |
|---|---|
| **Cliente** (propietario) | Sus solicitudes, reportar un problema, agendar visita, su vivienda y garantías, calendario de mantención, manual, sus propiedades en arriendo, métricas y chat con el agente |
| **Arrendatario** | Sus cobros y pagos, reportar una falla, agendar visita y chat con el agente |
| **Maestro** | Su agenda de visitas |
| **Trabajador** (postventa) | Reclamos con filtros y evidencia, bandeja del agente, mapa de incidencias, viviendas, garantías, mantenimiento predictivo, agenda de maestros, órdenes, cierre con evidencia, desempeño, proveedores, cobranza, avisos enviados, métricas y finanzas |
| **Admin** | Gestión de usuarios y roles |
| **Superadmin** | Todo lo anterior, más las instrucciones del agente (el texto que la inmobiliaria agrega a su prompt) y los datos públicos |

## Arquitectura

```
frontend/   React + Vite. Panel plano, sin librerías de UI.
backend/    API Java 21 (Javalin). Única puerta a la base de datos: autenticación, permisos por rol, validación.
agent/      Agente Ruby (RubyLLM 2.2 + Google Gemini, gemini-3.5-flash-lite; también admite Claude). Clasificación, revisión de mantenimiento y chat.
supabase/   Migraciones de Postgres (esquema, datos demo, rol de la API, finanzas, agenda y arriendos) y bucket de fotos.
```

Datos públicos de Chile que usa la API: feriados (api.boostr.cl), valor UF (mindicador.cl), permisos de edificación de Coquimbo (datos.gob.cl) y, si hay ticket, licitaciones de Mercado Público. Cada respuesta se guarda en la base para seguir funcionando si una API se cae. Las personas de la demo son ficticias.

Todo se despliega como **un solo proyecto de Vercel con Services** ([vercel.json](vercel.json)): `frontend` (Vite), `api` (contenedor Java) y `agente` (contenedor Ruby). La base de datos y las fotos están en **Supabase** (Postgres + Storage).

## Decisiones técnicas

- **El modelo propone, el código decide.** El modelo clasifica y cita el manual en una sola llamada con salida estructurada (`with_schema`). La cobertura, el responsable final y la aprobación humana los calcula [agent/lib/agro/reglas.rb](agent/lib/agro/reglas.rb), que tiene tests. Un modelo con 0,99 de confianza no puede aprobar una garantía vencida.
- **Clasificación de una llamada, chat con herramientas.** Para clasificar, el contexto es siempre el mismo, así que se trae antes: costo y latencia predecibles, sin ciclos. El chat sí es un agente con herramientas (`RubyLLM::Tool`), porque la pregunta es abierta.
- **El agente actúa con los permisos de quien conversa.** La API reenvía el JWT del usuario y las herramientas llaman a la API con ese token. Un cliente no puede ver la vivienda de otro aunque el modelo lo intente.
- **Humano en el ciclo, y aprende de él.** Las correcciones de postventa entran al prompt como ejemplos.
- **Si el modelo falla, nada se pierde.** Un rechazo o un error deja la solicitud en la bandeja para revisión manual. Si se usa Claude, además se activa el fallback del lado de Anthropic (`server-side-fallback-2026-07-01`).
- **Secretos solo del lado del servidor.** La clave del modelo, la del rol de servicio de Supabase, el secreto JWT y la contraseña de la base viven en variables cifradas de Vercel. La API entra a Postgres con un rol propio con permisos mínimos (no el de servicio) y sirve las fotos con URLs firmadas de 1 hora. El agente solo acepta llamadas con `X-Agent-Token`.
- **Límites del agente en código.** Los temas ajenos a la inmobiliaria (salud, programación, política) se bloquean antes de llamar al modelo. Lo simple va a un modelo barato (`gemini-3.5-flash-lite`) y lo complejo o urgente a uno más capaz (`gemini-3.5-flash`), con vuelta al barato si falla o no responde en 35 segundos, sin repetir un reclamo ya registrado ([agent/lib/agro/limites.rb](agent/lib/agro/limites.rb)).
- **El agente también actúa sin que nadie lo llame.** Dos tareas programadas en [vercel.json](vercel.json) (Vercel Schedules) llaman a `POST /api/tareas/{tarea}`, protegido con `CRON_SECRET`: la diaria (8:00 de Chile) actualiza feriados y UF, genera los cobros del mes, envía recordatorios y corre la revisión de mantenimiento; la de visitas (cada hora hábil) cierra las visitas terminadas y manda el respaldo. Cada paso es idempotente y un fallo no detiene a los demás.
- **Una sola plataforma de despliegue.** Partimos con Terraform sobre AWS (S3, CloudFront, Cognito, EventBridge). Para el plazo de la hackathon lo descartamos y movimos todo a Vercel + Supabase: un despliegue atómico de los tres servicios, previews por rama y sin infraestructura que mantener. El código de AWS se eliminó del repositorio.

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

Tests del agente: `cd agent && docker run --rm -v "$PWD:/app" -w /app ruby:3.4 sh -c "bundle install && bundle exec rake test"` (37 tests: reglas de garantía, procesador, límites de temas y urgencias, respaldo del modelo y permisos de las herramientas del chat).

Tests de la API: `cd backend && docker run --rm -v "$PWD:/src" -w /src maven:3.9-eclipse-temurin-21 mvn -q test` (19 tests: urgencias, días hábiles y feriados, permisos por rol y avisos). GitHub Actions corre ambos y compila el frontend en cada PR.

## Variables de entorno (Vercel)

| Servicio | Variables |
|---|---|
| api | `DATABASE_URL`, `DB_USER`, `DB_PASSWORD`, `JWT_SECRET`, `AGENT_API_TOKEN`, `AGENTE_URL` (URL pública + `/agente`), `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `DEMO_ABIERTO`, `URL_PUBLICA`, `CRON_SECRET` (16+ caracteres, lo envía Vercel Schedules). Opcionales: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER`, `TWILIO_WHATSAPP_FROM`, `RESEND_API_KEY`, `CORREO_DESDE`, `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPUBLICO_TICKET`, `DEMO_TELEFONO_CLIENTE` |
| agente | `GEMINI_API_KEY` (se usa primero), o `ANTHROPIC_API_KEY` / `AI_GATEWAY_API_KEY`, `AGENT_API_TOKEN`, `AGRO_API_URL`. Opcionales: `AGRO_MODELO_GEMINI`, `AGRO_MODELO_GEMINI_CARO`, `AGRO_MODELO`, `AGRO_ESFUERZO`, `AGRO_FALLBACK`, `LANGSMITH_API_KEY` (trazas de cada conversación), `LANGSMITH_PROJECT` |

Ninguna de estas variables va en el repositorio.

## Qué construimos en la hackathon

| Fecha | Commit | Qué se construyó |
|---|---|---|
| 17 dic | `af13cbb` | README inicial del equipo (antes del evento) |
| 19 dic, 00:18 | `cb9ee9b` | Frontend por rol, agente Ruby (clasificador y reglas) e infraestructura |
| 19 dic, 04:54 | `0e8a89d` | API Java, base de datos en Supabase, 4 roles y panel |
| 19 dic, 08:18 | `68ec5cc` | Chat con herramientas, finanzas, detalle de reclamos y agente con Gemini |
| 19 dic, 17:56 | `a479a59` | Semáforo de criticidad, guía mientras llega el técnico, nueva portada y mapa 3D |
| 19 dic, 19:48 | `835dcae` | Agenda de maestros, urgencias, avisos (Twilio y correo), arriendos y cobros, métricas, datos públicos y límites del agente |
| 19 dic, 21:43 | `e6da1bb` | Se quita la infraestructura de AWS y el código sin uso |
| 19 dic, 22:10 | — | Tareas programadas (Vercel Schedules), tests de la API y ficha con las cinco preguntas |

## Equipo

Equipo Agropecuario. Trabajo en ramas con PR a `main`.
