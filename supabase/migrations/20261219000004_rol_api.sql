-- Rol con el que se conecta la API Java (vía el pooler de Supabase).
-- La contraseña NO va en el repo: se fija aparte con un verificador SCRAM y
-- el texto plano vive solo en las variables de entorno cifradas de Vercel.
do $$
begin
  if not exists (select from pg_roles where rolname = 'api_garantia') then
    create role api_garantia login noinherit;
  end if;
end $$;

grant usage on schema public to api_garantia;
grant select, insert, update, delete on all tables in schema public to api_garantia;
grant usage, select on all sequences in schema public to api_garantia;
grant execute on function nuevo_id(text), reiniciar_demo() to api_garantia;

-- RLS sigue activo para anon/authenticated (no ven nada). La API ve todo y
-- aplica el control por rol en su código.
do $$
declare t text;
begin
  foreach t in array array['usuarios','proveedores','viviendas','mantenciones','solicitudes','decisiones',
                           'correcciones','ordenes','alertas','lecturas_sensor','fragmentos_manual','config_agente']
  loop
    execute format('drop policy if exists api_todo on %I', t);
    execute format('create policy api_todo on %I for all to api_garantia using (true) with check (true)', t);
  end loop;
end $$;
