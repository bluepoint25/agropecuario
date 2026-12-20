-- Reiniciar la demo no debe borrar los correos y teléfonos reales que el admin
-- cargó en las cuentas de demostración (u-*): se guardan antes y se restauran después.
alter function reiniciar_demo() rename to reiniciar_demo_datos;
revoke all on function reiniciar_demo_datos() from public, anon, authenticated, api_garantia;

create or replace function reiniciar_demo() returns void
language plpgsql security definer set search_path = public as $$
begin
  create temp table _contactos on commit drop as
    select id, email, telefono from usuarios where id like 'u-%';

  perform reiniciar_demo_datos();

  update usuarios u set email = c.email, telefono = c.telefono
    from _contactos c
   where u.id = c.id
     and not exists (select 1 from usuarios o where lower(o.email) = lower(c.email) and o.id <> c.id);
end;
$$;
revoke all on function reiniciar_demo() from public, anon, authenticated;
grant execute on function reiniciar_demo() to api_garantia;
