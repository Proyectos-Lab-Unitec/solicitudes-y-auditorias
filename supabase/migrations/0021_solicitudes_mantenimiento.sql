-- Solicitudes de mantenimiento (F-SM-01) y órdenes de trabajo.
--
-- La solicitud guarda los datos del formato F-SM-01 (secciones A-E) y la
-- revisión del administrador (sección F). La orden se crea únicamente al
-- aprobar y guarda la ejecución (sección G).
--
-- Las escrituras pasan por funciones transaccionales ejecutadas solo por
-- service_role desde Server Actions. `authenticated` solo recibe SELECT con
-- políticas explícitas.

create sequence if not exists public.solicitudes_mantenimiento_codigo_seq;
create sequence if not exists public.ordenes_mantenimiento_codigo_seq;

-- ---------------------------------------------------------------------------
-- Solicitudes
-- ---------------------------------------------------------------------------

create table if not exists public.solicitudes_mantenimiento (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique default (
    'SM-' || to_char(now() at time zone 'America/El_Salvador', 'YYYY') || '-' ||
    lpad(nextval('public.solicitudes_mantenimiento_codigo_seq')::text, 4, '0')
  ),
  laboratorio_id uuid references public.laboratorios (id) on delete set null,
  laboratorio_nombre text not null,
  solicitante_id uuid not null references public.perfiles (id) on delete restrict,
  tipo text not null check (tipo in ('preventivo', 'correctivo')),
  prioridad_sugerida text not null
    check (prioridad_sugerida in ('baja', 'media', 'alta', 'urgente')),
  equipo text not null check (char_length(equipo) between 2 and 160),
  codigo_inventario text
    check (codigo_inventario is null or char_length(codigo_inventario) <= 60),
  marca text check (marca is null or char_length(marca) <= 80),
  modelo text check (modelo is null or char_length(modelo) <= 80),
  numero_serie text
    check (numero_serie is null or char_length(numero_serie) <= 80),
  ubicacion text check (ubicacion is null or char_length(ubicacion) <= 160),
  estado_equipo text not null
    check (estado_equipo in ('operativo', 'operativo_con_fallas', 'fuera_de_servicio')),
  ultimo_mantenimiento date,
  en_garantia text not null check (en_garantia in ('si', 'no', 'no_sabe')),

  -- D.1 Mantenimiento preventivo
  periodicidad text
    check (periodicidad is null or periodicidad in ('mensual', 'trimestral', 'semestral', 'anual', 'unica_vez')),
  fecha_sugerida date,
  horario_preferido text
    check (horario_preferido is null or char_length(horario_preferido) <= 80),
  actividades text[] not null default '{}'::text[],
  actividad_otra text
    check (actividad_otra is null or char_length(actividad_otra) between 2 and 120),

  -- D.2 Mantenimiento correctivo
  fecha_falla date,
  equipo_en_uso boolean,
  descripcion_falla text
    check (descripcion_falla is null or char_length(descripcion_falla) between 10 and 2000),
  causa_probable text
    check (causa_probable is null or char_length(causa_probable) <= 1000),
  riesgo_seguridad boolean,
  acciones_realizadas text
    check (acciones_realizadas is null or char_length(acciones_realizadas) <= 1000),

  -- E. Justificación y materiales
  justificacion text not null
    check (char_length(justificacion) between 10 and 2000),
  requiere_repuestos text not null
    check (requiere_repuestos in ('si', 'no', 'no_sabe')),
  requiere_proveedor_externo text not null
    check (requiere_proveedor_externo in ('si', 'no', 'no_sabe')),

  -- F. Revisión y aprobación
  estado text not null default 'pendiente'
    check (estado in ('pendiente', 'devuelta', 'aprobada', 'rechazada', 'cancelada')),
  comentario_admin text
    check (comentario_admin is null or char_length(comentario_admin) <= 1000),
  revisado_por uuid references public.perfiles (id) on delete set null,
  revisado_en timestamptz,
  tipo_confirmado text
    check (tipo_confirmado is null or tipo_confirmado in ('preventivo', 'correctivo')),
  prioridad_asignada text
    check (prioridad_asignada is null or prioridad_asignada in ('baja', 'media', 'alta', 'urgente')),
  responsable_asignado text
    check (responsable_asignado is null or char_length(responsable_asignado) <= 120),
  fecha_estimada_ejecucion date,
  costo_estimado numeric(12,2)
    check (costo_estimado is null or (costo_estimado >= 0 and costo_estimado <= 99999999.99)),

  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),

  constraint solicitudes_mantenimiento_actividades_validas check (
    actividades <@ array[
      'limpieza_general',
      'lubricacion',
      'calibracion',
      'inspeccion_electrica',
      'revision_software_firmware',
      'cambio_consumibles',
      'inspeccion_seguridad',
      'otra'
    ]::text[]
  ),
  constraint solicitudes_mantenimiento_otra_check check (
    not ('otra' = any(actividades))
    or (actividad_otra is not null and char_length(actividad_otra) between 2 and 120)
  ),
  constraint solicitudes_mantenimiento_preventivo_check check (
    tipo <> 'preventivo'
    or (
      periodicidad is not null
      and fecha_sugerida is not null
      and cardinality(actividades) > 0
    )
  ),
  constraint solicitudes_mantenimiento_correctivo_check check (
    tipo <> 'correctivo'
    or (
      fecha_falla is not null
      and descripcion_falla is not null
      and equipo_en_uso is not null
      and riesgo_seguridad is not null
    )
  )
);

