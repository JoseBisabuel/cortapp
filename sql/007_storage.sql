-- CortApp · Fase 2 · Imágenes de vitrina (logo, portada, servicios, fotos de
-- barberos). Ejecutar después de 006. Idempotente.
--
-- Bucket PÚBLICO "public-images": cualquiera puede VER las imágenes (salen en
-- el perfil público) pero solo el personal de la barbería puede SUBIR o
-- BORRAR, y solo dentro de su carpeta "<organization_id>/...".
-- El bucket limita tamaño (2 MB) y tipo (JPG, PNG, WebP).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'public-images', 'public-images', true, 2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists public_images_insert on storage.objects;
create policy public_images_insert on storage.objects for insert
  with check (
    bucket_id = 'public-images'
    and (storage.foldername(name))[1] = current_profile_org()::text
    and current_profile_role() in ('owner', 'admin_sede')
  );

drop policy if exists public_images_update on storage.objects;
create policy public_images_update on storage.objects for update
  using (
    bucket_id = 'public-images'
    and (storage.foldername(name))[1] = current_profile_org()::text
    and current_profile_role() in ('owner', 'admin_sede')
  );

drop policy if exists public_images_delete on storage.objects;
create policy public_images_delete on storage.objects for delete
  using (
    bucket_id = 'public-images'
    and (storage.foldername(name))[1] = current_profile_org()::text
    and current_profile_role() in ('owner', 'admin_sede')
  );
