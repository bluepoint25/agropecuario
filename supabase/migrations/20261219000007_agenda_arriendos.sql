-- Agenda de maestros, urgencias, arriendos, cobros, avisos y datos públicos.
--
-- - Login real: correo + contraseña con hash bcrypt (pgcrypto). Las contraseñas
--   nunca se guardan en texto plano ni viven en el repositorio.
-- - Roles nuevos: maestro (atiende visitas) y arrendatario (paga su arriendo).
-- - Datos públicos: feriados, UF y propiedades vienen de APIs públicas de Chile
--   (ver backend DatosPublicos.java). Se guardan aparte y sobreviven al reinicio.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------- usuarios
alter table usuarios
  add column if not exists telefono text,
  add column if not exists clave_hash text,
  add column if not exists especialidad text,
  add column if not exists activo boolean not null default true,
  add column if not exists creado_en timestamptz not null default now();

create unique index if not exists usuarios_email_unico on usuarios (lower(email)) where email is not null;

alter table usuarios drop constraint if exists usuarios_rol_check;
alter table usuarios add constraint usuarios_rol_check
  check (rol in ('superadmin','admin','trabajador','cliente','maestro','arrendatario'));

-- Verifica correo y contraseña sin sacar el hash de la base.
create or replace function verificar_clave(p_email text, p_clave text) returns text
language sql stable security definer set search_path = public, extensions as $$
  select id from usuarios
   where lower(email) = lower(p_email) and activo and clave_hash is not null
     and clave_hash = extensions.crypt(p_clave, clave_hash)
$$;

create or replace function fijar_clave(p_id text, p_clave text) returns void
language sql volatile security definer set search_path = public, extensions as $$
  update usuarios set clave_hash = extensions.crypt(p_clave, extensions.gen_salt('bf', 10)) where id = p_id
$$;

-- --------------------------------------------------------------- viviendas
alter table viviendas
  add column if not exists propietario_id text references usuarios(id) on delete set null,
  add column if not exists comuna text,
  add column if not exists region text,
  add column if not exists rol_sii text,
  add column if not exists m2 int,
  add column if not exists fuente text;

-- -------------------------------------------------------------- urgencias
alter table solicitudes
  add column if not exists urgente boolean not null default false,
  add column if not exists motivo_urgencia text;

alter table alertas drop constraint if exists alertas_tipo_check;
alter table alertas add constraint alertas_tipo_check
  check (tipo in ('garantia_por_vencer','mantencion_proxima','sensor_fuera_de_rango','falla_repetida','reclamo_urgente','pago_atrasado'));

-- ------------------------------------------------------- datos públicos
create table if not exists feriados (
  fecha date primary key,
  nombre text not null,
  irrenunciable boolean not null default false,
  fuente text not null
);

create table if not exists indicadores (
  codigo text not null,
  fecha date not null,
  valor numeric not null,
  fuente text not null,
  primary key (codigo, fecha)
);

-- Última respuesta buena de cada API: si una API se cae, el reinicio usa esta copia.
create table if not exists datos_publicos (
  fuente text primary key,
  url text not null,
  contenido jsonb not null,
  registros int not null,
  obtenido_en timestamptz not null default now()
);

-- ------------------------------------------------------------------ agenda
-- Bloques de una hora: 9:00, 11:00, 13:00 y 15:00 (más el traslado entre visitas).
create table if not exists disponibilidad_maestro (
  maestro_id text not null references usuarios(id) on delete cascade,
  dia_semana int not null check (dia_semana between 1 and 5),
  hora time not null check (hora between '09:00' and '16:30'),
  primary key (maestro_id, dia_semana, hora)
);

create table if not exists visitas (
  id text primary key default nuevo_id('vis'),
  solicitud_id text references solicitudes(id) on delete set null,
  vivienda_id text references viviendas(id) on delete cascade,
  maestro_id text not null references usuarios(id) on delete cascade,
  cliente_id text references usuarios(id) on delete set null,
  fecha date not null,
  hora time not null,
  estado text not null default 'agendada' check (estado in ('propuesta','agendada','realizada','cancelada')),
  urgente boolean not null default false,
  direccion text,
  unidad text,
  telefono text,
  notas text,
  creada_por text,
  confirmada_por text,
  confirmacion_cliente text not null default 'pendiente'
    check (confirmacion_cliente in ('pendiente','confirmada','rechazada')),
  creada_en timestamptz not null default now(),
  realizada_en timestamptz,
  cancelada_en timestamptz
);
-- Un bloque de un maestro lo ocupa una sola visita viva
create unique index if not exists visitas_bloque_ocupado on visitas (maestro_id, fecha, hora)
  where estado in ('propuesta','agendada','realizada');
create index if not exists visitas_fecha on visitas (fecha);
create index if not exists visitas_cliente on visitas (cliente_id);

-- ------------------------------------------------------- arriendos y cobros
create table if not exists arriendos (
  id text primary key default nuevo_id('arr'),
  vivienda_id text not null references viviendas(id) on delete cascade,
  arrendatario_id text not null references usuarios(id) on delete cascade,
  monto_uf numeric(8,2) not null check (monto_uf > 0),
  dia_pago int not null default 5 check (dia_pago between 1 and 28),
  inicio date not null,
  activo boolean not null default true,
  creado_en timestamptz not null default now()
);
create unique index if not exists arriendo_activo_por_vivienda on arriendos (vivienda_id) where activo;

