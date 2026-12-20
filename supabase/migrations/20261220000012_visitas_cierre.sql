-- Flujo de visitas centrado en postventa:
-- el agente propone una ventana al cliente, postventa agenda (visita "propuesta"),
-- el cliente acepta dentro del plazo (24 h; 2 h si es urgente) o el cupo se libera
-- y se ofrece la siguiente hora del mismo maestro. El maestro cierra con evidencia y firma.
alter table visitas add column if not exists vence_confirmacion timestamptz;
alter table visitas add column if not exists resultado text
  check (resultado in ('terminada','ausente','reagendar','vencida'));
alter table visitas add column if not exists evidencia jsonb not null default '[]'::jsonb;
alter table visitas add column if not exists firma_key text;
alter table visitas add column if not exists informe text;

alter table solicitudes add column if not exists propuesta_visita jsonb;
alter table solicitudes add column if not exists revisada_en timestamptz;
