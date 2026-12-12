-- Permite eliminar cuentas sin perder el historial de solicitudes.
--
-- `solicitante_id` estaba declarado `not null ... on delete restrict`, así que
-- al borrar un usuario que había creado solicitudes de compra, mantenimiento o
-- descarte, el borrado en cascada desde auth.users -> perfiles fallaba y
-- GoTrue devolvía "Database error deleting user".
--
-- Se alinea con el resto del esquema (auditor_id, creado_por, revisado_por):
-- al eliminar el perfil la solicitud se conserva y queda sin solicitante.

alter table public.solicitudes_compra
  alter column solicitante_id drop not null;

alter table public.solicitudes_compra
  drop constraint if exists solicitudes_compra_solicitante_id_fkey;

alter table public.solicitudes_compra
  add constraint solicitudes_compra_solicitante_id_fkey
  foreign key (solicitante_id) references public.perfiles (id) on delete set null;

alter table public.solicitudes_mantenimiento
  alter column solicitante_id drop not null;

alter table public.solicitudes_mantenimiento
  drop constraint if exists solicitudes_mantenimiento_solicitante_id_fkey;

alter table public.solicitudes_mantenimiento
  add constraint solicitudes_mantenimiento_solicitante_id_fkey
  foreign key (solicitante_id) references public.perfiles (id) on delete set null;

alter table public.solicitudes_descarte
  alter column solicitante_id drop not null;

alter table public.solicitudes_descarte
  drop constraint if exists solicitudes_descarte_solicitante_id_fkey;

alter table public.solicitudes_descarte
  add constraint solicitudes_descarte_solicitante_id_fkey
  foreign key (solicitante_id) references public.perfiles (id) on delete set null;