create index if not exists idx_solicitudes_mantenimiento_estado
  on public.solicitudes_mantenimiento (estado, creado_en desc);

create index if not exists idx_solicitudes_mantenimiento_solicitante
  on public.solicitudes_mantenimiento (solicitante_id, creado_en desc);

create index if not exists idx_solicitudes_mantenimiento_laboratorio
  on public.solicitudes_mantenimiento (laboratorio_id);

create index if not exists idx_solicitudes_mantenimiento_tipo
  on public.solicitudes_mantenimiento (tipo, creado_en desc);

-- ---------------------------------------------------------------------------
-- Repuestos o materiales estimados
-- ---------------------------------------------------------------------------

create table if not exists public.solicitudes_mantenimiento_repuestos (
  id uuid primary key default gen_random_uuid(),
  solicitud_id uuid not null
    references public.solicitudes_mantenimiento (id) on delete cascade,
  nombre text not null check (char_length(nombre) between 2 and 160),
  cantidad numeric(12,2) not null check (cantidad > 0 and cantidad <= 999999),
  unidad text check (unidad is null or char_length(unidad) <= 40),
  observacion text check (observacion is null or char_length(observacion) <= 300),
  orden int not null default 0,
  creado_en timestamptz not null default now()
);

create index if not exists idx_solicitudes_mantenimiento_repuestos_solicitud
  on public.solicitudes_mantenimiento_repuestos (solicitud_id, orden);

-- ---------------------------------------------------------------------------
-- Orden de mantenimiento (se genera al aprobar)
-- ---------------------------------------------------------------------------

