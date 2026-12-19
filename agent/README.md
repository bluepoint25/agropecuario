# Agente de postventa (Ruby + RubyLLM + API de Anthropic)

Servicio HTTP privado (WEBrick). La API Java lo llama con `POST /procesar {solicitudId}` cuando llega una solicitud nueva, y con `POST /revision` para la revisión diaria. Solo acepta llamadas con el header `X-Agent-Token`. Por cada solicitud:

1. **Reúne el contexto desde la API Java**: solicitud, vivienda, fragmentos del manual, subcontratistas y correcciones recientes de postventa.
2. **Pide a Claude (`claude-opus-5-5`) una sola respuesta estructurada** con `with_schema`. La respuesta trae la categoría, el responsable sugerido, la urgencia, el motivo, la cita del manual, el costo estimado y la confianza. Si hay foto, va adjunta.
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

## Por qué así y no un agente con herramientas

- **El modelo no decide lo que tiene consecuencia legal o de costo.** La cobertura, el responsable final y la aprobación humana los calcula código que se puede testear (`test/`). Un modelo con 0.99 de confianza no puede aprobar una garantía vencida.
- **Una llamada en vez de un ciclo.** El contexto que necesita el modelo es siempre el mismo, así que se trae antes. Eso deja un costo y una latencia predecibles, una respuesta validada por esquema y nada de reintentos de herramientas.
- **Aprende de postventa.** Las últimas correcciones humanas entran al prompt como ejemplos.
- **Si el modelo falla o rechaza**, la solicitud no se pierde: queda en la bandeja con confianza 0 para revisión manual. Si el agente no responde, la API devuelve la solicitud a `recibida` para que se pueda reintentar.
- **Fallback del lado de Anthropic activado.** Usa el header `server-side-fallback-2026-07-01` con `fallbacks: "default"`: si el clasificador de seguridad rechaza la solicitud, Anthropic reintenta con otro modelo. Se desactiva con `AGRO_FALLBACK=false`.

## Variables de entorno

| Variable | Default | En Vercel |
|---|---|---|
| `ANTHROPIC_API_KEY` | — (sin ella, todo va a revisión manual) | variable cifrada del proyecto |
| `AGENT_API_TOKEN` | `token-local` | variable cifrada, la misma que usa la API |
| `AGRO_API_URL` | `http://localhost:4010` | la inyecta el binding de servicio hacia `api` |
| `PORT` | `8090` | la fija Vercel |
| `AGRO_MODELO` | `claude-opus-5-5` | opcional |
| `AGRO_ESFUERZO` | `medium` | `low`, `medium` o `high` |

## Desarrollo local

Ruby no hace falta en tu máquina: basta con Docker.

```bash
# Tests
docker run --rm -v "$PWD:/app" -w /app ruby:3.4 sh -c "bundle install --quiet && bundle exec rake test"

# Contra un mock de la API generado desde contracts/openapi.yaml (Prism)
export ANTHROPIC_API_KEY=...   # tu clave; no la escribas en archivos del repo
docker compose run --rm agente bin/agente procesar ejemplos/incidencia.json
docker compose run --rm agente bin/agente revision

# Como servidor (lo que corre en Vercel)
docker compose up agente   # escucha en http://localhost:8090
```

Prism devuelve datos de ejemplo del contrato, así que la decisión no será realista. Para probar con datos reales, apunta `AGRO_API_URL` a la API de Dev B.
