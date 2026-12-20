-- Reiniciar la demo tampoco borra las contraseñas de las cuentas de demostración.
-- Las contraseñas se fijan desde la app (Personas y accesos) o directo en la base:
-- nunca se guardan en el repositorio.
create or replace function reiniciar_demo() returns void
language plpgsql security definer set search_path = public as $$
begin
  create temp table _contactos on commit drop as
    select id, email, telefono, clave_hash from usuarios where id like 'u-%';

  perform reiniciar_demo_datos();

  update usuarios u set email = c.email, telefono = c.telefono, clave_hash = coalesce(c.clave_hash, u.clave_hash)
    from _contactos c
   where u.id = c.id
     and not exists (select 1 from usuarios o where lower(o.email) = lower(c.email) and o.id <> c.id);
end;
$$;
revoke all on function reiniciar_demo() from public, anon, authenticated;
grant execute on function reiniciar_demo() to api_garantia;