create table if not exists public.ordenes_mantenimiento (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique default (
    'OM-' || to_char(now() at time zone 'America/El_Salvador', 'YYYY') || '-' ||
    lpad(nextval('public.ordenes_mantenimiento_codigo_seq')::text, 4, '0')
  ),
  solicitud_id uuid not null unique
    references public.solicitudes_mantenimiento (id) on delete cascade,
  estado_ejecucion text not null default 'pendiente'
    check (estado_ejecucion in ('pendiente', 'en_proceso', 'en_espera_repuesto', 'completada', 'cancelada')),
  fecha_inicio date,
  fecha_fin date,
  tecnico_ejecutor text
    check (tecnico_ejecutor is null or char_length(tecnico_ejecutor) <= 120),
  tiempo_invertido text
    check (tiempo_invertido is null or char_length(tiempo_invertido) <= 60),
  trabajo_realizado text
    check (trabajo_realizado is null or char_length(trabajo_realizado) <= 2000),
  repuestos_utilizados text
    check (repuestos_utilizados is null or char_length(repuestos_utilizados) <= 2000),
  resultado text
    check (resultado is null or resultado in ('equipo_operativo', 'pendiente')),
  observaciones_cierre text
    check (observaciones_cierre is null or char_length(observaciones_cierre) <= 1000),
  recibido_conforme_por text
    check (recibido_conforme_por is null or char_length(recibido_conforme_por) <= 120),
  firma_fecha date,
  creado_por uuid references public.perfiles (id) on delete set null,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create index if not exists idx_ordenes_mantenimiento_estado
  on public.ordenes_mantenimiento (estado_ejecucion, creado_en desc);

-- ---------------------------------------------------------------------------
-- Historial de correos de mantenimiento
-- ---------------------------------------------------------------------------
-- La lista de destinatarios es la misma de compras (`correos_compra`).
-- Este historial es append-only y lo escribe el backend con service_role.

create table if not exists public.correos_mantenimiento_envios (
  id uuid primary key default gen_random_uuid(),
  solicitud_id uuid not null
    references public.solicitudes_mantenimiento (id) on delete cascade,
  tipo text not null
    check (tipo in ('notificacion', 'confirmacion', 'decision', 'manual')),
  destinatario text not null,
  asunto text not null,
  estado text not null check (estado in ('enviado', 'error')),
  error text,
  creado_en timestamptz not null default now()
);

create index if not exists idx_correos_mantenimiento_envios_solicitud
  on public.correos_mantenimiento_envios (solicitud_id, creado_en desc);

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.solicitudes_mantenimiento enable row level security;
alter table public.solicitudes_mantenimiento_repuestos enable row level security;
alter table public.ordenes_mantenimiento enable row level security;
alter table public.correos_mantenimiento_envios enable row level security;

drop policy if exists "solicitudes_mantenimiento_select_admin_consultor"
  on public.solicitudes_mantenimiento;
drop policy if exists "solicitudes_mantenimiento_select_solicitante"
  on public.solicitudes_mantenimiento;

create policy "solicitudes_mantenimiento_select_admin_consultor"
  on public.solicitudes_mantenimiento for select
  to authenticated
  using (public.es_admin() or public.es_consultor());

create policy "solicitudes_mantenimiento_select_solicitante"
  on public.solicitudes_mantenimiento for select
  to authenticated
  using (public.es_usuario() and solicitante_id = auth.uid());

drop policy if exists "solicitudes_mantenimiento_repuestos_select"
  on public.solicitudes_mantenimiento_repuestos;

create policy "solicitudes_mantenimiento_repuestos_select"
  on public.solicitudes_mantenimiento_repuestos for select
  to authenticated
  using (
    exists (
      select 1
      from public.solicitudes_mantenimiento s
      where s.id = solicitud_id
        and (
          public.es_admin()
          or public.es_consultor()
          or (public.es_usuario() and s.solicitante_id = auth.uid())
        )
    )
  );

drop policy if exists "ordenes_mantenimiento_select"
  on public.ordenes_mantenimiento;

create policy "ordenes_mantenimiento_select"
  on public.ordenes_mantenimiento for select
  to authenticated
  using (
    exists (
      select 1
      from public.solicitudes_mantenimiento s
      where s.id = solicitud_id
        and (
          public.es_admin()
          or public.es_consultor()
          or (public.es_usuario() and s.solicitante_id = auth.uid())
        )
    )
  );

drop policy if exists "correos_mantenimiento_envios_select"
  on public.correos_mantenimiento_envios;

create policy "correos_mantenimiento_envios_select"
  on public.correos_mantenimiento_envios for select
  to authenticated
  using (public.es_admin());

grant select on public.solicitudes_mantenimiento to authenticated;
grant select on public.solicitudes_mantenimiento_repuestos to authenticated;
grant select on public.ordenes_mantenimiento to authenticated;
grant select on public.correos_mantenimiento_envios to authenticated;

grant all on public.solicitudes_mantenimiento to service_role;
grant all on public.solicitudes_mantenimiento_repuestos to service_role;
grant all on public.ordenes_mantenimiento to service_role;
grant all on public.correos_mantenimiento_envios to service_role;

grant usage, select on sequence public.solicitudes_mantenimiento_codigo_seq
  to service_role;
grant usage, select on sequence public.ordenes_mantenimiento_codigo_seq
  to service_role;

-- ---------------------------------------------------------------------------
-- Timestamp de actualización
-- ---------------------------------------------------------------------------

drop trigger if exists solicitudes_mantenimiento_actualizado_en
  on public.solicitudes_mantenimiento;
create trigger solicitudes_mantenimiento_actualizado_en
  before update on public.solicitudes_mantenimiento
  for each row execute function public.tocar_actualizado_en();

drop trigger if exists ordenes_mantenimiento_actualizado_en
  on public.ordenes_mantenimiento;
create trigger ordenes_mantenimiento_actualizado_en
  before update on public.ordenes_mantenimiento
  for each row execute function public.tocar_actualizado_en();

-- ---------------------------------------------------------------------------
-- Inserción de repuestos (uso interno de las RPC)
-- ---------------------------------------------------------------------------

create or replace function public.insertar_repuestos_mantenimiento(
  p_solicitud_id uuid,
  p_repuestos jsonb
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_repuesto jsonb;
  v_nombre text;
  v_cantidad numeric;
  v_orden int := 0;
begin
  if p_repuestos is null then
    return;
  end if;

  if jsonb_typeof(p_repuestos) <> 'array' then
    raise exception 'Los repuestos no tienen un formato válido.'
      using errcode = '22023';
  end if;

  if jsonb_array_length(p_repuestos) > 50 then
    raise exception 'Una solicitud no puede tener más de 50 repuestos.'
      using errcode = '22023';
  end if;

  for v_repuesto in select * from jsonb_array_elements(p_repuestos)
  loop
    v_nombre := btrim(coalesce(v_repuesto ->> 'nombre', ''));

    if char_length(v_nombre) < 2 or char_length(v_nombre) > 160 then
      raise exception 'El nombre del repuesto debe tener entre 2 y 160 caracteres.'
        using errcode = '22023';
    end if;

    v_cantidad := (v_repuesto ->> 'cantidad')::numeric;

    if v_cantidad is null or v_cantidad <= 0 or v_cantidad > 999999 then
      raise exception 'La cantidad del repuesto debe ser mayor que cero.'
        using errcode = '22023';
    end if;

    v_orden := v_orden + 1;

    insert into public.solicitudes_mantenimiento_repuestos (
      solicitud_id,
      nombre,
      cantidad,
      unidad,
      observacion,
      orden
    )
    values (
      p_solicitud_id,
      v_nombre,
      v_cantidad,
      nullif(btrim(coalesce(v_repuesto ->> 'unidad', '')), ''),
      nullif(btrim(coalesce(v_repuesto ->> 'observacion', '')), ''),
      v_orden
    );
  end loop;
end;
$$;

revoke all on function public.insertar_repuestos_mantenimiento(uuid, jsonb)
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Crear solicitud (usuario o administrador)
-- ---------------------------------------------------------------------------

create or replace function public.crear_solicitud_mantenimiento(
  p_solicitante_id uuid,
  p_datos jsonb,
  p_repuestos jsonb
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
begin
  if p_datos is null or jsonb_typeof(p_datos) <> 'object' then
    raise exception 'Los datos de la solicitud no son válidos.'
      using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.perfiles p
    where p.id = p_solicitante_id
      and p.activo
      and p.rol in ('usuario', 'admin')
  ) then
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

  insert into public.solicitudes_mantenimiento as s (
    laboratorio_id,
    laboratorio_nombre,
    solicitante_id,
    tipo,
    prioridad_sugerida,
    equipo,
    codigo_inventario,
    marca,
    modelo,
    numero_serie,
    ubicacion,
    estado_equipo,
    ultimo_mantenimiento,
    en_garantia,
    periodicidad,
    fecha_sugerida,
    horario_preferido,
    actividades,
    actividad_otra,
    fecha_falla,
    equipo_en_uso,
    descripcion_falla,
    causa_probable,
    riesgo_seguridad,
    acciones_realizadas,
    justificacion,
    requiere_repuestos,
    requiere_proveedor_externo
  )
  values (
    v_laboratorio_id,
    v_laboratorio_nombre,
    p_solicitante_id,
    p_datos ->> 'tipo',
    p_datos ->> 'prioridad_sugerida',
    btrim(coalesce(p_datos ->> 'equipo', '')),
    nullif(btrim(coalesce(p_datos ->> 'codigo_inventario', '')), ''),
    nullif(btrim(coalesce(p_datos ->> 'marca', '')), ''),
    nullif(btrim(coalesce(p_datos ->> 'modelo', '')), ''),
    nullif(btrim(coalesce(p_datos ->> 'numero_serie', '')), ''),
    nullif(btrim(coalesce(p_datos ->> 'ubicacion', '')), ''),
    p_datos ->> 'estado_equipo',
    nullif(btrim(coalesce(p_datos ->> 'ultimo_mantenimiento', '')), '')::date,
    p_datos ->> 'en_garantia',
    nullif(btrim(coalesce(p_datos ->> 'periodicidad', '')), ''),
    nullif(btrim(coalesce(p_datos ->> 'fecha_sugerida', '')), '')::date,
    nullif(btrim(coalesce(p_datos ->> 'horario_preferido', '')), ''),
    coalesce(
      case
        when jsonb_typeof(p_datos -> 'actividades') = 'array'
          then array(
            select jsonb_array_elements_text(p_datos -> 'actividades')
          )
        else '{}'::text[]
      end,
      '{}'::text[]
    ),
    nullif(btrim(coalesce(p_datos ->> 'actividad_otra', '')), ''),
    nullif(btrim(coalesce(p_datos ->> 'fecha_falla', '')), '')::date,
    nullif(btrim(coalesce(p_datos ->> 'equipo_en_uso', '')), '')::boolean,
    nullif(btrim(coalesce(p_datos ->> 'descripcion_falla', '')), ''),
    nullif(btrim(coalesce(p_datos ->> 'causa_probable', '')), ''),
    nullif(btrim(coalesce(p_datos ->> 'riesgo_seguridad', '')), '')::boolean,
    nullif(btrim(coalesce(p_datos ->> 'acciones_realizadas', '')), ''),
    btrim(coalesce(p_datos ->> 'justificacion', '')),
    p_datos ->> 'requiere_repuestos',
    p_datos ->> 'requiere_proveedor_externo'
  )
  returning s.id, s.codigo
  into v_solicitud_id, v_codigo;

  perform public.insertar_repuestos_mantenimiento(v_solicitud_id, p_repuestos);

  return query select v_solicitud_id, v_codigo;
end;
$$;

revoke all on function public.crear_solicitud_mantenimiento(
  uuid, jsonb, jsonb
) from public, anon, authenticated;

grant execute on function public.crear_solicitud_mantenimiento(
  uuid, jsonb, jsonb
) to service_role;

-- ---------------------------------------------------------------------------
-- Actualizar solicitud (solo dueño, pendiente o devuelta)
-- ---------------------------------------------------------------------------

create or replace function public.actualizar_solicitud_mantenimiento(
  p_solicitud_id uuid,
  p_solicitante_id uuid,
  p_datos jsonb,
  p_repuestos jsonb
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
begin
  if p_datos is null or jsonb_typeof(p_datos) <> 'object' then
    raise exception 'Los datos de la solicitud no son válidos.'
      using errcode = '22023';
  end if;

  select estado into v_estado
  from public.solicitudes_mantenimiento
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

  update public.solicitudes_mantenimiento
  set
    laboratorio_id = v_laboratorio_id,
    laboratorio_nombre = v_laboratorio_nombre,
    tipo = p_datos ->> 'tipo',
    prioridad_sugerida = p_datos ->> 'prioridad_sugerida',
    equipo = btrim(coalesce(p_datos ->> 'equipo', '')),
    codigo_inventario = nullif(btrim(coalesce(p_datos ->> 'codigo_inventario', '')), ''),
    marca = nullif(btrim(coalesce(p_datos ->> 'marca', '')), ''),
    modelo = nullif(btrim(coalesce(p_datos ->> 'modelo', '')), ''),
    numero_serie = nullif(btrim(coalesce(p_datos ->> 'numero_serie', '')), ''),
    ubicacion = nullif(btrim(coalesce(p_datos ->> 'ubicacion', '')), ''),
    estado_equipo = p_datos ->> 'estado_equipo',
    ultimo_mantenimiento = nullif(btrim(coalesce(p_datos ->> 'ultimo_mantenimiento', '')), '')::date,
    en_garantia = p_datos ->> 'en_garantia',
    periodicidad = nullif(btrim(coalesce(p_datos ->> 'periodicidad', '')), ''),
    fecha_sugerida = nullif(btrim(coalesce(p_datos ->> 'fecha_sugerida', '')), '')::date,
    horario_preferido = nullif(btrim(coalesce(p_datos ->> 'horario_preferido', '')), ''),
    actividades = coalesce(
      case
        when jsonb_typeof(p_datos -> 'actividades') = 'array'
          then array(
            select jsonb_array_elements_text(p_datos -> 'actividades')
          )
        else '{}'::text[]
      end,
      '{}'::text[]
    ),
    actividad_otra = nullif(btrim(coalesce(p_datos ->> 'actividad_otra', '')), ''),
    fecha_falla = nullif(btrim(coalesce(p_datos ->> 'fecha_falla', '')), '')::date,
    equipo_en_uso = nullif(btrim(coalesce(p_datos ->> 'equipo_en_uso', '')), '')::boolean,
    descripcion_falla = nullif(btrim(coalesce(p_datos ->> 'descripcion_falla', '')), ''),
    causa_probable = nullif(btrim(coalesce(p_datos ->> 'causa_probable', '')), ''),
    riesgo_seguridad = nullif(btrim(coalesce(p_datos ->> 'riesgo_seguridad', '')), '')::boolean,
    acciones_realizadas = nullif(btrim(coalesce(p_datos ->> 'acciones_realizadas', '')), ''),
    justificacion = btrim(coalesce(p_datos ->> 'justificacion', '')),
    requiere_repuestos = p_datos ->> 'requiere_repuestos',
    requiere_proveedor_externo = p_datos ->> 'requiere_proveedor_externo',
    estado = 'pendiente',
    actualizado_en = now()
  where id = p_solicitud_id;

  delete from public.solicitudes_mantenimiento_repuestos
  where solicitud_id = p_solicitud_id;

  perform public.insertar_repuestos_mantenimiento(p_solicitud_id, p_repuestos);
end;
$$;

revoke all on function public.actualizar_solicitud_mantenimiento(
  uuid, uuid, jsonb, jsonb
) from public, anon, authenticated;

grant execute on function public.actualizar_solicitud_mantenimiento(
  uuid, uuid, jsonb, jsonb
) to service_role;

-- ---------------------------------------------------------------------------
-- Revisar solicitud y crear la orden al aprobar
-- ---------------------------------------------------------------------------

create or replace function public.revisar_solicitud_mantenimiento(
  p_solicitud_id uuid,
  p_admin_id uuid,
  p_decision text,
  p_datos jsonb
)
returns table (estado text, orden_codigo text)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_estado text;
  v_orden_codigo text;
begin
  if p_datos is null or jsonb_typeof(p_datos) <> 'object' then
    raise exception 'Los datos de la revisión no son válidos.'
      using errcode = '22023';
  end if;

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
  from public.solicitudes_mantenimiento s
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

  update public.solicitudes_mantenimiento
  set
    estado = p_decision,
    comentario_admin = nullif(btrim(coalesce(p_datos ->> 'comentario_admin', '')), ''),
    revisado_por = p_admin_id,
    revisado_en = now(),
    tipo_confirmado = nullif(btrim(coalesce(p_datos ->> 'tipo_confirmado', '')), ''),
    prioridad_asignada = nullif(btrim(coalesce(p_datos ->> 'prioridad_asignada', '')), ''),
    responsable_asignado = nullif(btrim(coalesce(p_datos ->> 'responsable_asignado', '')), ''),
    fecha_estimada_ejecucion = nullif(btrim(coalesce(p_datos ->> 'fecha_estimada_ejecucion', '')), '')::date,
    costo_estimado = nullif(btrim(coalesce(p_datos ->> 'costo_estimado', '')), '')::numeric,
    actualizado_en = now()
  where id = p_solicitud_id;

  if p_decision = 'aprobada' then
    insert into public.ordenes_mantenimiento (
      solicitud_id,
      estado_ejecucion,
      creado_por
    )
    values (
      p_solicitud_id,
      'pendiente',
      p_admin_id
    )
    returning codigo into v_orden_codigo;
  end if;

  return query select p_decision, v_orden_codigo;
end;
$$;

revoke all on function public.revisar_solicitud_mantenimiento(
  uuid, uuid, text, jsonb
) from public, anon, authenticated;

grant execute on function public.revisar_solicitud_mantenimiento(
  uuid, uuid, text, jsonb
) to service_role;

-- ---------------------------------------------------------------------------
-- Actualizar orden de mantenimiento
-- ---------------------------------------------------------------------------

create or replace function public.actualizar_orden_mantenimiento(
  p_orden_id uuid,
  p_admin_id uuid,
  p_datos jsonb
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_estado text;
begin
  if p_datos is null or jsonb_typeof(p_datos) <> 'object' then
    raise exception 'Los datos de la orden no son válidos.'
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

  select o.estado_ejecucion into v_estado
  from public.ordenes_mantenimiento o
  where o.id = p_orden_id
  for update;

  if not found then
    raise exception 'La orden ya no existe.'
      using errcode = '22023';
  end if;

  if v_estado = 'completada' or v_estado = 'cancelada' then
    raise exception 'La orden ya está cerrada y no se puede modificar.'
      using errcode = '22023';
  end if;

  update public.ordenes_mantenimiento
  set
    estado_ejecucion = p_datos ->> 'estado_ejecucion',
    fecha_inicio = nullif(btrim(coalesce(p_datos ->> 'fecha_inicio', '')), '')::date,
    fecha_fin = nullif(btrim(coalesce(p_datos ->> 'fecha_fin', '')), '')::date,
    tecnico_ejecutor = nullif(btrim(coalesce(p_datos ->> 'tecnico_ejecutor', '')), ''),
    tiempo_invertido = nullif(btrim(coalesce(p_datos ->> 'tiempo_invertido', '')), ''),
    trabajo_realizado = nullif(btrim(coalesce(p_datos ->> 'trabajo_realizado', '')), ''),
    repuestos_utilizados = nullif(btrim(coalesce(p_datos ->> 'repuestos_utilizados', '')), ''),
    resultado = nullif(btrim(coalesce(p_datos ->> 'resultado', '')), ''),
    observaciones_cierre = nullif(btrim(coalesce(p_datos ->> 'observaciones_cierre', '')), ''),
    recibido_conforme_por = nullif(btrim(coalesce(p_datos ->> 'recibido_conforme_por', '')), ''),
    firma_fecha = nullif(btrim(coalesce(p_datos ->> 'firma_fecha', '')), '')::date,
    actualizado_en = now()
  where id = p_orden_id;
end;
$$;

revoke all on function public.actualizar_orden_mantenimiento(
  uuid, uuid, jsonb
) from public, anon, authenticated;

grant execute on function public.actualizar_orden_mantenimiento(
  uuid, uuid, jsonb
) to service_role;
