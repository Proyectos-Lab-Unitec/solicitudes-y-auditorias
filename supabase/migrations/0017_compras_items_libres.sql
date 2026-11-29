-- Permite líneas de texto libre cuando el ítem no está en el catálogo.
--
-- Una solicitud puede mezclar ítems registrados y textos escritos por el
-- usuario. `es_libre` distingue un texto libre de un ítem del catálogo que
-- luego fue eliminado (en ese caso item_id queda null pero es_libre = false).

alter table public.solicitudes_compra_detalle
  add column if not exists es_libre boolean not null default false;

alter table public.solicitudes_compra_detalle
  drop constraint if exists solicitudes_compra_detalle_item_nombre_check;

alter table public.solicitudes_compra_detalle
  add constraint solicitudes_compra_detalle_item_nombre_check
  check (char_length(item_nombre) between 2 and 120);

create unique index if not exists solicitudes_compra_detalle_nombre_unico
  on public.solicitudes_compra_detalle (solicitud_id, lower(item_nombre));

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
    else
      v_nombre_linea := btrim(coalesce(v_linea ->> 'nombre', ''));

      if char_length(v_nombre_linea) < 2
        or char_length(v_nombre_linea) > 120 then
        raise exception 'Escribe el nombre del ítem (2 a 120 caracteres).'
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
      es_libre
    )
    values (
      p_solicitud_id,
      v_item_id,
      v_nombre_linea,
      v_cantidad::integer,
      v_orden,
      v_item_id is null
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
