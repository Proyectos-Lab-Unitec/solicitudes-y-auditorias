-- Solicitudes de descarte de activos (carta + formato AF-02).
--
-- La solicitud guarda los datos de la carta y los activos. El administrador
-- revisa y, al aprobar, completa los datos contables del AF-02 y las
-- autorizaciones. Las escrituras pasan por RPC ejecutadas con service_role.

create sequence if not exists public.solicitudes_descarte_codigo_seq;

-- ---------------------------------------------------------------------------
-- Solicitudes
-- ---------------------------------------------------------------------------

create table if not exists public.solicitudes_descarte (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique default (
    'SD-' || to_char(now() at time zone 'America/El_Salvador', 'YYYY') || '-' ||
    lpad(nextval('public.solicitudes_descarte_codigo_seq')::text, 4, '0')
  ),
  laboratorio_id uuid references public.laboratorios (id) on delete set null,
  laboratorio_nombre text not null,
  solicitante_id uuid not null references public.perfiles (id) on delete restrict,
  tipo_baja text not null
    check (tipo_baja in ('venta', 'destruccion', 'obsolescencia', 'donacion', 'robo', 'deterioro')),
  fecha_requerimiento date not null,
  motivo text not null check (char_length(motivo) between 10 and 2000),
  estado text not null default 'pendiente'
    check (estado in ('pendiente', 'devuelta', 'aprobada', 'rechazada', 'cancelada')),
  comentario_admin text
    check (comentario_admin is null or char_length(comentario_admin) <= 1000),
  revisado_por uuid references public.perfiles (id) on delete set null,
  revisado_en timestamptz,
  solicitado_por text
    check (solicitado_por is null or char_length(solicitado_por) <= 120),
  fecha_solicitud date,
  autorizacion_1_nombre text
    check (autorizacion_1_nombre is null or char_length(autorizacion_1_nombre) <= 120),
  autorizacion_1_fecha date,
  autorizacion_2_nombre text
    check (autorizacion_2_nombre is null or char_length(autorizacion_2_nombre) <= 120),
  autorizacion_2_fecha date,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create index if not exists idx_solicitudes_descarte_estado
  on public.solicitudes_descarte (estado, creado_en desc);

create index if not exists idx_solicitudes_descarte_solicitante
  on public.solicitudes_descarte (solicitante_id, creado_en desc);

create index if not exists idx_solicitudes_descarte_laboratorio
  on public.solicitudes_descarte (laboratorio_id);

create index if not exists idx_solicitudes_descarte_tipo
  on public.solicitudes_descarte (tipo_baja, creado_en desc);

-- ---------------------------------------------------------------------------
-- Activos
-- ---------------------------------------------------------------------------

create table if not exists public.solicitudes_descarte_activos (
  id uuid primary key default gen_random_uuid(),
  solicitud_id uuid not null
    references public.solicitudes_descarte (id) on delete cascade,
  cantidad integer not null check (cantidad between 1 and 9999),
  descripcion text not null check (char_length(descripcion) between 2 and 300),
  marca text check (marca is null or char_length(marca) <= 80),
  serie text check (serie is null or char_length(serie) <= 80),
  numero_inventario text
    check (numero_inventario is null or char_length(numero_inventario) <= 80),
  numero_activo_jde text
    check (numero_activo_jde is null or char_length(numero_activo_jde) <= 80),
  etiqueta text check (etiqueta is null or char_length(etiqueta) <= 80),
  costo_original numeric(12,2)
    check (costo_original is null or (costo_original >= 0 and costo_original <= 99999999.99)),
  valor_en_libros numeric(12,2)
    check (valor_en_libros is null or (valor_en_libros >= 0 and valor_en_libros <= 99999999.99)),
  valor_venta numeric(12,2)
    check (valor_venta is null or (valor_venta >= 0 and valor_venta <= 99999999.99)),
  motivo_baja text
    check (motivo_baja is null or char_length(motivo_baja) <= 1000),
  orden int not null default 0,
  creado_en timestamptz not null default now()
);

create index if not exists idx_solicitudes_descarte_activos_solicitud
  on public.solicitudes_descarte_activos (solicitud_id, orden);

-- ---------------------------------------------------------------------------
-- Documentos de soporte
-- ---------------------------------------------------------------------------

create table if not exists public.solicitudes_descarte_documentos (
  id uuid primary key default gen_random_uuid(),
  solicitud_id uuid not null
    references public.solicitudes_descarte (id) on delete cascade,
  tipo_documento text not null
    check (char_length(tipo_documento) between 2 and 120),
  numero_documento text
    check (numero_documento is null or char_length(numero_documento) <= 80),
  detalle text check (detalle is null or char_length(detalle) <= 500),
  orden int not null default 0,
  creado_en timestamptz not null default now()
);

create index if not exists idx_solicitudes_descarte_documentos_solicitud
  on public.solicitudes_descarte_documentos (solicitud_id, orden);

-- ---------------------------------------------------------------------------
-- Historial de correos
-- ---------------------------------------------------------------------------

create table if not exists public.correos_descarte_envios (
  id uuid primary key default gen_random_uuid(),
  solicitud_id uuid not null
    references public.solicitudes_descarte (id) on delete cascade,
  tipo text not null
    check (tipo in ('notificacion', 'confirmacion', 'decision', 'manual')),
  destinatario text not null,
  asunto text not null,
  estado text not null check (estado in ('enviado', 'error')),
  error text,
  creado_en timestamptz not null default now()
);

create index if not exists idx_correos_descarte_envios_solicitud
  on public.correos_descarte_envios (solicitud_id, creado_en desc);

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.solicitudes_descarte enable row level security;
alter table public.solicitudes_descarte_activos enable row level security;
alter table public.solicitudes_descarte_documentos enable row level security;
alter table public.correos_descarte_envios enable row level security;

drop policy if exists "solicitudes_descarte_select_admin_consultor"
  on public.solicitudes_descarte;
drop policy if exists "solicitudes_descarte_select_solicitante"
  on public.solicitudes_descarte;

create policy "solicitudes_descarte_select_admin_consultor"
  on public.solicitudes_descarte for select
  to authenticated
  using (public.es_admin() or public.es_consultor());

create policy "solicitudes_descarte_select_solicitante"
  on public.solicitudes_descarte for select
  to authenticated
  using (public.es_usuario() and solicitante_id = auth.uid());

drop policy if exists "solicitudes_descarte_activos_select"
  on public.solicitudes_descarte_activos;

create policy "solicitudes_descarte_activos_select"
  on public.solicitudes_descarte_activos for select
  to authenticated
  using (
    exists (
      select 1
      from public.solicitudes_descarte s
      where s.id = solicitud_id
        and (
          public.es_admin()
          or public.es_consultor()
          or (public.es_usuario() and s.solicitante_id = auth.uid())
        )
    )
  );

drop policy if exists "solicitudes_descarte_documentos_select"
  on public.solicitudes_descarte_documentos;

create policy "solicitudes_descarte_documentos_select"
  on public.solicitudes_descarte_documentos for select
  to authenticated
  using (
    exists (
      select 1
      from public.solicitudes_descarte s
      where s.id = solicitud_id
        and (
          public.es_admin()
          or public.es_consultor()
          or (public.es_usuario() and s.solicitante_id = auth.uid())
        )
    )
  );

drop policy if exists "correos_descarte_envios_select"
  on public.correos_descarte_envios;

create policy "correos_descarte_envios_select"
  on public.correos_descarte_envios for select
  to authenticated
  using (public.es_admin());

grant select on public.solicitudes_descarte to authenticated;
grant select on public.solicitudes_descarte_activos to authenticated;
grant select on public.solicitudes_descarte_documentos to authenticated;
grant select on public.correos_descarte_envios to authenticated;

grant all on public.solicitudes_descarte to service_role;
grant all on public.solicitudes_descarte_activos to service_role;
grant all on public.solicitudes_descarte_documentos to service_role;
grant all on public.correos_descarte_envios to service_role;

grant usage, select on sequence public.solicitudes_descarte_codigo_seq
  to service_role;

-- ---------------------------------------------------------------------------
-- Timestamp de actualización
-- ---------------------------------------------------------------------------

drop trigger if exists solicitudes_descarte_actualizado_en
  on public.solicitudes_descarte;
create trigger solicitudes_descarte_actualizado_en
  before update on public.solicitudes_descarte
  for each row execute function public.tocar_actualizado_en();

-- ---------------------------------------------------------------------------
-- Inserción de activos
-- ---------------------------------------------------------------------------

create or replace function public.insertar_activos_descarte(
  p_solicitud_id uuid,
  p_activos jsonb
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_activo jsonb;
  v_cantidad numeric;
  v_descripcion text;
  v_orden int := 0;
begin
  if p_activos is null or jsonb_typeof(p_activos) <> 'array' then
    raise exception 'Agrega al menos un activo a la solicitud.'
      using errcode = '22023';
  end if;

  if jsonb_array_length(p_activos) = 0 then
    raise exception 'Agrega al menos un activo a la solicitud.'
      using errcode = '22023';
  end if;

  if jsonb_array_length(p_activos) > 50 then
    raise exception 'Una solicitud no puede tener más de 50 activos.'
      using errcode = '22023';
  end if;

  for v_activo in select * from jsonb_array_elements(p_activos)
  loop
    v_cantidad := (v_activo ->> 'cantidad')::numeric;
    v_descripcion := btrim(coalesce(v_activo ->> 'descripcion', ''));

    if v_cantidad is null
      or v_cantidad <> trunc(v_cantidad)
      or v_cantidad < 1
      or v_cantidad > 9999 then
      raise exception 'La cantidad debe ser un número entero entre 1 y 9999.'
        using errcode = '22023';
    end if;

    if char_length(v_descripcion) < 2 or char_length(v_descripcion) > 300 then
      raise exception 'La descripción del activo debe tener entre 2 y 300 caracteres.'
        using errcode = '22023';
    end if;

    v_orden := v_orden + 1;

    insert into public.solicitudes_descarte_activos (
      solicitud_id,
      cantidad,
      descripcion,
      marca,
      serie,
      numero_inventario,
      numero_activo_jde,
      etiqueta,
      costo_original,
      valor_en_libros,
      valor_venta,
      motivo_baja,
      orden
    )
    values (
      p_solicitud_id,
      v_cantidad::integer,
      v_descripcion,
      nullif(btrim(coalesce(v_activo ->> 'marca', '')), ''),
      nullif(btrim(coalesce(v_activo ->> 'serie', '')), ''),
      nullif(btrim(coalesce(v_activo ->> 'numero_inventario', '')), ''),
      nullif(btrim(coalesce(v_activo ->> 'numero_activo_jde', '')), ''),
      nullif(btrim(coalesce(v_activo ->> 'etiqueta', '')), ''),
      nullif(btrim(coalesce(v_activo ->> 'costo_original', '')), '')::numeric,
      nullif(btrim(coalesce(v_activo ->> 'valor_en_libros', '')), '')::numeric,
      nullif(btrim(coalesce(v_activo ->> 'valor_venta', '')), '')::numeric,
      nullif(btrim(coalesce(v_activo ->> 'motivo_baja', '')), ''),
      v_orden
    );
  end loop;
end;
$$;

revoke all on function public.insertar_activos_descarte(uuid, jsonb)
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Inserción de documentos de soporte
-- ---------------------------------------------------------------------------

create or replace function public.insertar_documentos_descarte(
  p_solicitud_id uuid,
  p_documentos jsonb
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_documento jsonb;
  v_tipo text;
  v_orden int := 0;
begin
  if p_documentos is null then
    return;
  end if;

  if jsonb_typeof(p_documentos) <> 'array' then
    raise exception 'Los documentos de soporte no tienen un formato válido.'
      using errcode = '22023';
  end if;

  if jsonb_array_length(p_documentos) > 20 then
    raise exception 'Una solicitud no puede tener más de 20 documentos de soporte.'
      using errcode = '22023';
  end if;

  for v_documento in select * from jsonb_array_elements(p_documentos)
  loop
    v_tipo := btrim(coalesce(v_documento ->> 'tipo_documento', ''));

    if char_length(v_tipo) < 2 or char_length(v_tipo) > 120 then
      raise exception 'El tipo de documento debe tener entre 2 y 120 caracteres.'
        using errcode = '22023';
    end if;

    v_orden := v_orden + 1;

    insert into public.solicitudes_descarte_documentos (
      solicitud_id,
      tipo_documento,
      numero_documento,
      detalle,
      orden
    )
    values (
      p_solicitud_id,
      v_tipo,
      nullif(btrim(coalesce(v_documento ->> 'numero_documento', '')), ''),
      nullif(btrim(coalesce(v_documento ->> 'detalle', '')), ''),
      v_orden
    );
  end loop;
end;
$$;

revoke all on function public.insertar_documentos_descarte(uuid, jsonb)
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Crear solicitud (usuario o administrador)
-- ---------------------------------------------------------------------------

create or replace function public.crear_solicitud_descarte(
  p_solicitante_id uuid,
  p_datos jsonb,
  p_activos jsonb,
  p_documentos jsonb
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
  v_laboratorio_id uuid;
  v_tipo_baja text;
  v_fecha_requerimiento date;
  v_motivo text;
  v_solicitante_nombre text;
begin
  if p_datos is null or jsonb_typeof(p_datos) <> 'object' then
    raise exception 'Los datos de la solicitud no son válidos.'
      using errcode = '22023';
  end if;

  select p.nombre into v_solicitante_nombre
  from public.perfiles p
  where p.id = p_solicitante_id
    and p.activo
    and p.rol in ('usuario', 'admin');

  if v_solicitante_nombre is null then
    raise exception 'El solicitante no es un usuario activo.'
      using errcode = '42501';
  end if;

  v_laboratorio_id := nullif(btrim(coalesce(p_datos ->> 'laboratorio_id', '')), '')::uuid;

  select l.nombre into v_laboratorio_nombre
  from public.laboratorios l
  where l.id = v_laboratorio_id and l.activo;

  if v_laboratorio_nombre is null then
    raise exception 'El laboratorio no existe o está inactivo.'
      using errcode = '22023';
  end if;

  v_tipo_baja := btrim(coalesce(p_datos ->> 'tipo_baja', ''));

  if v_tipo_baja not in ('venta', 'destruccion', 'obsolescencia', 'donacion', 'robo', 'deterioro') then
    raise exception 'Selecciona un tipo de baja válido.'
      using errcode = '22023';
  end if;

  v_fecha_requerimiento := nullif(btrim(coalesce(p_datos ->> 'fecha_requerimiento', '')), '')::date;

  if v_fecha_requerimiento is null then
    raise exception 'Selecciona la fecha de requerimiento.'
      using errcode = '22023';
  end if;

  v_motivo := btrim(coalesce(p_datos ->> 'motivo', ''));

  if char_length(v_motivo) < 10 or char_length(v_motivo) > 2000 then
    raise exception 'El motivo debe tener entre 10 y 2000 caracteres.'
      using errcode = '22023';
  end if;

  insert into public.solicitudes_descarte as s (
    laboratorio_id,
    laboratorio_nombre,
    solicitante_id,
    tipo_baja,
    fecha_requerimiento,
    motivo,
    solicitado_por,
    fecha_solicitud
  )
  values (
    v_laboratorio_id,
    v_laboratorio_nombre,
    p_solicitante_id,
    v_tipo_baja,
    v_fecha_requerimiento,
    v_motivo,
    v_solicitante_nombre,
    v_fecha_requerimiento
  )
  returning s.id, s.codigo
  into v_solicitud_id, v_codigo;

  perform public.insertar_activos_descarte(v_solicitud_id, p_activos);
  perform public.insertar_documentos_descarte(v_solicitud_id, p_documentos);

  return query select v_solicitud_id, v_codigo;
end;
$$;

revoke all on function public.crear_solicitud_descarte(
  uuid, jsonb, jsonb, jsonb
) from public, anon, authenticated;

grant execute on function public.crear_solicitud_descarte(
  uuid, jsonb, jsonb, jsonb
) to service_role;

-- ---------------------------------------------------------------------------
-- Actualizar solicitud (solo dueño, pendiente o devuelta)
-- ---------------------------------------------------------------------------

create or replace function public.actualizar_solicitud_descarte(
  p_solicitud_id uuid,
  p_solicitante_id uuid,
  p_datos jsonb,
  p_activos jsonb,
  p_documentos jsonb
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_estado text;
  v_laboratorio_nombre text;
  v_laboratorio_id uuid;
  v_tipo_baja text;
  v_fecha_requerimiento date;
  v_motivo text;
begin
  if p_datos is null or jsonb_typeof(p_datos) <> 'object' then
    raise exception 'Los datos de la solicitud no son válidos.'
      using errcode = '22023';
  end if;

  select estado into v_estado
  from public.solicitudes_descarte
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

  v_laboratorio_id := nullif(btrim(coalesce(p_datos ->> 'laboratorio_id', '')), '')::uuid;

  select l.nombre into v_laboratorio_nombre
  from public.laboratorios l
  where l.id = v_laboratorio_id and l.activo;

  if v_laboratorio_nombre is null then
    raise exception 'El laboratorio no existe o está inactivo.'
      using errcode = '22023';
  end if;

  v_tipo_baja := btrim(coalesce(p_datos ->> 'tipo_baja', ''));

  if v_tipo_baja not in ('venta', 'destruccion', 'obsolescencia', 'donacion', 'robo', 'deterioro') then
    raise exception 'Selecciona un tipo de baja válido.'
      using errcode = '22023';
  end if;

  v_fecha_requerimiento := nullif(btrim(coalesce(p_datos ->> 'fecha_requerimiento', '')), '')::date;

  if v_fecha_requerimiento is null then
    raise exception 'Selecciona la fecha de requerimiento.'
      using errcode = '22023';
  end if;

  v_motivo := btrim(coalesce(p_datos ->> 'motivo', ''));

  if char_length(v_motivo) < 10 or char_length(v_motivo) > 2000 then
    raise exception 'El motivo debe tener entre 10 y 2000 caracteres.'
      using errcode = '22023';
  end if;

  update public.solicitudes_descarte
  set
    laboratorio_id = v_laboratorio_id,
    laboratorio_nombre = v_laboratorio_nombre,
    tipo_baja = v_tipo_baja,
    fecha_requerimiento = v_fecha_requerimiento,
    motivo = v_motivo,
    estado = 'pendiente',
    actualizado_en = now()
  where id = p_solicitud_id;

  delete from public.solicitudes_descarte_activos
  where solicitud_id = p_solicitud_id;

  delete from public.solicitudes_descarte_documentos
  where solicitud_id = p_solicitud_id;

  perform public.insertar_activos_descarte(p_solicitud_id, p_activos);
  perform public.insertar_documentos_descarte(p_solicitud_id, p_documentos);
end;
$$;

revoke all on function public.actualizar_solicitud_descarte(
  uuid, uuid, jsonb, jsonb, jsonb
) from public, anon, authenticated;

grant execute on function public.actualizar_solicitud_descarte(
  uuid, uuid, jsonb, jsonb, jsonb
) to service_role;

-- ---------------------------------------------------------------------------
-- Revisión del administrador
-- ---------------------------------------------------------------------------

create or replace function public.revisar_solicitud_descarte(
  p_solicitud_id uuid,
  p_admin_id uuid,
  p_decision text,
  p_datos jsonb
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_estado text;
  v_comentario text;
begin
  if p_decision not in ('aprobada', 'devuelta', 'rechazada') then
    raise exception 'La decisión de revisión no es válida.'
      using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.perfiles p
    where p.id = p_admin_id
      and p.activo
      and p.rol = 'admin'
  ) then
    raise exception 'El revisor no es un administrador activo.'
      using errcode = '42501';
  end if;

  select s.estado into v_estado
  from public.solicitudes_descarte s
  where s.id = p_solicitud_id
  for update;

  if not found then
    raise exception 'La solicitud ya no existe.'
      using errcode = '22023';
  end if;

  if v_estado <> 'pendiente' then
    raise exception 'Solo se pueden revisar solicitudes pendientes.'
      using errcode = '22023';
  end if;

  v_comentario := btrim(coalesce(p_datos ->> 'comentario_admin', ''));

  if p_decision <> 'aprobada' and char_length(v_comentario) < 5 then
    raise exception 'Escribe un comentario de al menos 5 caracteres.'
      using errcode = '22023';
  end if;

  update public.solicitudes_descarte
  set
    estado = p_decision,
    comentario_admin = nullif(v_comentario, ''),
    revisado_por = p_admin_id,
    revisado_en = now(),
    actualizado_en = now()
  where id = p_solicitud_id;
end;
$$;

revoke all on function public.revisar_solicitud_descarte(
  uuid, uuid, text, jsonb
) from public, anon, authenticated;

grant execute on function public.revisar_solicitud_descarte(
  uuid, uuid, text, jsonb
) to service_role;

-- ---------------------------------------------------------------------------
-- Datos contables del AF-02
-- ---------------------------------------------------------------------------

create or replace function public.actualizar_af02_descarte(
  p_solicitud_id uuid,
  p_admin_id uuid,
  p_datos jsonb,
  p_activos jsonb,
  p_documentos jsonb
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_estado text;
  v_activo jsonb;
  v_activo_id uuid;
begin
  if p_datos is null or jsonb_typeof(p_datos) <> 'object' then
    raise exception 'Los datos del AF-02 no son válidos.'
      using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.perfiles p
    where p.id = p_admin_id
      and p.activo
      and p.rol = 'admin'
  ) then
    raise exception 'El usuario no es un administrador activo.'
      using errcode = '42501';
  end if;

  select s.estado into v_estado
  from public.solicitudes_descarte s
  where s.id = p_solicitud_id
  for update;

  if not found then
    raise exception 'La solicitud ya no existe.'
      using errcode = '22023';
  end if;

  if v_estado <> 'aprobada' then
    raise exception 'Solo se pueden completar los datos del AF-02 de una solicitud aprobada.'
      using errcode = '22023';
  end if;

  update public.solicitudes_descarte
  set
    solicitado_por = nullif(btrim(coalesce(p_datos ->> 'solicitado_por', '')), ''),
    fecha_solicitud = nullif(btrim(coalesce(p_datos ->> 'fecha_solicitud', '')), '')::date,
    autorizacion_1_nombre = nullif(btrim(coalesce(p_datos ->> 'autorizacion_1_nombre', '')), ''),
    autorizacion_1_fecha = nullif(btrim(coalesce(p_datos ->> 'autorizacion_1_fecha', '')), '')::date,
    autorizacion_2_nombre = nullif(btrim(coalesce(p_datos ->> 'autorizacion_2_nombre', '')), ''),
    autorizacion_2_fecha = nullif(btrim(coalesce(p_datos ->> 'autorizacion_2_fecha', '')), '')::date,
    actualizado_en = now()
  where id = p_solicitud_id;

  if p_activos is null or jsonb_typeof(p_activos) <> 'array' then
    raise exception 'Los activos del AF-02 no tienen un formato válido.'
      using errcode = '22023';
  end if;

  for v_activo in select * from jsonb_array_elements(p_activos)
  loop
    v_activo_id := nullif(btrim(coalesce(v_activo ->> 'id', '')), '')::uuid;

    if v_activo_id is null then
      raise exception 'Hay un activo sin identificador.'
        using errcode = '22023';
    end if;

    update public.solicitudes_descarte_activos
    set
      numero_activo_jde = nullif(btrim(coalesce(v_activo ->> 'numero_activo_jde', '')), ''),
      etiqueta = nullif(btrim(coalesce(v_activo ->> 'etiqueta', '')), ''),
      costo_original = nullif(btrim(coalesce(v_activo ->> 'costo_original', '')), '')::numeric,
      valor_en_libros = nullif(btrim(coalesce(v_activo ->> 'valor_en_libros', '')), '')::numeric,
      valor_venta = nullif(btrim(coalesce(v_activo ->> 'valor_venta', '')), '')::numeric,
      motivo_baja = nullif(btrim(coalesce(v_activo ->> 'motivo_baja', '')), '')
    where id = v_activo_id and solicitud_id = p_solicitud_id;

    if not found then
      raise exception 'Uno de los activos no pertenece a la solicitud.'
        using errcode = '22023';
    end if;
  end loop;

  delete from public.solicitudes_descarte_documentos
  where solicitud_id = p_solicitud_id;

  perform public.insertar_documentos_descarte(p_solicitud_id, p_documentos);
end;
$$;

revoke all on function public.actualizar_af02_descarte(
  uuid, uuid, jsonb, jsonb, jsonb
) from public, anon, authenticated;

grant execute on function public.actualizar_af02_descarte(
  uuid, uuid, jsonb, jsonb, jsonb
) to service_role;
