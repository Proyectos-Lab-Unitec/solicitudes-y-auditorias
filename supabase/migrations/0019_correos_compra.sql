-- Correos de notificación de compras e historial de envíos.
--
-- `correos_compra` es la lista que administra el admin: cada solicitud nueva
-- se notifica a todos los correos activos y se envía una confirmación al
-- solicitante.
--
-- `correos_solicitud` es un historial append-only (solo lectura para el admin)
-- con el resultado de cada envío. Las escrituras las hace el backend con
-- service_role.

create table if not exists public.correos_compra (
  id uuid primary key default gen_random_uuid(),
  correo text not null,
  activo boolean not null default true,
  creado_por uuid references public.perfiles (id) on delete set null,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create unique index if not exists correos_compra_correo_unico
  on public.correos_compra (lower(correo));

alter table public.correos_compra
  drop constraint if exists correos_compra_correo_check;

alter table public.correos_compra
  add constraint correos_compra_correo_check
  check (char_length(correo) between 5 and 160);

drop trigger if exists correos_compra_actualizado_en on public.correos_compra;
create trigger correos_compra_actualizado_en
  before update on public.correos_compra
  for each row execute function public.tocar_actualizado_en();

alter table public.correos_compra enable row level security;

drop policy if exists "correos_compra_select" on public.correos_compra;
create policy "correos_compra_select"
  on public.correos_compra for select
  to authenticated
  using (public.es_admin());

drop policy if exists "correos_compra_insert" on public.correos_compra;
create policy "correos_compra_insert"
  on public.correos_compra for insert
  to authenticated
  with check (public.es_admin());

drop policy if exists "correos_compra_update" on public.correos_compra;
create policy "correos_compra_update"
  on public.correos_compra for update
  to authenticated
  using (public.es_admin())
  with check (public.es_admin());

drop policy if exists "correos_compra_delete" on public.correos_compra;
create policy "correos_compra_delete"
  on public.correos_compra for delete
  to authenticated
  using (public.es_admin());

grant select, insert, update, delete on public.correos_compra
  to authenticated;
grant all on public.correos_compra to service_role;

-- ---------------------------------------------------------------------------
-- Historial de envíos
-- ---------------------------------------------------------------------------

create table if not exists public.correos_solicitud (
  id uuid primary key default gen_random_uuid(),
  solicitud_id uuid not null
    references public.solicitudes_compra (id) on delete cascade,
  tipo text not null,
  destinatario text not null,
  asunto text not null,
  adjunto boolean not null default true,
  estado text not null,
  error text,
  creado_en timestamptz not null default now()
);

alter table public.correos_solicitud
  drop constraint if exists correos_solicitud_tipo_check;

alter table public.correos_solicitud
  add constraint correos_solicitud_tipo_check
  check (tipo in ('notificacion', 'confirmacion', 'manual'));

alter table public.correos_solicitud
  drop constraint if exists correos_solicitud_estado_check;

alter table public.correos_solicitud
  add constraint correos_solicitud_estado_check
  check (estado in ('enviado', 'error'));

create index if not exists correos_solicitud_solicitud_idx
  on public.correos_solicitud (solicitud_id, creado_en desc);

alter table public.correos_solicitud enable row level security;

-- Append-only: el backend escribe con service_role; el admin solo lee.
drop policy if exists "correos_solicitud_select" on public.correos_solicitud;
create policy "correos_solicitud_select"
  on public.correos_solicitud for select
  to authenticated
  using (public.es_admin());

grant select on public.correos_solicitud to authenticated;
grant all on public.correos_solicitud to service_role;
