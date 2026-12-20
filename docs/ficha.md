# Ficha del proyecto · Garantía Viva

| | |
|---|---|
| **Equipo** | Agropecuario |
| **Track** | 03 · Agentes para la cadena de valor |
| **Demo** | https://garantia-viva.vercel.app |
| **Repositorio** | https://github.com/hack-cchc-2026/agropecuario |

## Problema

Tras la entrega, la inmobiliaria responde por la vivienda 3 años en terminaciones, 5 en instalaciones y 10 en estructura (LGUC art. 18). La postventa se gestiona por correo y planillas: cada reclamo requiere una visita para clasificarlo, una discusión sobre si está cubierto y quién paga, y un seguimiento que el propietario no ve. Las fallas previsibles, como la humedad o la falta de mantención, se atienden cuando ya hay daño y cuestan más.

**Quién lo sufre:** el equipo de postventa de la inmobiliaria (carga manual y repetitiva), el propietario (no sabe en qué va su caso) y finanzas (no sabe qué gasto le corresponde y qué puede repetir contra la constructora o los subcontratistas).

## Solución

Un agente de postventa que atiende el reclamo de principio a fin:

1. **Recibe** el reclamo desde la app o por conversación, con foto.
2. **Clasifica** con IA (Google Gemini): categoría, responsable, costo estimado y la cita textual del manual del propietario que lo respalda.
3. **Aplica reglas en código** para lo que tiene consecuencia legal o de costo: plazo de garantía, cobertura, quién paga y cuándo decide una persona.
4. **Actúa:** los casos simples salen con orden de trabajo y visita propuesta. Estructura, garantía vencida, baja confianza o costo alto esperan aprobación humana con el motivo explicado.
5. **Aprende:** cada corrección de postventa entra como ejemplo en las decisiones siguientes.
6. **Previene:** la revisión de mantenimiento cruza sensores, garantías por vencer y mantenciones, y genera alertas.
7. **Cierra la cuenta:** cada reclamo queda con su pagador, costo real, estado del gasto y un expediente con evidencia.

## Cómo usa agentes

- **Agente clasificador** (Ruby + RubyLLM + `gemini-3.5-flash-lite`): una llamada con salida estructurada validada por esquema, con contexto traído de la API (vivienda, manual, proveedores, correcciones humanas).
- **Agente conversacional con herramientas** (`RubyLLM::Tool`): el cliente reclama y consulta sus garantías; postventa pregunta qué priorizar. Las herramientas llaman a la API con el token de la persona, así el agente nunca ve más de lo que ella puede ver.
- **Humano en el ciclo:** bandeja de aprobación con motivos, correcciones que retroalimentan al agente e instrucciones de la inmobiliaria que el superadmin edita sin tocar código.

## Valor para la cadena de valor

- **Postventa:** los casos simples se resuelven sin intervención; el equipo revisa solo los que requieren criterio.
- **Propietario:** respuesta en segundos, con la cita del manual y la fecha de visita.
- **Inmobiliaria y finanzas:** quién paga cada reclamo según regla explícita, costo real contra estimado y lo que se puede repetir a constructora y subcontratistas.
- **Constructora:** órdenes con diagnóstico, agenda y cierre con foto de evidencia.

## Tecnología

| Capa | Elección | Por qué |
|---|---|---|
| Agente | Ruby, RubyLLM 2.2, Google Gemini (`gemini-3.5-flash-lite`) | Herramientas y salida estructurada con poco código; RubyLLM permite cambiar a Claude con una variable |
| API | Java 21 + Javalin | Única puerta a los datos: permisos por rol y validación |
| Frontend | React + Vite | Panel por rol, sin librerías de UI |
| Datos | Supabase (Postgres + Storage) | Base gestionada y fotos con URLs firmadas |
| Despliegue | Vercel Services (3 servicios, un proyecto) | Despliegue atómico y previews por rama |

**Seguridad:** secretos solo en variables cifradas del servidor; la API usa un rol de base de datos con permisos mínimos; el agente solo acepta llamadas firmadas por la API; las fotos se sirven con URLs que vencen en 1 hora.

## Estado

Funciona en producción: 6 roles (superadmin, admin, trabajador, cliente, maestro y arrendatario), reclamos con ID único, filtros, evidencia y criticidad, bandeja de aprobación, mantenimiento predictivo, mapa 3D de incidencias, urgencias con agenda de maestros, órdenes y cierre, chat con herramientas y límites de temas, finanzas, arriendos y cobros, y métricas por rol. 35 tests automáticos cubren las reglas de garantía, el procesamiento, los límites del agente y los permisos de las herramientas del chat.

**Próximos pasos:** integrar sensores reales (hoy son lecturas de ejemplo), programar la revisión de mantenimiento una vez al día, recibir reclamos por correo y WhatsApp (hoy esos canales solo envían avisos) y validar los plazos y reglas de pago con el área legal de una inmobiliaria.
