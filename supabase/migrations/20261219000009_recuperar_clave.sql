-- Recuperar contraseña: se guarda solo el hash SHA-256 del token, nunca el token.
-- Un enlace sirve una vez y vence a los 30 minutos.
create table if not exists recuperaciones_clave (
  token_hash text primary key,
  usuario_id text not null references usuarios(id) on delete cascade,
  vence timestamptz not null,
  usada boolean not null default false,
  creada timestamptz not null default now()
);
create index if not exists recuperaciones_clave_usuario on recuperaciones_clave (usuario_id);
alter table recuperaciones_clave enable row level security;
revoke all on recuperaciones_clave from anon, authenticated;
grant select, insert, update on recuperaciones_clave to api_garantia;
