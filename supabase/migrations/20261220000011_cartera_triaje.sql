-- Cartera de la inmobiliaria: cada propietario tiene una vivienda con nosotros.
-- 1) Ficha técnica por vivienda (lo que dicen los planos y especificaciones): el agente
--    la usa junto al manual para decidir si una falla es de garantía o de mantención/mal uso.
-- 2) Triaje del agente: prioridad, si de verdad necesita visita y qué responderle al cliente
--    cuando no la necesita (ahorra viajes de maestros).
-- 3) Diez propietarios de prueba con su vivienda, calendario de mantención y reclamos.
--    Nombres inventados. Las contraseñas NO están aquí: se fijan en la base o desde la app.

alter table viviendas add column if not exists ficha jsonb;

alter table decisiones add column if not exists prioridad text
  check (prioridad in ('urgente', 'alta', 'media', 'baja'));
alter table decisiones add column if not exists requiere_visita boolean not null default true;
alter table decisiones add column if not exists respuesta_cliente text;

-- Fichas tipo: casa de albañilería y departamento de hormigón
create or replace function ficha_tipo(tipo text) returns jsonb
language sql immutable set search_path = '' as $$
  select case when tipo = 'casa' then jsonb_build_object(
    'estructura', 'Albañilería confinada con pilares y cadenas de hormigón armado; radier en primer piso y entrepiso de madera',
    'techumbre', 'Cerchas de madera, cubierta de teja asfáltica, canaletas y bajadas de PVC',
    'agua', 'Red de agua fría y caliente en PPR termofusión; llave de paso general en nicho del antejardín',
    'alcantarillado', 'PVC sanitario con cámara de inspección en patio trasero',
    'gas', 'Gas licuado en cilindros de 45 kg; calefont ionizado de 11 litros en logia',
    'electricidad', 'Tablero con 6 automáticos y protector diferencial de 30 mA junto al acceso',
    'pisos', 'Porcelanato en baños y cocina; piso flotante laminado en dormitorios y living',
    'ventanas', 'PVC con termopanel y burletes de goma',
    'terminaciones', 'Pintura látex en muros, esmalte al agua en baños; puertas enchapadas',
    'planos', jsonb_build_array('Arquitectura planta 1° y 2° piso', 'Cálculo estructural', 'Instalaciones sanitarias', 'Instalación eléctrica TE1', 'Instalación de gas TC6'))
  else jsonb_build_object(
    'estructura', 'Muros y losas de hormigón armado',
    'agua', 'Cobre tipo L; medidor y llave de paso del departamento en el shaft del pasillo',
    'alcantarillado', 'PVC sanitario a ducto vertical del edificio',
    'gas', 'Gas natural de red; calefont de tiro forzado en logia',
    'electricidad', 'Tablero empotrado en la cocina con protector diferencial de 30 mA',
    'pisos', 'Cerámica en baño y cocina; piso flotante en living y dormitorios',
    'ventanas', 'Aluminio con vidrio simple y sello perimetral de silicona',
    'terminaciones', 'Pintura látex, papel mural en dormitorios; puertas enchapadas',
    'planos', jsonb_build_array('Arquitectura planta tipo', 'Cálculo estructural', 'Agua potable y alcantarillado', 'Instalación eléctrica TE1', 'Instalación de gas TC6'))
  end
$$;

alter function reiniciar_demo() rename to reiniciar_demo_nucleo;
revoke all on function reiniciar_demo_nucleo() from public, anon, authenticated, api_garantia;

create or replace function reiniciar_demo() returns void
language plpgsql security definer set search_path = public as $$
declare
  d date := current_date;
  r record;
  sol text;
  dec text;
