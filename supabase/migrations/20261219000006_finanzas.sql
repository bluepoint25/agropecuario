-- Finanzas de postventa: quién paga cada reclamo, el costo real y el estado
-- del gasto que asume la inmobiliaria.
--
-- Quién paga (la regla vive en la vista; postventa puede fijarlo a mano):
--   1. Mantención del propietario o mal uso       -> propietario (manual del propietario)
--   2. Garantía vencida                           -> propietario (LGUC art. 18)
--   3. Terminación en garantía (retoques)         -> inmobiliaria (su equipo de postventa)
--   4. Instalación o estructura del subcontrato   -> subcontratista (la inmobiliaria repite contra él)
--   5. Resto en garantía                          -> constructora

alter table decisiones
  add column if not exists pagador_manual text
    check (pagador_manual in ('inmobiliaria','constructora','subcontratista','propietario')),
  add column if not exists costo_real int check (costo_real >= 0),
  add column if not exists gasto_estado text not null default 'por_aprobar'
    check (gasto_estado in ('por_aprobar','aprobado','enviado','pagado')),
  add column if not exists nota_finanzas text;

create or replace view finanzas_reclamos with (security_invoker = true) as
select
  s.id as solicitud_id, d.id as decision_id, s.vivienda_id, v.codigo as vivienda_codigo, v.proyecto_nombre,
  s.descripcion, s.creada_en, s.estado as estado_solicitud, d.estado as estado_decision,
  d.categoria, d.cubierta, d.vence_garantia, d.responsable, d.costo_estimado, d.costo_real, d.gasto_estado,
  d.nota_finanzas, d.cita, d.motivo,
  o.id as orden_id, o.estado as estado_orden, o.fecha_visita, o.cerrada_en,
  coalesce(d.pagador_manual,
    case
      when d.categoria in ('mantencion_propietario','mal_uso') then 'propietario'
      when not d.cubierta then 'propietario'
      when d.categoria = 'terminacion' then 'inmobiliaria'
      when d.responsable like 'subcontratista%' then 'subcontratista'
      else 'constructora'
    end) as pagador,
  case
    when d.pagador_manual is not null then 'Asignado por postventa'
    when d.categoria = 'mantencion_propietario' then 'Mantención del propietario según el manual'
    when d.categoria = 'mal_uso' then 'Daño por mal uso: no lo cubre la garantía'
    when not d.cubierta then 'Garantía vencida (LGUC art. 18)'
    when d.categoria = 'terminacion' then 'Retoque de terminación en garantía: lo absorbe la inmobiliaria'
    when d.responsable like 'subcontratista%' then 'Falla de su especialidad: la inmobiliaria repite el costo'
    else 'Obra de la constructora dentro de garantía'
  end as regla
from decisiones d
join solicitudes s on s.id = d.solicitud_id
join viviendas v on v.id = s.vivienda_id
left join ordenes o on o.id = s.orden_id
where d.estado <> 'rechazada';

grant select on finanzas_reclamos to api_garantia;
revoke all on finanzas_reclamos from anon, authenticated;

-- Historial cerrado para que Finanzas muestre datos de los últimos meses.
alter function reiniciar_demo() rename to reiniciar_demo_base;
revoke all on function reiniciar_demo_base() from public, anon, authenticated, api_garantia;

create or replace function reiniciar_demo() returns void
language plpgsql security definer set search_path = public as $$
declare
  d date := current_date;
