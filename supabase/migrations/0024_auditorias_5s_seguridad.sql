-- Auditorías 5S y de seguridad.
--
-- Ambos módulos usan el catálogo global `laboratorios` y el mismo esquema de
-- permisos: admin configura y ejecuta; consultor solo lee. Las escrituras de la
-- app pasan por service_role, pero las políticas RLS protegen la API REST.

-- ============================================================================
-- Helpers de permisos
-- ============================================================================

create or replace function public.puede_leer_auditorias()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$ select public.tiene_rol('admin', 'consultor'); $$;

create or replace function public.puede_escribir_auditorias()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$ select public.tiene_rol('admin'); $$;

revoke all on function public.puede_leer_auditorias() from public, anon;
revoke all on function public.puede_escribir_auditorias() from public, anon;
grant execute on function public.puede_leer_auditorias()
  to authenticated, service_role;
grant execute on function public.puede_escribir_auditorias()
  to authenticated, service_role;

-- ============================================================================
-- Secuencias de numeración
-- ============================================================================

create sequence if not exists public.auditorias_5s_numero_seq;
create sequence if not exists public.auditorias_seguridad_numero_seq;

-- ============================================================================
-- Catálogo 5S
-- ============================================================================

create table if not exists public.catalogo_pasos_5s (
  paso int primary key check (paso between 1 and 5),
  nombre text not null,
  peso numeric(6,2) not null check (peso > 0),
  orden int not null default 0,
  activo boolean not null default true,
  actualizado_en timestamptz not null default now()
);

