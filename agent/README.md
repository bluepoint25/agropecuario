# Agente de postventa (Ruby + RubyLLM + Google Gemini)

Servicio HTTP (WEBrick) con tres entradas, todas detrás del header `X-Agent-Token` que solo conoce la API Java:

- `POST /procesar {solicitudId}`: clasifica un reclamo nuevo (abajo).
- `POST /revision`: revisión diaria que genera alertas.
- `POST /chat`: conversación con herramientas para clientes y postventa (ver [Chat](#chat-con-herramientas)).

En Vercel se publica bajo `/agente/*`. Por cada solicitud:

1. **Reúne el contexto desde la API Java**: solicitud, vivienda, fragmentos del manual, subcontratistas y correcciones recientes de postventa.
2. **Pide al modelo (Gemini `gemini-3.5-flash-lite` en producción) una sola respuesta estructurada** con `with_schema`. La respuesta trae la categoría, el responsable sugerido, la urgencia, el motivo, la cita del manual, el costo estimado y la confianza. Si hay foto, va adjunta.
3. **Aplica las reglas duras en código** ([lib/agro/reglas.rb](lib/agro/reglas.rb)):
   - plazos de garantía (terminación 3 años, instalación 5, estructura 10, configurables);
   - si está cubierta;
   - quién paga;
   - si debe aprobar una persona.
4. **Guarda la decisión** (`POST /decisiones`). Si no requiere aprobación, también **crea la orden** (`POST /ordenes`).

La revisión diaria (`POST /revision`, que postventa dispara desde el panel) genera alertas sin llamar al modelo:
- garantías que vencen en menos de 30 días;
- mantenciones de equipos próximas;
- sensores fuera de rango.

## Por qué la clasificación no es un agente con herramientas

- **El modelo no decide lo que tiene consecuencia legal o de costo.** La cobertura, el responsable final y la aprobación humana los calcula código que se puede testear (`test/`). Un modelo con 0.99 de confianza no puede aprobar una garantía vencida.
- **Una llamada en vez de un ciclo.** El contexto que necesita el modelo es siempre el mismo, así que se trae antes. Eso deja un costo y una latencia predecibles, una respuesta validada por esquema y nada de reintentos de herramientas.
- **Aprende de postventa.** Las últimas correcciones humanas entran al prompt como ejemplos.
- **Si el modelo falla o rechaza**, la solicitud no se pierde: queda en la bandeja con confianza 0 para revisión manual. Si el agente no responde, la API devuelve la solicitud a `recibida` para que se pueda reintentar.
- **Fallback del lado de Anthropic (solo con Claude).** Usa el header `server-side-fallback-2026-07-01` con `fallbacks: "default"`: si el clasificador de seguridad rechaza la solicitud, Anthropic reintenta con otro modelo. Se desactiva con `AGRO_FALLBACK=false`.

## Chat con herramientas

El panel lateral de la app conversa con el agente (`POST /api/agente/chat` → `POST /chat`). Aquí sí hay un ciclo de herramientas con RubyLLM (`RubyLLM::Tool`, hasta 6 rondas), porque la pregunta es abierta y el modelo elige qué consultar. Código: [lib/agro/conversacion.rb](lib/agro/conversacion.rb).

| Rol | Herramientas |
|---|---|
| Cliente | buscar en el manual, ver sus solicitudes, ver su vivienda y garantías, **registrar un reclamo** (se clasifica al instante con el flujo de arriba) |
| Trabajador y superadmin | buscar en el manual, ver solicitudes, viviendas, decisiones pendientes, alertas y órdenes |
| Otros | solo el manual |

**Permisos.** Las herramientas no usan el token del agente: la API Java reenvía el JWT de la persona que conversa y cada herramienta llama a la API con `Authorization: Bearer <ese token>`. Así la API aplica los mismos permisos que en la pantalla. Un cliente no puede leer la vivienda de otro aunque el modelo lo intente, y un 403 vuelve al modelo como texto para que lo explique. El superadmin agrega instrucciones de la inmobiliaria al prompt desde la pantalla *Instrucciones*.

## Variables de entorno

| Variable | Default | En Vercel |
|---|---|---|
| `GEMINI_API_KEY` | — (sin clave de modelo, todo va a revisión manual) | variable cifrada; proveedor en producción. Si está, se usa antes que las demás |
| `AGRO_MODELO_GEMINI` | `gemini-3.5-flash-lite` | opcional |
| `ANTHROPIC_API_KEY` | — | alternativa: Claude por la API de Anthropic, con esfuerzo de razonamiento y fallback del servidor |
| `AI_GATEWAY_API_KEY` | — | alternativa: Claude por Vercel AI Gateway (modelo `anthropic/claude-opus-5-5`) |
| `AGENT_API_TOKEN` | `token-local` | variable cifrada, la misma que usa la API |
| `AGRO_API_URL` | `http://localhost:4010` | URL pública del proyecto (la API vive en `/api`) |
| `PORT` | `8090` | la fija Vercel |
| `AGRO_MODELO` | `claude-opus-5-5` | opcional, solo con Claude |
| `AGRO_ESFUERZO` | `medium` | `low`, `medium` o `high`, solo con Claude |

## Desarrollo local

Ruby no hace falta en tu máquina: basta con Docker.

```bash
# Tests
docker run --rm -v "$PWD:/app" -w /app ruby:3.4 sh -c "bundle install && bundle exec rake test"   # 26 tests

# Contra un mock de la API generado desde contracts/openapi.yaml (Prism)
export GEMINI_API_KEY=...   # tu clave; no la escribas en archivos del repo
docker compose run --rm agente bin/agente procesar ejemplos/incidencia.json
docker compose run --rm agente bin/agente revision

# Como servidor (lo que corre en Vercel)
docker compose up agente   # escucha en http://localhost:8090
```

Prism devuelve datos de ejemplo del contrato, así que la decisión no será realista. Para probar con datos reales, apunta `AGRO_API_URL` a la API de Dev B.
