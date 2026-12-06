-- Corrección: PostgreSQL no permite convertir jsonb a text[] directamente.
--
-- Se agrega un helper que transforma un arreglo JSON de textos en text[] y se
-- reemplazan las dos funciones que insertan/actualizan las actividades.

create or replace function public.texto_array_json(p_valor jsonb)
returns text[]
language sql
immutable
set search_path = public, pg_temp
as $$
  select coalesce(
    case
      when jsonb_typeof(p_valor) = 'array'
        then array(select jsonb_array_elements_text(p_valor))
      else '{}'::text[]
    end,
    '{}'::text[]
  );
$$;

revoke all on function public.texto_array_json(jsonb)
  from public, anon, authenticated;
grant execute on function public.texto_array_json(jsonb)
  to service_role;

-- ---------------------------------------------------------------------------
-- Crear solicitud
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
    public.texto_array_json(p_datos -> 'actividades'),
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
-- Actualizar solicitud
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
    actividades = public.texto_array_json(p_datos -> 'actividades'),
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
