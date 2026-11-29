-- Solicitudes de compra con varias líneas por solicitud.
--
-- La cabecera guarda laboratorio, justificación y estado. El detalle guarda
-- cada ítem con su cantidad. Se guardan snapshots de laboratorio, ítem y
-- unidad para que el borrado físico del catálogo no rompa el historial.
--
-- Las escrituras pasan por funciones transaccionales ejecutadas solo por
-- service_role desde Server Actions. `authenticated` solo recibe SELECT:
-- así no se pueden crear cabeceras sin líneas ni falsear estados por REST.

create sequence if not exists public.solicitudes_compra_codigo_seq;

create table if not exists public.solicitudes_compra (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique default (
    'SC-' || to_char(now() at time zone 'America/El_Salvador', 'YYYY') || '-' ||
    lpad(nextval('public.solicitudes_compra_codigo_seq')::text, 4, '0')
  ),
  laboratorio_id uuid references public.laboratorios (id) on delete set null,
  laboratorio_nombre text not null,
  justificacion text not null
    check (char_length(justificacion) between 10 and 1000),
  estado text not null default 'pendiente'
    check (estado in ('pendiente', 'devuelta', 'aprobada', 'rechazada', 'cancelada')),
  comentario_admin text,
  solicitante_id uuid not null references public.perfiles (id) on delete restrict,
  revisado_por uuid references public.perfiles (id) on delete set null,
  revisado_en timestamptz,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create index if not exists idx_solicitudes_compra_estado
  on public.solicitudes_compra (estado, creado_en desc);

create index if not exists idx_solicitudes_compra_solicitante
  on public.solicitudes_compra (solicitante_id, creado_en desc);

create index if not exists idx_solicitudes_compra_laboratorio
  on public.solicitudes_compra (laboratorio_id);

create table if not exists public.solicitudes_compra_detalle (
  id uuid primary key default gen_random_uuid(),
  solicitud_id uuid not null references public.solicitudes_compra (id) on delete cascade,
  item_id uuid references public.catalogo_compra (id) on delete set null,
  item_nombre text not null,
  item_unidad text not null,
  cantidad numeric(12,2) not null check (cantidad > 0 and cantidad <= 9999),
  orden int not null default 0,
  creado_en timestamptz not null default now()
);

create unique index if not exists solicitudes_compra_detalle_item_unico
  on public.solicitudes_compra_detalle (solicitud_id, item_id)
  where item_id is not null;

create index if not exists idx_solicitudes_compra_detalle_solicitud
  on public.solicitudes_compra_detalle (solicitud_id, orden);

create index if not exists idx_solicitudes_compra_detalle_item
  on public.solicitudes_compra_detalle (item_id);

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.solicitudes_compra enable row level security;
alter table public.solicitudes_compra_detalle enable row level security;

drop policy if exists "solicitudes_compra_select_admin_consultor"
  on public.solicitudes_compra;
drop policy if exists "solicitudes_compra_select_solicitante"
  on public.solicitudes_compra;

create policy "solicitudes_compra_select_admin_consultor"
  on public.solicitudes_compra for select
  to authenticated
  using (public.es_admin() or public.es_consultor());

create policy "solicitudes_compra_select_solicitante"
  on public.solicitudes_compra for select
  to authenticated
  using (public.es_usuario() and solicitante_id = auth.uid());

drop policy if exists "solicitudes_compra_detalle_select"
  on public.solicitudes_compra_detalle;

create policy "solicitudes_compra_detalle_select"
  on public.solicitudes_compra_detalle for select
  to authenticated
  using (
    exists (
      select 1
      from public.solicitudes_compra s
      where s.id = solicitud_id
        and (
          public.es_admin()
          or public.es_consultor()
          or (public.es_usuario() and s.solicitante_id = auth.uid())
        )
    )
  );

grant select on public.solicitudes_compra to authenticated;
grant select on public.solicitudes_compra_detalle to authenticated;
grant all on public.solicitudes_compra to service_role;
grant all on public.solicitudes_compra_detalle to service_role;
grant usage, select on sequence public.solicitudes_compra_codigo_seq
  to service_role;

-- ---------------------------------------------------------------------------
-- Timestamp de actualización
-- ---------------------------------------------------------------------------

drop trigger if exists solicitudes_compra_actualizado_en
  on public.solicitudes_compra;
create trigger solicitudes_compra_actualizado_en
  before update on public.solicitudes_compra
  for each row execute function public.tocar_actualizado_en();

-- ---------------------------------------------------------------------------
-- Inserción de líneas (uso interno de las RPC)
-- ---------------------------------------------------------------------------

create or replace function public.insertar_lineas_compra(
  p_solicitud_id uuid,
  p_lineas jsonb
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_linea jsonb;
  v_item public.catalogo_compra%rowtype;
  v_item_id uuid;
  v_cantidad numeric;
  v_orden int := 0;
begin
  if p_lineas is null or jsonb_typeof(p_lineas) <> 'array' then
    raise exception 'Agrega al menos un ítem a la solicitud.'
      using errcode = '22023';
  end if;

  if jsonb_array_length(p_lineas) = 0 then
    raise exception 'Agrega al menos un ítem a la solicitud.'
      using errcode = '22023';
  end if;

  if jsonb_array_length(p_lineas) > 100 then
    raise exception 'Una solicitud no puede tener más de 100 ítems.'
      using errcode = '22023';
  end if;

  for v_linea in select * from jsonb_array_elements(p_lineas)
  loop
    v_item_id := nullif(btrim(v_linea ->> 'item_id'), '')::uuid;

    if v_item_id is null then
      raise exception 'Hay una línea sin ítem.' using errcode = '22023';
    end if;

    v_cantidad := (v_linea ->> 'cantidad')::numeric;

    if v_cantidad is null or v_cantidad <= 0 or v_cantidad > 9999 then
      raise exception 'La cantidad debe ser mayor que cero y menor o igual a 9999.'
        using errcode = '22023';
    end if;

    select * into v_item
    from public.catalogo_compra
    where id = v_item_id and activo;

    if not found then
      raise exception 'Uno de los ítems no existe o está inactivo.'
        using errcode = '22023';
    end if;

    v_orden := v_orden + 1;

    insert into public.solicitudes_compra_detalle (
      solicitud_id,
      item_id,
      item_nombre,
      item_unidad,
      cantidad,
      orden
    )
    values (
      p_solicitud_id,
      v_item.id,
      v_item.nombre,
      v_item.unidad,
      v_cantidad,
      v_orden
    );
  end loop;
exception
  when unique_violation then
    raise exception 'No se puede repetir el mismo ítem en la solicitud.'
      using errcode = '23505';
end;
$$;

revoke all on function public.insertar_lineas_compra(uuid, jsonb)
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Crear solicitud
-- ---------------------------------------------------------------------------

create or replace function public.crear_solicitud_compra(
  p_solicitante_id uuid,
  p_laboratorio_id uuid,
  p_justificacion text,
  p_lineas jsonb
)
returns table (id uuid, codigo text)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_solicitud_id uuid;
  v_codigo text;
  v_laboratorio_nombre text;
  v_justificacion text;
begin
  if not exists (
    select 1
    from public.perfiles p
    where p.id = p_solicitante_id
      and p.activo
      and p.rol = 'usuario'
  ) then
    raise exception 'El solicitante no es un usuario activo.'
      using errcode = '42501';
  end if;

  v_justificacion := btrim(coalesce(p_justificacion, ''));

  if char_length(v_justificacion) < 10
    or char_length(v_justificacion) > 1000 then
    raise exception 'La justificación debe tener entre 10 y 1000 caracteres.'
      using errcode = '22023';
  end if;

  select l.nombre into v_laboratorio_nombre
  from public.laboratorios l
  where l.id = p_laboratorio_id and l.activo;

  if v_laboratorio_nombre is null then
    raise exception 'El laboratorio no existe o está inactivo.'
      using errcode = '22023';
  end if;

  insert into public.solicitudes_compra as s (
    laboratorio_id,
    laboratorio_nombre,
    justificacion,
    solicitante_id
  )
  values (
    p_laboratorio_id,
    v_laboratorio_nombre,
    v_justificacion,
    p_solicitante_id
  )
  returning s.id, s.codigo
  into v_solicitud_id, v_codigo;

  perform public.insertar_lineas_compra(v_solicitud_id, p_lineas);

  return query select v_solicitud_id, v_codigo;
end;
$$;

revoke all on function public.crear_solicitud_compra(
  uuid, uuid, text, jsonb
) from public, anon, authenticated;

grant execute on function public.crear_solicitud_compra(
  uuid, uuid, text, jsonb
) to service_role;

-- ---------------------------------------------------------------------------
-- Actualizar solicitud (solo dueño, pendiente o devuelta)
-- ---------------------------------------------------------------------------

create or replace function public.actualizar_solicitud_compra(
  p_solicitud_id uuid,
  p_solicitante_id uuid,
  p_laboratorio_id uuid,
  p_justificacion text,
  p_lineas jsonb
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_estado text;
  v_laboratorio_nombre text;
  v_justificacion text;
begin
  select estado into v_estado
  from public.solicitudes_compra
  where id = p_solicitud_id and solicitante_id = p_solicitante_id
  for update;

  if not found then
    raise exception 'La solicitud no existe o no te pertenece.'
      using errcode = '42501';
  end if;

  if v_estado not in ('pendiente', 'devuelta') then
    raise exception 'La solicitud ya no se puede editar.'
      using errcode = '22023';
  end if;

  v_justificacion := btrim(coalesce(p_justificacion, ''));

  if char_length(v_justificacion) < 10
    or char_length(v_justificacion) > 1000 then
    raise exception 'La justificación debe tener entre 10 y 1000 caracteres.'
      using errcode = '22023';
  end if;

  select l.nombre into v_laboratorio_nombre
  from public.laboratorios l
  where l.id = p_laboratorio_id and l.activo;

  if v_laboratorio_nombre is null then
    raise exception 'El laboratorio no existe o está inactivo.'
      using errcode = '22023';
  end if;

  update public.solicitudes_compra
  set
    laboratorio_id = p_laboratorio_id,
    laboratorio_nombre = v_laboratorio_nombre,
    justificacion = v_justificacion,
    estado = 'pendiente',
    actualizado_en = now()
  where id = p_solicitud_id;

  delete from public.solicitudes_compra_detalle
  where solicitud_id = p_solicitud_id;

  perform public.insertar_lineas_compra(p_solicitud_id, p_lineas);
end;
$$;

revoke all on function public.actualizar_solicitud_compra(
  uuid, uuid, uuid, text, jsonb
) from public, anon, authenticated;

grant execute on function public.actualizar_solicitud_compra(
  uuid, uuid, uuid, text, jsonb
) to service_role;