begin
  create temp table _claves_cartera on commit drop as
    select id, email, telefono, clave_hash from usuarios where id like 'u-prop-%';

  perform reiniciar_demo_nucleo();

  -- Primero las personas (la vivienda apunta a su propietario) y luego sus viviendas
  insert into usuarios (id, nombre, email, rol)
  select 'u-prop-' || lpad(n::text, 2, '0'), nombre, 'propietario' || n || '@demo.cl', 'cliente'
    from (values (1, 'Camila Rojas'), (2, 'Felipe Muñoz'), (3, 'Valentina Díaz'), (4, 'Sebastián Pérez'), (5, 'Javiera Soto'),
                 (6, 'Tomás González'), (7, 'Fernanda Silva'), (8, 'Matías Castro'), (9, 'Catalina Herrera'), (10, 'Nicolás Vargas')) p(n, nombre)
  on conflict (id) do nothing;

  -- Viviendas de la cartera
  insert into viviendas (id, proyecto_id, proyecto_nombre, codigo, direccion, fecha_recepcion, propietario, equipos,
                         propietario_id, comuna, region, m2, fuente, ficha)
  select v.id, v.proy, v.proy_nombre, v.codigo, v.dir, v.recep::date, v.nombre, v.equipos::jsonb,
         v.uid, v.comuna, 'Metropolitana de Santiago', v.m2, 'demo', ficha_tipo(v.tipo)
    from (values
      ('viv-c01', 'proy-aromos', 'Condominio Parque Los Aromos', 'Casa 3',  'Pasaje Los Aromos 1203, Maipú', '2025-03-15', 'Camila Rojas',      'u-prop-01', 'Maipú', 92, 'casa', '[{"tipo":"calefont","marca":"Splendid"}]'),
      ('viv-c02', 'proy-aromos', 'Condominio Parque Los Aromos', 'Casa 8',  'Pasaje Los Aromos 1213, Maipú', '2024-06-10', 'Felipe Muñoz',      'u-prop-02', 'Maipú', 92, 'casa', '[{"tipo":"calefont","marca":"Junkers"}]'),
      ('viv-c03', 'proy-aromos', 'Condominio Parque Los Aromos', 'Casa 12', 'Pasaje Los Aromos 1221, Maipú', '2022-11-20', 'Valentina Díaz',    'u-prop-03', 'Maipú', 92, 'casa', '[{"tipo":"calefont","marca":"Splendid"}]'),
      ('viv-c04', 'proy-aromos', 'Condominio Parque Los Aromos', 'Casa 15', 'Pasaje Los Aromos 1227, Maipú', '2021-05-05', 'Sebastián Pérez',   'u-prop-04', 'Maipú', 104, 'casa', '[{"tipo":"calefont","marca":"Mademsa"}]'),
      ('viv-c05', 'proy-aromos', 'Condominio Parque Los Aromos', 'Casa 21', 'Pasaje Los Aromos 1239, Maipú', '2019-09-01', 'Javiera Soto',      'u-prop-05', 'Maipú', 104, 'casa', '[{"tipo":"calefont","marca":"Junkers"}]'),
      ('viv-c06', 'proy-andino', 'Edificio Mirador Andino',     'Depto 204', 'Av. Vicuña Mackenna 7110, La Florida', '2025-08-01', 'Tomás González',  'u-prop-06', 'La Florida', 58, 'depto', '[{"tipo":"calefont","marca":"Neckar"}]'),
      ('viv-c07', 'proy-andino', 'Edificio Mirador Andino',     'Depto 305', 'Av. Vicuña Mackenna 7110, La Florida', '2024-01-20', 'Fernanda Silva',  'u-prop-07', 'La Florida', 58, 'depto', '[{"tipo":"calefont","marca":"Neckar"}]'),
      ('viv-c08', 'proy-andino', 'Edificio Mirador Andino',     'Depto 410', 'Av. Vicuña Mackenna 7110, La Florida', '2023-04-12', 'Matías Castro',   'u-prop-08', 'La Florida', 64, 'depto', '[{"tipo":"calefont","marca":"Splendid"}]'),
      ('viv-c09', 'proy-andino', 'Edificio Mirador Andino',     'Depto 512', 'Av. Vicuña Mackenna 7110, La Florida', '2022-02-28', 'Catalina Herrera','u-prop-09', 'La Florida', 64, 'depto', '[{"tipo":"calefont","marca":"Neckar"}]'),
      ('viv-c10', 'proy-andino', 'Edificio Mirador Andino',     'Depto 701', 'Av. Vicuña Mackenna 7110, La Florida', '2026-02-10', 'Nicolás Vargas',  'u-prop-10', 'La Florida', 72, 'depto', '[{"tipo":"calefont","marca":"Junkers"}]')
    ) as v(id, proy, proy_nombre, codigo, dir, recep, nombre, uid, comuna, m2, tipo, equipos)
  on conflict (id) do nothing;

  -- Las viviendas del núcleo también tienen ficha
  update viviendas set ficha = ficha_tipo(case when codigo ilike 'casa%' then 'casa' else 'depto' end) where ficha is null;


  update usuarios set vivienda_id = 'viv-c' || substr(id, 8) where id like 'u-prop-%';

  update usuarios u set email = c.email, telefono = c.telefono, clave_hash = c.clave_hash
    from _claves_cartera c
   where u.id = c.id
     and not exists (select 1 from usuarios o where lower(o.email) = lower(c.email) and o.id <> c.id);

  -- Calendario de mantención: lo que el manual deja al propietario y la revisión anual de la inmobiliaria.
  -- Algunas tareas quedan atrasadas para que se vean las alertas.
  for r in select id, codigo ilike 'casa%' as casa, row_number() over (order by id) as i from viviendas where id like 'viv-c%' loop
    insert into mantenciones (vivienda_id, tarea, responsable, fecha, hecha) values
      (r.id, 'Limpiar sifones de lavaplatos, lavamanos y ducha', 'propietario', d - (r.i * 3)::int, r.i % 3 = 0),
      (r.id, 'Revisar y renovar sellos de silicona en tina, ducha y lavaplatos', 'propietario', d + (r.i * 4)::int, false),
      (r.id, 'Mantención del calefont por técnico certificado SEC', 'propietario', d + (20 + r.i * 6)::int, false),
      (r.id, 'Probar el protector diferencial con su botón de prueba', 'propietario', d + 7, false),
      (r.id, 'Ventilar a diario y secar la condensación de los vidrios', 'propietario', d + 2, false),
      (r.id, 'Revisión de postventa al año de la entrega', 'inmobiliaria', d + (35 + r.i * 5)::int, false);
    if r.casa then
      insert into mantenciones (vivienda_id, tarea, responsable, fecha, hecha) values
        (r.id, 'Limpiar canaletas y bajadas de agua lluvia antes del invierno', 'propietario', d - 10 + r.i::int, false);
    end if;
  end loop;

  -- Reclamos ya triados por el agente (para ver la bandeja con prioridades) y dos sin analizar,
  -- para mostrar el análisis en vivo.
  for r in select * from (values
      ('viv-c04', 'Sale agua bajo el lavaplatos cada vez que se usa y el mueble ya está hinchado', 'instalacion', true, 'alta', true, null,
       'Filtración en la red de agua bajo el lavaplatos. Instalaciones tienen 5 años de garantía (recepción 05-05-2021): sigue cubierta.', 1, 'constructora', 65000, 0.91, false),
      ('viv-c05', 'Apareció una grieta diagonal en el muro del dormitorio y cada semana está más larga', 'estructura', true, 'urgente', true, null,
       'Grieta diagonal que avanza en muro de albañilería: posible falla estructural. Garantía de estructura de 10 años vigente.', 1, 'constructora', 450000, 0.86, true),
      ('viv-c10', 'El enchufe de la cocina hace chispas cuando conecto el hervidor', 'instalacion', true, 'urgente', true, null,
       'Chispas en enchufe: riesgo eléctrico. Instalación eléctrica con garantía de 5 años desde 10-02-2026.', 1, 'constructora', 35000, 0.93, false),
      ('viv-c01', 'Se ve una línea diagonal en la cerámica del baño al lado de la ducha', 'terminacion', true, 'media', true, null,
       'Fisura en cerámica de zona húmeda: terminación con 3 años de garantía desde 15-03-2025, vigente. No compromete estructura.', 3, 'constructora', 48000, 0.82, false),
      ('viv-c06', 'La puerta del baño roza el marco y cuesta cerrarla', 'terminacion', true, 'baja', true, null,
       'Puerta descuadrada: ajuste de bisagras. Terminación con garantía vigente (recepción 01-08-2025).', 7, 'constructora', 15000, 0.88, false),
      ('viv-c07', 'Salen manchas negras de hongos en el marco de la ventana del dormitorio', 'mantencion_propietario', false, 'baja', false,
       'Las manchas son hongos por condensación, algo que el manual deja a cargo del propietario. Ventile 15 minutos cada mañana, seque los vidrios y limpie el marco con agua y cloro diluido (1 a 10). Si vuelve a aparecer en 30 días, nos avisa y lo revisamos.',
       'Hongos por condensación en ventana de aluminio con vidrio simple: el manual lo asigna a mantención del propietario. Se resuelve con instrucciones, sin visita.', 7, 'propietario', null, 0.9, true),
      ('viv-c08', 'Cerré fuerte la ventana del living y se trizó el vidrio', 'mal_uso', false, 'media', false,
       'Un vidrio trizado por un golpe al cerrar no lo cubre la garantía. Para su seguridad no abra esa ventana; le enviamos el contacto de vidrieros de la zona.',
       'Daño por golpe declarado por el ocupante: mal uso, no cubierto. Cambio de vidrio a cargo del propietario.', 3, 'propietario', 40000, 0.95, true),
      ('viv-c03', 'La pintura del living se está soltando cerca de la ventana', 'terminacion', false, 'baja', false,
       'La garantía de terminaciones (3 años) venció el 20-11-2025. Le recomendamos secar la condensación de la ventana, que es lo que suelta la pintura, y repintar con látex lavable.',
       'Pintura dañada por humedad de condensación; garantía de terminaciones vencida el 20-11-2025.', 7, 'propietario', null, 0.84, true)
    ) as t(viv, descr, cat, cubierta, prio, visita, respuesta, motivo, dias, resp, costo, conf, aprobacion)
  loop
    insert into solicitudes (vivienda_id, descripcion, disponibilidad, estado, creada_en, urgente, motivo_urgencia)
    values (r.viv, r.descr, 'Lunes a viernes después de las 15:00', 'en_analisis', now() - interval '1 day',
            r.prio = 'urgente', case when r.prio = 'urgente' then 'El agente la marcó urgente' end)
    returning id into sol;
    insert into decisiones (solicitud_id, estado, categoria, cubierta, vence_garantia, responsable, fecha_propuesta,
                            requiere_aprobacion, motivos_aprobacion, motivo, costo_estimado, confianza, modelo,
                            prioridad, requiere_visita, respuesta_cliente)
    values (sol, case when r.aprobacion then 'pendiente' else 'automatica' end, r.cat, r.cubierta, null, r.resp,
            d + r.dias, r.aprobacion,
            case when r.aprobacion then jsonb_build_array(case when r.cat = 'estructura' then 'Falla de estructura: siempre la revisa una persona'
                                                              else 'Garantía rechazada o no aplica: lo confirma una persona' end)
                 else '[]'::jsonb end,
            r.motivo, r.costo, r.conf, 'demo', r.prio, r.visita, r.respuesta)
    returning id into dec;
    update solicitudes set decision_id = dec, estado = case when r.aprobacion then 'pendiente_aprobacion' else 'asignada' end where id = sol;
  end loop;

  insert into solicitudes (vivienda_id, descripcion, disponibilidad, estado, creada_en) values
    ('viv-c02', 'El calefont se apaga solo a los pocos minutos de abrir el agua caliente', 'Sábado en la mañana', 'en_analisis', now() - interval '2 hours'),
    ('viv-c09', 'La llave de la ducha gotea toda la noche aunque la cierre fuerte', 'Martes o jueves todo el día', 'en_analisis', now() - interval '30 minutes');
end;
$$;

revoke all on function reiniciar_demo() from public, anon, authenticated;
grant execute on function reiniciar_demo() to api_garantia;

select reiniciar_demo();
