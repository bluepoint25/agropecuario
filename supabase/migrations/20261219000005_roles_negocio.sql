-- Roles de negocio: superadmin, admin, trabajador y cliente.
-- La API mapea trabajador -> postventa/constructora y cliente -> propietario.
alter table usuarios drop constraint if exists usuarios_rol_check;
update usuarios set rol = 'trabajador' where rol in ('inmobiliaria', 'constructora', 'proveedor');
update usuarios set rol = 'cliente' where rol = 'propietario';
alter table usuarios add constraint usuarios_rol_check check (rol in ('superadmin','admin','trabajador','cliente'));

create or replace function reiniciar_demo() returns void
language plpgsql security definer set search_path = public as $$
declare
  d date := current_date;
  i int;
begin
  truncate correcciones, ordenes, decisiones, solicitudes, alertas, lecturas_sensor,
           mantenciones, viviendas, proveedores, usuarios, fragmentos_manual, config_agente
           restart identity cascade;

  insert into usuarios (id, nombre, email, rol, empresa_id, vivienda_id) values
    ('u-superadmin', 'Superadmin Demo', 'superadmin@demo.cl', 'superadmin', null, null),
    ('u-admin', 'Admin Demo', 'admin@demo.cl', 'admin', null, null),
    ('u-trabajador', 'Carla Rojas', 'trabajador@demo.cl', 'trabajador', 'inm-1', null),
    ('u-cliente', 'Matías Fuentes', 'cliente@demo.cl', 'cliente', null, 'viv-504');

  insert into proveedores (id, nombre, tipo, especialidad, reaperturas) values
    ('prov-1', 'Constructora Andes', 'constructora', 'Obra gruesa y terminaciones', 1),
    ('prov-2', 'Gasfitería Sur', 'subcontratista', 'Sanitarias y gas', 0),
    ('prov-3', 'Aluminios Cordillera', 'subcontratista', 'Ventanas', 2);

  insert into viviendas (id, proyecto_id, proyecto_nombre, codigo, direccion, fecha_recepcion, propietario, arrendatario, equipos) values
    ('viv-504', 'proy-aromos', 'Edificio Los Aromos', 'Torre A - 504', 'Av. Los Aromos 1200, Ñuñoa', '2024-03-01', 'Matías Fuentes', null,
      '[{"tipo":"calefont","marca":"Splendid","instaladoEn":"2024-02-10","mantencionCadaMeses":12},
        {"tipo":"ventanas de aluminio","marca":"Indalum","instaladoEn":"2024-01-20","mantencionCadaMeses":12}]'),
    ('viv-302', 'proy-aromos', 'Edificio Los Aromos', 'Torre A - 302', 'Av. Los Aromos 1200, Ñuñoa', '2024-03-01', 'Paula Herrera', 'Diego Soto',
      '[{"tipo":"calefont","marca":"Splendid","instaladoEn":"2024-02-10","mantencionCadaMeses":12}]'),
    ('viv-1101', 'proy-quillay', 'Condominio El Quillay', 'Casa 11', 'Camino El Quillay 455, Puente Alto', '2024-01-15', 'Rodrigo Muñoz', null,
      '[{"tipo":"termo eléctrico","marca":"Rheem","instaladoEn":"2023-12-01","mantencionCadaMeses":12}]'),
    ('viv-0702', 'proy-quillay', 'Condominio El Quillay', 'Casa 7', 'Camino El Quillay 455, Puente Alto', '2022-08-20', 'Javiera Pino', null, '[]');

  insert into mantenciones (id, vivienda_id, tarea, responsable, fecha, hecha) values
    ('m-1', 'viv-504', 'Limpiar rieles y desagües de ventanas', 'propietario', d + 9, false),
    ('m-2', 'viv-504', 'Mantención anual del calefont (técnico certificado SEC)', 'propietario', '2027-02-10', false),
    ('m-3', 'viv-504', 'Revisar sellos de silicona en ducha y lavaplatos', 'propietario', '2027-03-01', false),
    ('m-4', 'viv-504', 'Ventilar baños y cocina a diario para evitar hongos', 'propietario', d - 18, true);

  insert into solicitudes (id, vivienda_id, descripcion, foto_key, disponibilidad, estado, creada_en, decision_id, orden_id) values
    ('sol-000', 'viv-504', 'Ventana del dormitorio no cierra bien.', null, 'Lunes a viernes después de las 18:00', 'agendada', now() - interval '4 days', 'dec-000', 'ord-002'),
    ('sol-001', 'viv-302', 'Apareció una grieta diagonal en el muro del living, cerca de la ventana. Mide como 40 cm.', null, 'Sábados en la mañana', 'pendiente_aprobacion', now() - interval '3 days', 'dec-001', null),
    ('sol-002', 'viv-1101', 'Gotea la llave del lavamanos del baño principal.', null, 'Tardes', 'asignada', now() - interval '4 days', 'dec-002', 'ord-001'),
    ('sol-003', 'viv-0702', 'Se soltó el guardapolvo de la cocina y hay una fisura en la pintura del pasillo.', null, 'Cualquier día', 'pendiente_aprobacion', now() - interval '2 days', 'dec-003', null);

  insert into decisiones (id, solicitud_id, estado, creada_en, categoria, cubierta, vence_garantia, responsable, fecha_propuesta,
                          requiere_aprobacion, motivos_aprobacion, motivo, cita, costo_estimado, confianza, modelo) values
    ('dec-000', 'sol-000', 'automatica', now() - interval '4 days', 'instalacion', true, '2029-03-01', 'constructora', d + 2, false, '[]',
     'Ajuste de carro y cierre de ventana de aluminio: instalación dentro de garantía.',
     '{"documento":"manual-propietario","pagina":14,"texto":"Instalaciones: redes de agua potable, alcantarillado, gas, electricidad, grifería y artefactos sanitarios. Garantía de 5 años."}',
     40000, 0.9, 'claude-opus-5-5'),
    ('dec-001', 'sol-001', 'pendiente', now() - interval '3 days', 'estructura', true, '2034-03-01', 'constructora', d + 3, true,
     '["Falla de estructura: siempre la revisa una persona"]',
     'Grieta diagonal en muro cerca de un vano: patrón compatible con falla estructural. Requiere visita de ingeniería.',
     '{"documento":"manual-propietario","pagina":22,"texto":"Las fisuras diagonales en muros deben ser informadas de inmediato a la inmobiliaria."}',
     null, 0.74, 'claude-opus-5-5'),
    ('dec-002', 'sol-002', 'automatica', now() - interval '4 days', 'instalacion', true, '2029-01-15', 'subcontratista:prov-2', d + 1, false, '[]',
     'Filtración en grifería de baño: instalación sanitaria dentro de garantía. Se asigna al subcontratista de gasfitería.',
     '{"documento":"manual-propietario","pagina":14,"texto":"Grifería y artefactos sanitarios: garantía de instalaciones."}',
     35000, 0.91, 'claude-opus-5-5'),
    ('dec-003', 'sol-003', 'pendiente', now() - interval '2 days', 'terminacion', false, '2025-08-20', 'propietario', null, true,
     '["Garantía de terminaciones vencida: rechazo lo confirma una persona"]',
     'Guardapolvo y pintura son terminaciones. La garantía de 3 años venció el 20-08-2025.',
     '{"documento":"manual-propietario","pagina":9,"texto":"Terminaciones: pinturas, guardapolvos, cerámicas."}',
     null, 0.88, 'claude-opus-5-5');

  insert into ordenes (id, solicitud_id, decision_id, vivienda_codigo, descripcion, categoria, diagnostico, responsable, estado,
                       fecha_propuesta, fecha_visita, creada_en) values
    ('ord-001', 'sol-002', 'dec-002', 'Casa 11', 'Gotea la llave del lavamanos del baño principal.', 'instalacion',
     'Filtración en grifería de baño: instalación sanitaria dentro de garantía. Se asigna al subcontratista de gasfitería.',
     'subcontratista:prov-2', 'asignada', d + 1, null, now() - interval '4 days'),
    ('ord-002', 'sol-000', 'dec-000', 'Torre A - 504', 'Ventana del dormitorio no cierra bien.', 'instalacion',
     'Ajuste de carro y cierre de ventana de aluminio.', 'constructora', 'agendada', d + 2, d + 2, now() - interval '4 days');

  insert into alertas (vivienda_id, tipo, severidad, mensaje, fecha) values
    ('viv-1101', 'garantia_por_vencer', 'advertencia', 'La garantía de terminaciones vence el 15-01-2027 (en menos de 30 días).', '2027-01-15'),
    ('viv-504', 'mantencion_proxima', 'info', 'Mantención anual del calefont: corresponde en febrero.', '2027-02-10'),
    ('viv-302', 'sensor_fuera_de_rango', 'critica', 'Humedad del baño en 84% por tres días seguidos (umbral 70%). Posible filtración o falta de ventilación.', d);

  for i in 0..6 loop
    insert into lecturas_sensor (vivienda_id, tipo, valor, unidad, umbral, medida_en) values
      ('viv-302', 'humedad', (array[62,66,71,79,83,84,84])[i+1], '%', 70, (d - (6 - i)) + time '09:00'),
      ('viv-504', 'humedad', (array[55,54,57,56,58,55,56])[i+1], '%', 70, (d - (6 - i)) + time '09:00'),
      ('viv-1101', 'consumo_agua', (array[310,295,320,300,305,315,298])[i+1], 'L/día', 600, (d - (6 - i)) + time '09:00');
  end loop;

  insert into fragmentos_manual (documento, pagina, texto) values
    ('manual-propietario', 9, 'Terminaciones: pinturas, guardapolvos, cerámicas, papeles murales y quincallería. Garantía de 3 años desde la recepción definitiva.'),
    ('manual-propietario', 14, 'Instalaciones: redes de agua potable, alcantarillado, gas, electricidad, grifería y artefactos sanitarios. Garantía de 5 años.'),
    ('manual-propietario', 17, 'Sellos de silicona en zonas húmedas: el propietario debe revisarlos y renovarlos cada 12 meses. Su deterioro no es falla de construcción.'),
    ('manual-propietario', 19, 'Condensación y hongos: ventilar a diario. La humedad por falta de ventilación se considera mantención del propietario.'),
    ('manual-propietario', 22, 'Las fisuras diagonales en muros y losas deben ser informadas de inmediato. Las fisuras capilares en pintura son normales por retracción.'),
    ('manual-propietario', 25, 'Calefont: mantención anual por técnico certificado SEC. Sin mantención, la garantía del equipo puede perderse.'),
    ('manual-propietario', 28, 'Estructura: fundaciones, muros soportantes, losas, vigas y pilares. Garantía de 10 años desde la recepción definitiva.'),
    ('manual-propietario', 31, 'Daños por mal uso, golpes, perforaciones o modificaciones hechas por el propietario no están cubiertos por la garantía.');

  insert into config_agente (id, datos) values
    (1, '{"umbralConfianza":0.7,"montoMaximoSinAprobacion":150000,"diasAvisoGarantia":30,"plazosGarantiaAnios":{"terminacion":3,"instalacion":5,"estructura":10}}');
end;
$$;

revoke all on function reiniciar_demo() from public, anon, authenticated;
revoke all on function nuevo_id(text) from anon, authenticated;

select reiniciar_demo();
