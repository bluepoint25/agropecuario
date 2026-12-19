-- Fotos de solicitudes y de cierre. Privado: solo se sube y se lee con URLs firmadas que emite la API.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('archivos', 'archivos', false, 10485760, array['image/jpeg','image/png','image/webp','image/heic'])
on conflict (id) do nothing;
