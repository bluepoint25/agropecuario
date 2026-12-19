create or replace function nuevo_id(prefijo text) returns text
language sql volatile set search_path = '' as $$
  select prefijo || '-' || substr(md5(random()::text || clock_timestamp()::text), 1, 8)
$$;

create table usuarios (
  id text primary key,
  nombre text not null,
  email text,
  rol text not null check (rol in ('inmobiliaria','constructora','proveedor','propietario')),
  empresa_id text,
  vivienda_id text
);

create table proveedores (
  id text primary key,
  nombre text not null,
  tipo text not null check (tipo in ('constructora','subcontratista')),
  especialidad text,
  reaperturas int not null default 0
);

create table viviendas (
  id text primary key,
  proyecto_id text not null,
  proyecto_nombre text not null,
  codigo text not null,
  direccion text,
  fecha_recepcion date not null,
  propietario text,
  arrendatario text,
  equipos jsonb not null default '[]'
);

create table mantenciones (
  id text primary key default nuevo_id('m'),
  vivienda_id text not null references viviendas(id) on delete cascade,
  tarea text not null,
  responsable text not null check (responsable in ('propietario','inmobiliaria')),
  fecha date not null,
  hecha boolean not null default false
);

create table solicitudes (
  id text primary key default nuevo_id('sol'),
  vivienda_id text not null references viviendas(id),
  descripcion text not null,
  foto_key text,
  disponibilidad text,
  estado text not null default 'en_analisis'
    check (estado in ('recibida','en_analisis','pendiente_aprobacion','asignada','agendada','cerrada','rechazada')),
  creada_en timestamptz not null default now(),
  decision_id text,
  orden_id text
);

create table decisiones (
  id text primary key default nuevo_id('dec'),
  solicitud_id text not null references solicitudes(id) on delete cascade,
  estado text not null check (estado in ('pendiente','aprobada','corregida','rechazada','automatica')),
  creada_en timestamptz not null default now(),
  categoria text not null check (categoria in ('terminacion','instalacion','estructura','mantencion_propietario','mal_uso')),
  cubierta boolean not null,
  vence_garantia date,
  responsable text not null,
  fecha_propuesta date,
  requiere_aprobacion boolean not null,
  motivos_aprobacion jsonb not null default '[]',
  motivo text not null,
  cita jsonb,
  costo_estimado int,
  confianza numeric(4,3) not null,
  modelo text not null
);

create table correcciones (
  id text primary key default nuevo_id('cor'),
  decision_id text references decisiones(id) on delete cascade,
  descripcion_solicitud text,
  decision_original jsonb not null,
  categoria text,
  cubierta boolean,
  responsable text,
  fecha_propuesta date,
  motivo text not null,
  creada_en timestamptz not null default now()
);

create table ordenes (
  id text primary key default nuevo_id('ord'),
  solicitud_id text references solicitudes(id) on delete cascade,
  decision_id text references decisiones(id) on delete set null,
  vivienda_codigo text,
  descripcion text,
  categoria text,
  diagnostico text,
  responsable text not null,
  estado text not null default 'asignada' check (estado in ('asignada','agendada','en_ejecucion','cerrada')),
  fecha_propuesta date not null,
  fecha_visita date,
  foto_cierre_key text,
  observaciones text,
  creada_en timestamptz not null default now(),
  cerrada_en timestamptz
);

create table alertas (
  id text primary key default nuevo_id('al'),
  vivienda_id text not null references viviendas(id) on delete cascade,
  tipo text not null check (tipo in ('garantia_por_vencer','mantencion_proxima','sensor_fuera_de_rango','falla_repetida')),
  mensaje text not null,
  severidad text not null check (severidad in ('info','advertencia','critica')),
  fecha date,
  creada_en timestamptz not null default now()
);
-- Una alerta por vivienda, tipo y fecha: la revisión diaria puede correr dos veces sin duplicar
create unique index alertas_unicas on alertas (vivienda_id, tipo, fecha);

create table lecturas_sensor (
  id bigint generated always as identity primary key,
  vivienda_id text not null references viviendas(id) on delete cascade,
  tipo text not null check (tipo in ('humedad','consumo_agua')),
  valor numeric not null,
  unidad text not null,
  umbral numeric not null,
  fuera_de_rango boolean generated always as (valor > umbral) stored,
  medida_en timestamptz not null
);

create table fragmentos_manual (
  id bigint generated always as identity primary key,
  documento text not null,
  pagina int not null,
  texto text not null,
  busqueda tsvector generated always as (to_tsvector('spanish', texto)) stored
);
create index fragmentos_manual_busqueda on fragmentos_manual using gin (busqueda);

create table config_agente (
  id int primary key default 1 check (id = 1),
  datos jsonb not null
);

create index on solicitudes (vivienda_id);
create index on decisiones (solicitud_id);
create index on decisiones (estado);
create index on ordenes (responsable);
create index on alertas (vivienda_id);
create index on lecturas_sensor (vivienda_id, medida_en);
create index on mantenciones (vivienda_id);
create index on correcciones (decision_id);
create index on ordenes (solicitud_id);
create index on ordenes (decision_id);

-- Solo la API Java (rol postgres, conexión directa) toca estas tablas.
-- RLS activo y sin políticas: la API REST pública de Supabase no expone nada.
alter table usuarios enable row level security;
alter table proveedores enable row level security;
alter table viviendas enable row level security;
alter table mantenciones enable row level security;
alter table solicitudes enable row level security;
alter table decisiones enable row level security;
alter table correcciones enable row level security;
alter table ordenes enable row level security;
alter table alertas enable row level security;
alter table lecturas_sensor enable row level security;
alter table fragmentos_manual enable row level security;
alter table config_agente enable row level security;
