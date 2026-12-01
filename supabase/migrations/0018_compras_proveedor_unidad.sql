-- Proveedor y unidad (métrica) opcional por ítem.
--
-- La cantidad sigue siendo un entero: representa piezas. La unidad es una
-- etiqueta libre y opcional ("litros", "cajas", etc.). Un ítem como una
-- carretilla no lleva unidad; uno como un vaso de precipitados puede indicar
-- "litros" y una cantidad de 5.
--
-- El proveedor también es opcional. Ambos se guardan como snapshot en el
-- detalle de la solicitud para que el historial no dependa del catálogo.
--
-- Además, el administrador puede crear solicitudes de compra.

alter table public.catalogo_compra
  add column if not exists proveedor text;

alter table public.catalogo_compra
  add column if not exists unidad text;

alter table public.catalogo_compra
  drop constraint if exists catalogo_compra_proveedor_check;

alter table public.catalogo_compra
  add constraint catalogo_compra_proveedor_check
  check (proveedor is null or char_length(proveedor) between 2 and 120);

alter table public.catalogo_compra
  drop constraint if exists catalogo_compra_unidad_check;

alter table public.catalogo_compra
  add constraint catalogo_compra_unidad_check
  check (unidad is null or char_length(unidad) between 1 and 40);

alter table public.solicitudes_compra_detalle
  add column if not exists proveedor text;

alter table public.solicitudes_compra_detalle
  add column if not exists unidad text;

alter table public.solicitudes_compra_detalle
  drop constraint if exists solicitudes_compra_detalle_proveedor_check;

alter table public.solicitudes_compra_detalle
  add constraint solicitudes_compra_detalle_proveedor_check
  check (proveedor is null or char_length(proveedor) between 2 and 120);

alter table public.solicitudes_compra_detalle
  drop constraint if exists solicitudes_compra_detalle_unidad_check;

alter table public.solicitudes_compra_detalle
  add constraint solicitudes_compra_detalle_unidad_check
  check (unidad is null or char_length(unidad) between 1 and 40);

-- ---------------------------------------------------------------------------
-- Inserción de líneas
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
  v_nombre_linea text;
  v_cantidad numeric;
  v_proveedor text;
  v_unidad text;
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
    v_item_id := nullif(
      btrim(coalesce(v_linea ->> 'item_id', '')),
      ''
    )::uuid;

    if v_item_id is not null then
      select * into v_item
      from public.catalogo_compra
      where id = v_item_id and activo;

      if not found then
        raise exception 'Uno de los ítems seleccionados no existe o está inactivo.'
          using errcode = '22023';
      end if;

      v_nombre_linea := v_item.nombre;
      v_proveedor := v_item.proveedor;
      v_unidad := v_item.unidad;
    else
      v_nombre_linea := btrim(coalesce(v_linea ->> 'nombre', ''));
      v_proveedor := nullif(
        btrim(coalesce(v_linea ->> 'proveedor', '')),
        ''
      );
      v_unidad := nullif(btrim(coalesce(v_linea ->> 'unidad', '')), '');

      if char_length(v_nombre_linea) < 2
        or char_length(v_nombre_linea) > 120 then
        raise exception 'Escribe el nombre del ítem (2 a 120 caracteres).'
          using errcode = '22023';
      end if;

      if v_proveedor is not null and char_length(v_proveedor) > 120 then
        raise exception 'El proveedor no puede superar 120 caracteres.'
          using errcode = '22023';
      end if;

      if v_unidad is not null and char_length(v_unidad) > 40 then
        raise exception 'La unidad no puede superar 40 caracteres.'
          using errcode = '22023';
      end if;
    end if;

    v_cantidad := (v_linea ->> 'cantidad')::numeric;

    if v_cantidad is null
      or v_cantidad <> trunc(v_cantidad)
      or v_cantidad < 1
      or v_cantidad > 9999 then
      raise exception 'La cantidad debe ser un número entero entre 1 y 9999.'
        using errcode = '22023';
    end if;

    v_orden := v_orden + 1;

    insert into public.solicitudes_compra_detalle (
      solicitud_id,
      item_id,
      item_nombre,
      cantidad,
      orden,
      es_libre,
      proveedor,
      unidad
    )
    values (
      p_solicitud_id,
      v_item_id,
      v_nombre_linea,
      v_cantidad::integer,
      v_orden,
      v_item_id is null,
      v_proveedor,
      v_unidad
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
-- Crear solicitud (usuario o administrador)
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
      and p.rol in ('usuario', 'admin')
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