begin
  perform reiniciar_demo_base();

  insert into solicitudes (id, vivienda_id, descripcion, disponibilidad, estado, creada_en, decision_id, orden_id) values
    ('sol-h01', 'viv-504', 'Pintura descascarada en el cielo del baño.', 'Mañanas', 'cerrada', d - 78, 'dec-h01', 'ord-h01'),
    ('sol-h02', 'viv-1101', 'Filtración bajo el lavaplatos, el mueble está húmedo.', 'Tardes', 'cerrada', d - 64, 'dec-h02', 'ord-h02'),
    ('sol-h03', 'viv-302', 'Cerámicas sueltas en el piso de la cocina.', 'Sábados', 'cerrada', d - 41, 'dec-h03', 'ord-h03'),
    ('sol-h04', 'viv-0702', 'Hongos en el silicón de la ducha.', 'Cualquier día', 'cerrada', d - 35, 'dec-h04', null),
    ('sol-h05', 'viv-504', 'Ventana del living deja pasar agua cuando llueve.', 'Lunes a viernes', 'cerrada', d - 22, 'dec-h05', 'ord-h05'),
    ('sol-h06', 'viv-1101', 'La puerta del dormitorio quedó descuadrada y no cierra.', 'Tardes', 'cerrada', d - 12, 'dec-h06', 'ord-h06');

  insert into decisiones (id, solicitud_id, estado, creada_en, categoria, cubierta, vence_garantia, responsable, fecha_propuesta,
                          requiere_aprobacion, motivos_aprobacion, motivo, cita, costo_estimado, costo_real, gasto_estado,
                          confianza, modelo) values
    ('dec-h01', 'sol-h01', 'automatica', d - 78, 'terminacion', true, '2027-03-01', 'constructora', d - 74, false, '[]',
     'Pintura en zona húmeda dentro de los 3 años de terminaciones: retoque de postventa.',
     '{"documento":"manual-propietario","pagina":9,"texto":"Terminaciones: pinturas, guardapolvos, cerámicas, papeles murales y quincallería. Garantía de 3 años desde la recepción definitiva."}',
     45000, 52000, 'pagado', 0.92, 'claude-opus-5-5'),
    ('dec-h02', 'sol-h02', 'automatica', d - 64, 'instalacion', true, '2029-01-15', 'subcontratista:prov-2', d - 62, false, '[]',
     'Filtración en red de desagüe: instalación sanitaria en garantía, especialidad de gasfitería.',
     '{"documento":"manual-propietario","pagina":14,"texto":"Instalaciones: redes de agua potable, alcantarillado, gas, electricidad, grifería y artefactos sanitarios. Garantía de 5 años."}',
     38000, 38000, 'enviado', 0.9, 'claude-opus-5-5'),
    ('dec-h03', 'sol-h03', 'aprobada', d - 41, 'terminacion', true, '2027-03-01', 'constructora', d - 37, true,
     '["Costo estimado sobre el monto sin aprobación"]',
     'Cerámicas sueltas: terminación en garantía. Requiere reposición de 2 m².',
     '{"documento":"manual-propietario","pagina":9,"texto":"Terminaciones: pinturas, guardapolvos, cerámicas, papeles murales y quincallería. Garantía de 3 años desde la recepción definitiva."}',
     160000, 174000, 'por_aprobar', 0.86, 'claude-opus-5-5'),
    ('dec-h04', 'sol-h04', 'automatica', d - 35, 'mantencion_propietario', true, '2027-08-20', 'propietario', null, false, '[]',
     'Los sellos de silicona se renuevan cada 12 meses: mantención del propietario.',
     '{"documento":"manual-propietario","pagina":17,"texto":"Sellos de silicona en zonas húmedas: el propietario debe revisarlos y renovarlos cada 12 meses. Su deterioro no es falla de construcción."}',
     null, null, 'por_aprobar', 0.95, 'claude-opus-5-5'),
    ('dec-h05', 'sol-h05', 'automatica', d - 22, 'instalacion', true, '2029-03-01', 'constructora', d - 19, false, '[]',
     'Infiltración por ventana de aluminio: sello perimetral de instalación en garantía.',
     '{"documento":"manual-propietario","pagina":14,"texto":"Instalaciones: redes de agua potable, alcantarillado, gas, electricidad, grifería y artefactos sanitarios. Garantía de 5 años."}',
     60000, 60000, 'aprobado', 0.89, 'claude-opus-5-5'),
    ('dec-h06', 'sol-h06', 'automatica', d - 12, 'terminacion', true, '2027-01-15', 'constructora', d - 9, false, '[]',
     'Puerta descuadrada: quincallería y ajuste de terminaciones en garantía.',
     '{"documento":"manual-propietario","pagina":9,"texto":"Terminaciones: pinturas, guardapolvos, cerámicas, papeles murales y quincallería. Garantía de 3 años desde la recepción definitiva."}',
     30000, 28000, 'aprobado', 0.91, 'claude-opus-5-5');

  insert into ordenes (id, solicitud_id, decision_id, vivienda_codigo, descripcion, categoria, diagnostico, responsable, estado,
                       fecha_propuesta, fecha_visita, observaciones, creada_en, cerrada_en) values
    ('ord-h01', 'sol-h01', 'dec-h01', 'Torre A - 504', 'Pintura descascarada en el cielo del baño.', 'terminacion',
     'Retoque de pintura con anti-hongos.', 'constructora', 'cerrada', d - 74, d - 74, 'Se lijó y repintó 3 m².', d - 78, d - 74),
    ('ord-h02', 'sol-h02', 'dec-h02', 'Casa 11', 'Filtración bajo el lavaplatos.', 'instalacion',
     'Cambio de sifón y sello de desagüe.', 'subcontratista:prov-2', 'cerrada', d - 62, d - 61, 'Sifón reemplazado, sin filtración.', d - 64, d - 61),
    ('ord-h03', 'sol-h03', 'dec-h03', 'Torre A - 302', 'Cerámicas sueltas en la cocina.', 'terminacion',
     'Reposición de cerámicas.', 'constructora', 'cerrada', d - 37, d - 36, 'Se repusieron 2,3 m² de cerámica.', d - 41, d - 35),
    ('ord-h05', 'sol-h05', 'dec-h05', 'Torre A - 504', 'Ventana del living con infiltración.', 'instalacion',
     'Resellado perimetral de ventana.', 'constructora', 'cerrada', d - 19, d - 19, 'Prueba de agua sin infiltración.', d - 22, d - 19),
    ('ord-h06', 'sol-h06', 'dec-h06', 'Casa 11', 'Puerta del dormitorio descuadrada.', 'terminacion',
     'Ajuste de bisagras y cepillado de hoja.', 'constructora', 'cerrada', d - 9, d - 9, 'Puerta cierra correctamente.', d - 12, d - 9);
end;
$$;

revoke all on function reiniciar_demo() from public, anon, authenticated;
grant execute on function reiniciar_demo() to api_garantia;

select reiniciar_demo();