create table if not exists public.catalogo_criterios_5s (
  id uuid primary key default gen_random_uuid(),
  paso int not null references public.catalogo_pasos_5s (paso) on delete cascade,
  texto text not null check (char_length(texto) between 5 and 500),
  puntaje_maximo numeric(5,2) not null default 5
    check (puntaje_maximo > 0 and puntaje_maximo <= 100),
  ayuda text check (ayuda is null or char_length(ayuda) <= 1000),
  orden int not null default 0,
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create index if not exists idx_criterios_5s_paso
  on public.catalogo_criterios_5s (paso, orden);

-- ============================================================================
-- Auditorías 5S
-- ============================================================================

create table if not exists public.auditorias_5s (
  id uuid primary key default gen_random_uuid(),
  numero text not null unique default (
    'A5S-' || to_char(now() at time zone 'America/El_Salvador', 'YYYY') || '-' ||
    lpad(nextval('public.auditorias_5s_numero_seq')::text, 4, '0')
  ),
  laboratorio_id uuid not null
    references public.laboratorios (id) on delete restrict,
  fecha date not null,
  anio int generated always as (extract(year from fecha)::int) stored,
  trimestre text generated always as (
    'Q' || extract(quarter from fecha)::int
  ) stored,
  estado text not null default 'borrador'
    check (estado in ('borrador', 'completada')),
  auditor_id uuid references public.perfiles (id) on delete set null,
  auditores text,
  observaciones text check (observaciones is null or char_length(observaciones) <= 2000),
  puntaje_total numeric(8,2) not null default 0,
  puntaje_maximo numeric(8,2) not null default 0,
  porcentaje numeric(5,2) not null default 0,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  completado_en timestamptz,
  unique (laboratorio_id, fecha)
);

create index if not exists idx_auditorias_5s_fecha
  on public.auditorias_5s (anio desc, fecha desc);

create index if not exists idx_auditorias_5s_laboratorio
  on public.auditorias_5s (laboratorio_id, fecha desc);

create table if not exists public.auditorias_5s_respuestas (
  id uuid primary key default gen_random_uuid(),
  auditoria_id uuid not null
    references public.auditorias_5s (id) on delete cascade,
  paso int not null check (paso between 1 and 5),
  criterio_orden int not null,
  criterio_texto text not null,
  puntaje_maximo numeric(5,2) not null check (puntaje_maximo > 0),
  puntaje numeric(5,2) not null default 0
    check (puntaje >= 0 and puntaje <= puntaje_maximo),
  hallazgos int not null default 0 check (hallazgos between 0 and 99),
  observacion text check (observacion is null or char_length(observacion) <= 1000),
  orden int not null default 0,
  unique (auditoria_id, paso, criterio_orden)
);

create index if not exists idx_respuestas_5s_auditoria
  on public.auditorias_5s_respuestas (auditoria_id, paso, orden);

-- ============================================================================
-- Catálogo de riesgos de seguridad
-- ============================================================================

create table if not exists public.catalogo_riesgos_seguridad (
  id uuid primary key default gen_random_uuid(),
  laboratorio_id uuid not null
    references public.laboratorios (id) on delete cascade,
  categoria text not null
    check (categoria in ('acto_inseguro', 'condicion_insegura')),
  descripcion text not null check (char_length(descripcion) between 3 and 500),
  peso int not null default 1 check (peso between 1 and 5),
  orden int not null default 0,
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique (laboratorio_id, categoria, descripcion)
);

create index if not exists idx_riesgos_seguridad_lab
  on public.catalogo_riesgos_seguridad (laboratorio_id, categoria, orden);

-- ============================================================================
-- Auditorías de seguridad
-- ============================================================================

create table if not exists public.auditorias_seguridad (
  id uuid primary key default gen_random_uuid(),
  numero text not null unique default (
    'AS-' || to_char(now() at time zone 'America/El_Salvador', 'YYYY') || '-' ||
    lpad(nextval('public.auditorias_seguridad_numero_seq')::text, 4, '0')
  ),
  laboratorio_id uuid not null
    references public.laboratorios (id) on delete restrict,
  fecha date not null,
  anio int generated always as (extract(year from fecha)::int) stored,
  trimestre text generated always as (
    'Q' || extract(quarter from fecha)::int
  ) stored,
  estado text not null default 'borrador'
    check (estado in ('borrador', 'completada')),
  auditor_id uuid references public.perfiles (id) on delete set null,
  auditores text,
  observaciones text check (observaciones is null or char_length(observaciones) <= 2000),
  peso_total_aplicable numeric(8,2) not null default 0,
  peso_detectado numeric(8,2) not null default 0,
  cumplimiento numeric(5,2) not null default 100,
  indice_riesgo numeric(5,2) not null default 0,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  completado_en timestamptz,
  unique (laboratorio_id, fecha)
);

create index if not exists idx_auditorias_seguridad_fecha
  on public.auditorias_seguridad (anio desc, fecha desc);

create index if not exists idx_auditorias_seguridad_laboratorio
  on public.auditorias_seguridad (laboratorio_id, fecha desc);

create table if not exists public.auditorias_seguridad_respuestas (
  id uuid primary key default gen_random_uuid(),
  auditoria_id uuid not null
    references public.auditorias_seguridad (id) on delete cascade,
  riesgo_id uuid references public.catalogo_riesgos_seguridad (id) on delete set null,
  categoria text not null
    check (categoria in ('acto_inseguro', 'condicion_insegura')),
  descripcion text not null,
  peso_original int not null check (peso_original between 1 and 5),
  peso_aplicado int not null check (peso_aplicado between 1 and 5),
  motivo_ajuste text check (motivo_ajuste is null or char_length(motivo_ajuste) <= 1000),
  evaluacion text not null default 'pendiente'
    check (evaluacion in ('pendiente', 'cumple', 'no_cumple', 'no_aplica')),
  hallazgo text check (hallazgo is null or char_length(hallazgo) <= 2000),
  accion text check (accion is null or char_length(accion) <= 2000),
  responsable text check (responsable is null or char_length(responsable) <= 120),
  fecha_compromiso date,
  orden int not null default 0,
  unique (auditoria_id, riesgo_id)
);

create index if not exists idx_respuestas_seguridad_auditoria
  on public.auditorias_seguridad_respuestas (auditoria_id, categoria, orden);

-- ============================================================================
-- Triggers de actualización
-- ============================================================================

drop trigger if exists catalogo_pasos_5s_actualizado_en
  on public.catalogo_pasos_5s;
create trigger catalogo_pasos_5s_actualizado_en
  before update on public.catalogo_pasos_5s
  for each row execute function public.tocar_actualizado_en();

drop trigger if exists catalogo_criterios_5s_actualizado_en
  on public.catalogo_criterios_5s;
create trigger catalogo_criterios_5s_actualizado_en
  before update on public.catalogo_criterios_5s
  for each row execute function public.tocar_actualizado_en();

drop trigger if exists auditorias_5s_actualizado_en
  on public.auditorias_5s;
create trigger auditorias_5s_actualizado_en
  before update on public.auditorias_5s
  for each row execute function public.tocar_actualizado_en();

drop trigger if exists catalogo_riesgos_seguridad_actualizado_en
  on public.catalogo_riesgos_seguridad;
create trigger catalogo_riesgos_seguridad_actualizado_en
  before update on public.catalogo_riesgos_seguridad
  for each row execute function public.tocar_actualizado_en();

drop trigger if exists auditorias_seguridad_actualizado_en
  on public.auditorias_seguridad;
create trigger auditorias_seguridad_actualizado_en
  before update on public.auditorias_seguridad
  for each row execute function public.tocar_actualizado_en();

-- ============================================================================
-- RLS
-- ============================================================================

alter table public.catalogo_pasos_5s enable row level security;
alter table public.catalogo_criterios_5s enable row level security;
alter table public.auditorias_5s enable row level security;
alter table public.auditorias_5s_respuestas enable row level security;
alter table public.catalogo_riesgos_seguridad enable row level security;
alter table public.auditorias_seguridad enable row level security;
alter table public.auditorias_seguridad_respuestas enable row level security;

do $$
declare
  tabla text;
begin
  foreach tabla in array array[
    'catalogo_pasos_5s',
    'catalogo_criterios_5s',
    'auditorias_5s',
    'auditorias_5s_respuestas',
    'catalogo_riesgos_seguridad',
    'auditorias_seguridad',
    'auditorias_seguridad_respuestas'
  ]
  loop
    execute format('drop policy if exists %I_select on public.%I', tabla, tabla);
    execute format('drop policy if exists %I_insert on public.%I', tabla, tabla);
    execute format('drop policy if exists %I_update on public.%I', tabla, tabla);
    execute format('drop policy if exists %I_delete on public.%I', tabla, tabla);

    execute format(
      'create policy %I_select on public.%I for select to authenticated using (public.puede_leer_auditorias())',
      tabla, tabla
    );
    execute format(
      'create policy %I_insert on public.%I for insert to authenticated with check (public.puede_escribir_auditorias())',
      tabla, tabla
    );
    execute format(
      'create policy %I_update on public.%I for update to authenticated using (public.puede_escribir_auditorias()) with check (public.puede_escribir_auditorias())',
      tabla, tabla
    );
    execute format(
      'create policy %I_delete on public.%I for delete to authenticated using (public.puede_escribir_auditorias())',
      tabla, tabla
    );
  end loop;
end;
$$;

revoke all on public.catalogo_pasos_5s from anon, authenticated;
revoke all on public.catalogo_criterios_5s from anon, authenticated;
revoke all on public.auditorias_5s from anon, authenticated;
revoke all on public.auditorias_5s_respuestas from anon, authenticated;
revoke all on public.catalogo_riesgos_seguridad from anon, authenticated;
revoke all on public.auditorias_seguridad from anon, authenticated;
revoke all on public.auditorias_seguridad_respuestas from anon, authenticated;

grant select, insert, update, delete on
  public.catalogo_pasos_5s,
  public.catalogo_criterios_5s,
  public.auditorias_5s,
  public.auditorias_5s_respuestas,
  public.catalogo_riesgos_seguridad,
  public.auditorias_seguridad,
  public.auditorias_seguridad_respuestas
to authenticated;

grant all on
  public.catalogo_pasos_5s,
  public.catalogo_criterios_5s,
  public.auditorias_5s,
  public.auditorias_5s_respuestas,
  public.catalogo_riesgos_seguridad,
  public.auditorias_seguridad,
  public.auditorias_seguridad_respuestas
to service_role;

grant usage, select on sequence public.auditorias_5s_numero_seq
  to authenticated, service_role;
grant usage, select on sequence public.auditorias_seguridad_numero_seq
  to authenticated, service_role;

-- ============================================================================
-- Semilla 5S
-- ============================================================================

insert into public.catalogo_pasos_5s (paso, nombre, peso, orden)
values
  (1, 'Seleccionar', 20, 1),
  (2, 'Ordenar', 25, 2),
  (3, 'Limpiar', 15, 3),
  (4, 'Estandarizar', 15, 4),
  (5, 'Disciplina', 15, 5)
on conflict (paso) do nothing;

insert into public.catalogo_criterios_5s (paso, texto, puntaje_maximo, orden)
select v.paso, v.texto, 5, v.orden
from (
  values
    (1, 'Los equipos y materiales están clasificados y etiquetados claramente según su función y uso.', 1),
    (1, 'Se ha eliminado el equipo y material innecesario o en desuso para evitar obstrucciones.', 2),
    (1, 'Existe un sistema establecido para identificar y desechar componentes electrónicos defectuosos o no utilizados.', 3),
    (1, 'Se han separado claramente las herramientas manuales, componentes eléctricos, mecánicos y otros materiales según su categoría.', 4),
    (2, 'Los equipos y herramientas están organizados de manera lógica y fácilmente accesible para estudiantes y profesores.', 1),
    (2, 'Se han designado áreas específicas para diferentes etapas de proyectos o procesos de fabricación.', 2),
    (2, 'Existe un sistema de etiquetado claro para identificar la ubicación de los elementos y minimizar el tiempo de búsqueda.', 3),
    (2, 'Los dispositivos de seguridad están claramente marcados, muy visibles y sin obstrucción.', 4),
    (2, 'Se utilizan estantes, gabinetes y contenedores adecuados para mantener los elementos en su lugar y evitar riesgos de accidentes o daños.', 5),
    (3, 'Se lleva a cabo una limpieza regular y programada de todas las áreas del laboratorio, incluyendo áreas de trabajo, pisos y equipos.', 1),
    (3, 'Se siguen procedimientos específicos para limpiar equipos sensibles y prevenir daños durante el proceso de limpieza.', 2),
    (3, 'Se realiza un mantenimiento regular de los equipos para garantizar su funcionamiento óptimo y prolongar su vida útil.', 3),
    (4, 'Se han establecido estándares y procedimientos claros para cada una de las 5S en el laboratorio.', 1),
    (4, 'Se realizan inspecciones periódicas para evaluar el cumplimiento de los estándares establecidos y tomar medidas correctivas cuando sea necesario.', 2),
    (4, 'Se documentan y comunican los resultados de las auditorías de las 5S para mantener la transparencia y la responsabilidad.', 3),
    (5, 'Existe un compromiso por parte de estudiantes y personal del laboratorio para mantener las 5S en todo momento.', 1),
    (5, 'Se llevan a cabo reuniones regulares para revisar el progreso de las 5S y abordar cualquier problema o mejora necesaria.', 2),
    (5, 'Se implementan medidas disciplinarias cuando sea necesario para garantizar el cumplimiento continuo de las 5S.', 3)
) as v(paso, texto, orden)
where not exists (select 1 from public.catalogo_criterios_5s);

-- ============================================================================
-- Semilla de riesgos de seguridad
-- ============================================================================
-- La hoja "Lab. Ciencia de Datos" del Excel se mapea al laboratorio IA y la
-- hoja "Labs. Computo" se replica en LC1–LC5, porque el catálogo global tiene
-- esos códigos.

insert into public.catalogo_riesgos_seguridad
  (laboratorio_id, categoria, descripcion, peso, orden)
select l.id, v.categoria, v.descripcion, v.peso, v.orden
from (
  values
    ('MYH', 'acto_inseguro', 'Uso inadecuado de máquinas.', 2, 1),
    ('MYH', 'condicion_insegura', 'Máquinas en mal estado.', 2, 1),
    ('MYH', 'acto_inseguro', 'Uso de herramientas afiladas o giratorias.', 3, 2),
    ('MYH', 'condicion_insegura', 'Cables en mal estado.', 1, 2),
    ('MYH', 'acto_inseguro', 'Falta del equipo de protección personal.', 1, 3),
    ('MYH', 'condicion_insegura', 'Falta de mantenimiento.', 3, 3),
    ('MYH', 'acto_inseguro', 'Manipulación inadecuada de la electricidad.', 2, 4),
    ('MYH', 'condicion_insegura', 'Falta de delimitación de pasillos.', 4, 4),
    ('MYH', 'acto_inseguro', 'Generar sobrecargas.', 1, 5),
    ('MYH', 'condicion_insegura', 'Poco orden y aseo dentro del área.', 3, 5),
    ('MYH', 'acto_inseguro', 'Falta de tapones auditivos.', 5, 6),
    ('MYH', 'condicion_insegura', 'Almacenamiento inadecuado de materiales.', 4, 6),
    ('MYH', 'acto_inseguro', 'Falta de utilización guantes.', 2, 7),
    ('MYH', 'condicion_insegura', 'Falta de señalizaciones de seguridad.', 4, 7),
    ('MYH', 'acto_inseguro', 'No usar gafas.', 2, 8),
    ('MYH', 'condicion_insegura', 'Acumulación de residuos o desechos de distintos materiales.', 3, 8),
    ('MYH', 'acto_inseguro', 'No utilizar mascarillas.', 4, 9),
    ('MYH', 'condicion_insegura', 'No todos los materiales están en los gabinetes o en su lugar correspondiente.', 4, 9),
    ('MYH', 'acto_inseguro', 'Posturas forzadas o repetitivas.', 1, 10),
    ('MYH', 'condicion_insegura', 'No hay designaciones de áreas para diferentes etapas de proyectos.', 3, 10),
    ('MYH', 'acto_inseguro', 'Levantar más peso del debido sin ayuda.', 1, 11),
    ('MYH', 'condicion_insegura', 'Ausencia de delimitación en las áreas de trabajo.', 3, 11),
    ('MYH', 'acto_inseguro', 'Acumulación de viruta en lugares propensos a incendio sin darse cuenta.', 1, 12),
    ('MYH', 'condicion_insegura', 'Falta de equipo de protección personal (EPP)', 2, 12),
    ('MYH', 'acto_inseguro', 'Uso incorrecto de equipos eléctricos.', 1, 13),
    ('MYH', 'condicion_insegura', 'Ausencia de señalización que indique la distancia mínima de seguridad alrededor de las máquinas.', 2, 13),
    ('MYH', 'acto_inseguro', 'No respetar la distancia al momento de utilizar ciertas máquinas o herramientas.', 2, 14),
    ('MYH', 'condicion_insegura', 'Sillas en mal estado.', 1, 14),
    ('CIV', 'acto_inseguro', 'Mala organización para trabajar.', 2, 1),
    ('CIV', 'condicion_insegura', 'Almacenamiento inadecuado de materiales, incluyendo falta de rotulación.', 2, 1),
    ('CIV', 'acto_inseguro', 'Desorden en el área.', 2, 2),
    ('CIV', 'condicion_insegura', 'Falta de señalización de seguridad.', 2, 2),
    ('CIV', 'acto_inseguro', 'Uso de equipos eléctricos cerca de agua.', 1, 3),
    ('CIV', 'condicion_insegura', 'Falta de mantenimiento en la maquinaria.', 2, 3),
    ('CIV', 'acto_inseguro', 'Provocar sobrecargas.', 1, 4),
    ('CIV', 'condicion_insegura', 'Espacios reducidos o desorden en el área.', 3, 4),
    ('CIV', 'acto_inseguro', 'Proyecciones de partículas (viruta) o al realizar pruebas de impacto.', 1, 5),
    ('CIV', 'condicion_insegura', 'Muchos materiales están regados y no son utilizados.', 2, 5),
    ('CIV', 'acto_inseguro', 'No utilizar el EPP.', 1, 6),
    ('CIV', 'condicion_insegura', 'Obstrucción al acceso de la alarma y los extintores de incendio.', 2, 6),
    ('CIV', 'acto_inseguro', 'Contacto con algún químico sin el cuidado debido.', 1, 7),
    ('CIV', 'condicion_insegura', 'Falta de estantes para las herramientas.', 1, 7),
    ('CIV', 'acto_inseguro', 'Realizar cargas más pesadas de lo que puden soportar o sin la técnica adecuada.', 1, 8),
    ('CIV', 'condicion_insegura', 'Los equipos no tienen un acceso fácil.', 2, 8),
    ('CIV', 'acto_inseguro', 'Posturas forzadas al manipular ciertos equipos.', 1, 9),
    ('CIV', 'acto_inseguro', 'No respetar la zona de seguridad al utilizar cierta maquinaria.', 1, 10),
    ('AUT', 'acto_inseguro', 'Manipular el equipo eléctrico conectado.', 2, 1),
    ('AUT', 'condicion_insegura', 'Materiales no clasificados.', 3, 1),
    ('AUT', 'acto_inseguro', 'Alterar el sistema de seguridad de las máquinas.', 2, 2),
    ('AUT', 'condicion_insegura', 'Materiales innecesarios en el laboratorio.', 4, 2),
    ('AUT', 'acto_inseguro', 'Realizar conexiones eléctricas improvisadas o defectuosas.', 2, 3),
    ('AUT', 'condicion_insegura', 'Los materiales no se encuentran ordenados.', 4, 3),
    ('AUT', 'acto_inseguro', 'Dejar herramientas o cables tirados que impidan el paso o limiten el espacio.', 2, 4),
    ('AUT', 'condicion_insegura', 'Cables eléctricos expuestos o dañados.', 2, 4),
    ('AUT', 'acto_inseguro', 'Generar sobrecara de los sistemas eléctricos.', 1, 5),
    ('AUT', 'condicion_insegura', 'Sillas flojas.', 2, 5),
    ('AUT', 'acto_inseguro', 'No estar pendiente de los equipos.', 1, 6),
    ('BIO', 'acto_inseguro', 'No limpiar adecuadamente.', 1, 1),
    ('BIO', 'condicion_insegura', 'Exceso de materiales innecesarios en el área.', 1, 1),
    ('BIO', 'acto_inseguro', 'No utilizar el EPP.', 1, 2),
    ('BIO', 'condicion_insegura', 'Los materiales no se encuentran ordenados.', 1, 2),
    ('BIO', 'acto_inseguro', 'Comer, beber o usar el celular dentro del laboratorio.', 1, 3),
    ('BIO', 'acto_inseguro', 'No lavar las manos antes o después de manipular muestras.', 1, 4),
    ('BIO', 'acto_inseguro', 'Manipular equipos sin capacitación.', 1, 5),
    ('ENE', 'acto_inseguro', 'Manipular equipos eléctricos aún conectados.', 2, 1),
    ('ENE', 'condicion_insegura', 'Mantenimiento irregular de los equipos.', 3, 1),
    ('ENE', 'acto_inseguro', 'Manipular el equipo con las manos mojadas.', 1, 2),
    ('ENE', 'condicion_insegura', 'No hay alarma de emergencia.', 1, 2),
    ('ENE', 'acto_inseguro', 'Dejar cables sueltos o en cualquier lugar sin cuidado.', 1, 3),
    ('ENE', 'acto_inseguro', 'No verificar los instrumentos antes de usarlas.', 1, 4),
    ('ENE', 'acto_inseguro', 'Descuidar el uso de elementos de protección personal (EPP).', 1, 5),
    ('ENE', 'acto_inseguro', 'Usar herramientas metálicas cerca de conexiones eléctricas vivas.', 1, 6),
    ('IND', 'acto_inseguro', 'No usar el equipo de protección personal.', 1, 1),
    ('IND', 'condicion_insegura', 'Materiales desordenados.', 1, 1),
    ('IND', 'acto_inseguro', 'Comer o beber dentro del laboratorio.', 1, 2),
    ('IND', 'condicion_insegura', 'No hay un sistema de etiquetado.', 3, 2),
    ('IND', 'acto_inseguro', 'Utilizar equipos sin capacitación previa.', 1, 3),
    ('IND', 'condicion_insegura', 'No hay procedimientos específicos para limpiar equipos sensibles.', 2, 3),
    ('IND', 'acto_inseguro', 'No limpiar derrames de inmediato o sin el procedimiento adecuado.', 1, 4),
    ('IND', 'condicion_insegura', 'Equipos en mal estado.', 2, 4),
    ('IND', 'acto_inseguro', 'Desconectar equipos bruscamente o sin autorización.', 2, 5),
    ('IND', 'acto_inseguro', 'Dejar materiales sin etiquetar o en desorden.', 2, 6),
    ('IND', 'acto_inseguro', 'No seguir los procedimientos establecidos o protocolos de seguridad.', 1, 7),
    ('QUI', 'acto_inseguro', 'Manipulación de materiales y/o químicos sin protección.', 2, 1),
    ('QUI', 'condicion_insegura', 'Mal almacenamiento de reactivos químicos.', 1, 1),
    ('QUI', 'acto_inseguro', 'Mezclar sustancias sin conocer su reacción.', 2, 2),
    ('QUI', 'condicion_insegura', 'Recipientes mal etiquetados o sin etiquetas.', 2, 2),
    ('QUI', 'acto_inseguro', 'Manipulación de materiales sin conocimientos previos.', 1, 3),
    ('QUI', 'condicion_insegura', 'Equipo de laboratorio defectuoso o deteriorado.', 1, 3),
    ('QUI', 'acto_inseguro', 'Almacenar sustancias con una mala rotulación o sin ella.', 1, 4),
    ('QUI', 'acto_inseguro', 'Descuidar sustancias reactivas, materiales o máquinas encendidas.', 2, 5),
    ('QUI', 'acto_inseguro', 'No limpiar el área de trabajo de derrames o residuos químicos.', 1, 6),
    ('QUI', 'acto_inseguro', 'No respetar las normas de seguridad  o mantener el área de trabajo excluida de materiales personales.', 1, 7),
    ('QUI', 'acto_inseguro', 'Ingerir alimentos o bebidas dentro del laboratorio.', 1, 8),
    ('SOFT', 'acto_inseguro', 'Riesgos de realizar conexiones inadecuadas.', 2, 1),
    ('SOFT', 'condicion_insegura', 'Riesgos asociados a la electricidad.', 2, 1),
    ('SOFT', 'acto_inseguro', 'Ingerir alimento dentro del laboratorio.', 1, 2),
    ('IA', 'acto_inseguro', 'Riesgo por generar conexiones indebidas.', 2, 1),
    ('IA', 'condicion_insegura', 'Los materiales no están etiquetados', 3, 1),
    ('IA', 'acto_inseguro', 'Comer o beber dentro del laboratorio.', 1, 2),
    ('IA', 'condicion_insegura', 'Los materiales están en desorden.', 3, 2),
    ('IA', 'condicion_insegura', 'Hay cajas en desuso.', 2, 3),
    ('IA', 'condicion_insegura', 'No hay procedimientos específicos para limpiar equipos sensibles.', 2, 4),
    ('IA', 'condicion_insegura', 'No existen áreas para proyectos.', 3, 5),
    ('MEC', 'acto_inseguro', 'Comer en estaciones de trabajo.', 2, 1),
    ('MEC', 'condicion_insegura', 'Falta de mantenimiento de equipos.', 3, 1),
    ('MEC', 'acto_inseguro', 'No tener precaución alrededor de algunos equipos o máquinas.', 2, 2),
    ('MEC', 'condicion_insegura', 'Sillas flojas.', 2, 2),
    ('MEC', 'acto_inseguro', 'Trabajar sin las medidas de seguridad adecuadas.', 3, 3),
    ('MEC', 'condicion_insegura', 'Maquinaria en mal estado.', 2, 3),
    ('MEC', 'acto_inseguro', 'Hacer conexiones eléctricas indebidas.', 2, 4),
    ('MEC', 'condicion_insegura', 'Desorden en algunas áreas.', 4, 4),
    ('MEC', 'acto_inseguro', 'Manipulación del panel eléctrico sin precaución.', 2, 5),
    ('MEC', 'acto_inseguro', 'Manipulación de equipos sin reservas o supervisión.', 5, 6),
    ('MEC', 'acto_inseguro', 'Intentar hacer mantenimientos sin conocimientos previos.', 4, 7),
    ('FIS', 'acto_inseguro', 'Manipulación de herramientas sin autorización.', 2, 1),
    ('FIS', 'condicion_insegura', 'Materiales desordenados.', 2, 1),
    ('FIS', 'acto_inseguro', 'Manipulación de herramientas sin conocimientos.', 2, 2),
    ('FIS', 'condicion_insegura', 'Falta de rotulación.', 3, 2),
    ('FIS', 'acto_inseguro', 'No seguir las ordenes del laboratorio.', 1, 3),
    ('FIS', 'condicion_insegura', 'Materiales dañados.', 2, 3),
    ('FIS', 'acto_inseguro', 'No utilizar EPP.', 1, 4),
    ('FIS', 'condicion_insegura', 'Insuficientes materiales.', 3, 4),
    ('FIS', 'acto_inseguro', 'Manipulación erronea de herramientas.', 2, 5),
    ('FIS', 'condicion_insegura', 'Fata de clasificación de materiales.', 3, 5),
    ('FIS', 'acto_inseguro', 'Descuidar las herramientas.', 2, 6),
    ('RED', 'acto_inseguro', 'Riesgos de realizar conexiones inadecuadas.', 3, 1),
    ('RED', 'condicion_insegura', 'Riesgos asociados a la electricidad.', 3, 1),
    ('RED', 'acto_inseguro', 'Ingerir alimento dentro del laboratorio.', 1, 2),
    ('TEL', 'acto_inseguro', 'Realizar conexiones inadecuadas.', 2, 1),
    ('TEL', 'condicion_insegura', 'Conexiones realizadas con muchas extensiones.', 3, 1),
    ('TEL', 'acto_inseguro', 'Provocar sobrecarga eléctrica.', 2, 2),
    ('TEL', 'condicion_insegura', 'Espacios reducidos y poca facilidad para movilizarse.', 2, 2),
    ('TEL', 'acto_inseguro', 'Comer o beber dentro del laboratorio.', 1, 3),
    ('TEL', 'condicion_insegura', 'Almacenamiento inadecuado de materiales.', 4, 3),
    ('TEL', 'condicion_insegura', 'Conexiones en mal estado.', 4, 4),
    ('TEL', 'condicion_insegura', 'Equipo sin mantenimiento.', 4, 5),
    ('ELE', 'acto_inseguro', 'Conexiones erroneas de componentes.', 2, 1),
    ('ELE', 'condicion_insegura', 'Equipos dañados.', 3, 1),
    ('ELE', 'acto_inseguro', 'Uso inadecuados de los equipos.', 2, 2),
    ('ELE', 'condicion_insegura', 'Falta de mantenimiento.', 2, 2),
    ('ELE', 'condicion_insegura', 'Materiales en desorden.', 3, 3),
    ('ELE', 'condicion_insegura', 'Falta de rotulación.', 3, 4),
    ('ELE', 'condicion_insegura', 'Sillas en mal estado.', 2, 5),
    ('LC1', 'acto_inseguro', 'Riesgos de realizar conexiones inadecuadas.', 2, 1),
    ('LC2', 'acto_inseguro', 'Riesgos de realizar conexiones inadecuadas.', 2, 1),
    ('LC3', 'acto_inseguro', 'Riesgos de realizar conexiones inadecuadas.', 2, 1),
    ('LC4', 'acto_inseguro', 'Riesgos de realizar conexiones inadecuadas.', 2, 1),
    ('LC5', 'acto_inseguro', 'Riesgos de realizar conexiones inadecuadas.', 2, 1),
    ('LC1', 'condicion_insegura', 'Riesgos asociados a la electricidad.', 3, 1),
    ('LC2', 'condicion_insegura', 'Riesgos asociados a la electricidad.', 3, 1),
    ('LC3', 'condicion_insegura', 'Riesgos asociados a la electricidad.', 3, 1),
    ('LC4', 'condicion_insegura', 'Riesgos asociados a la electricidad.', 3, 1),
    ('LC5', 'condicion_insegura', 'Riesgos asociados a la electricidad.', 3, 1),
    ('LC1', 'acto_inseguro', 'Ingerir alimento dentro del laboratorio.', 2, 2),
    ('LC2', 'acto_inseguro', 'Ingerir alimento dentro del laboratorio.', 2, 2),
    ('LC3', 'acto_inseguro', 'Ingerir alimento dentro del laboratorio.', 2, 2),
    ('LC4', 'acto_inseguro', 'Ingerir alimento dentro del laboratorio.', 2, 2),
    ('LC5', 'acto_inseguro', 'Ingerir alimento dentro del laboratorio.', 2, 2)
) as v(codigo, categoria, descripcion, peso, orden)
join public.laboratorios l on l.codigo = v.codigo
where not exists (
  select 1
  from public.catalogo_riesgos_seguridad c
  where c.laboratorio_id = l.id
    and c.categoria = v.categoria
    and c.descripcion = v.descripcion
);