create table if not exists cobros (
  id text primary key default nuevo_id('cob'),
  vivienda_id text not null references viviendas(id) on delete cascade,
  arriendo_id text references arriendos(id) on delete cascade,
  tipo text not null check (tipo in ('arriendo','luz','agua','gas','gastos_comunes')),
  periodo date not null,
  monto int not null check (monto >= 0),
  vence date not null,
  pagado_en timestamptz,
  medio_pago text,
  ref_pago text,
  creado_en timestamptz not null default now(),
  unique (vivienda_id, tipo, periodo)
);
create index if not exists cobros_vivienda on cobros (vivienda_id);

-- Estado del cobro calculado, nunca guardado: no queda desactualizado.
create or replace view cobros_estado with (security_invoker = true) as
select c.*,
       case when c.pagado_en is not null then 'pagado'
            when c.vence < current_date then 'atrasado'
            else 'pendiente' end as estado,
       v.codigo as vivienda_codigo, v.propietario_id, a.arrendatario_id
  from cobros c
  join viviendas v on v.id = c.vivienda_id
  -- El arrendatario vigente paga el arriendo y también las cuentas de la vivienda
  left join arriendos a on a.id = coalesce(c.arriendo_id,
    (select x.id from arriendos x where x.vivienda_id = c.vivienda_id and x.activo limit 1));

-- ------------------------------------------------------------------ avisos
create table if not exists notificaciones (
  id text primary key default nuevo_id('not'),
  canal text not null check (canal in ('whatsapp','sms','llamada','email')),
  destino text,
  usuario_id text references usuarios(id) on delete set null,
  asunto text,
  mensaje text not null,
  estado text not null check (estado in ('enviada','simulada','fallida','respondida')),
  proveedor text,
  ref_externa text,
  detalle text,
  visita_id text references visitas(id) on delete set null,
  cobro_id text references cobros(id) on delete set null,
  creada_en timestamptz not null default now()
);
create index if not exists notificaciones_fecha on notificaciones (creada_en desc);

-- ---------------------------------------------------------- permisos (RLS)
grant select, insert, update, delete on all tables in schema public to api_garantia;
grant execute on function verificar_clave(text, text), fijar_clave(text, text) to api_garantia;
revoke all on function verificar_clave(text, text), fijar_clave(text, text) from public, anon, authenticated;
revoke all on cobros_estado from anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['feriados','indicadores','datos_publicos','disponibilidad_maestro','visitas',
                           'arriendos','cobros','notificaciones']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists api_todo on %I', t);
    execute format('create policy api_todo on %I for all to api_garantia using (true) with check (true)', t);
  end loop;
end $$;

-- ------------------------------------------------------- reinicio de demo
-- El núcleo de la demo (4 roles, 3 maestros, la vivienda del cliente) queda fijo.
-- Las propiedades extra, arrendatarios, cobros y montos los arma la API con datos
-- públicos después de este reinicio. Las cuentas reales (con contraseña) se conservan.
alter function reiniciar_demo() rename to reiniciar_demo_finanzas;
revoke all on function reiniciar_demo_finanzas() from public, anon, authenticated, api_garantia;

create or replace function reiniciar_demo() returns void
language plpgsql security definer set search_path = public as $$
declare
  d date := current_date;
begin
  create temp table _cuentas on commit drop as
    select * from usuarios where clave_hash is not null and id not like 'u-%';

  perform reiniciar_demo_finanzas();

  insert into usuarios select * from _cuentas on conflict do nothing;

  update viviendas set propietario_id = 'u-cliente', comuna = 'Ñuñoa', region = 'Metropolitana de Santiago', m2 = 68,
                       fuente = 'demo' where id = 'viv-504';
  update viviendas set comuna = 'Ñuñoa', region = 'Metropolitana de Santiago', m2 = 54, fuente = 'demo' where id = 'viv-302';
  update viviendas set comuna = 'Puente Alto', region = 'Metropolitana de Santiago', m2 = 82, fuente = 'demo'
   where id in ('viv-1101', 'viv-0702');

  insert into usuarios (id, nombre, email, rol, especialidad) values
    ('u-maestro-1', 'Luis Araya', 'maestro1@demo.cl', 'maestro', 'Gasfitería y sanitarios'),
    ('u-maestro-2', 'Pedro Contreras', 'maestro2@demo.cl', 'maestro', 'Electricidad'),
    ('u-maestro-3', 'Andrea Vidal', 'maestro3@demo.cl', 'maestro', 'Terminaciones y carpintería'),
    ('u-arrendatario', 'Diego Soto', 'arrendatario@demo.cl', 'arrendatario', null);

  -- Todos parten disponibles de lunes a viernes; cada maestro ajusta su semana
  insert into disponibilidad_maestro (maestro_id, dia_semana, hora)
  select m, dia, h::time
    from unnest(array['u-maestro-1','u-maestro-2','u-maestro-3']) m,
         generate_series(1, 5) dia,
         unnest(array['09:00','11:00','13:00','15:00']) h;
end;
$$;

revoke all on function reiniciar_demo() from public, anon, authenticated;
grant execute on function reiniciar_demo() to api_garantia;

select reiniciar_demo();
