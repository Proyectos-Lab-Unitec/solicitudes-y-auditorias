# Solicitudes y Auditorías — Gestión de Laboratorios

Sistema interno de la **Coordinación de Laboratorios de Ingeniería de UNITEC**
para gestionar solicitudes de compra, mantenimiento, descarte y auditorías 5S,
de seguridad y de cómputo.

## Stack

- **Next.js 16** (App Router, Turbopack)
- **TypeScript**
- **Tailwind CSS 4**
- **Supabase**: autenticación, base de datos y Storage
- **Netlify** para el despliegue (plan gratuito por créditos)

## Identidad visual

Se reutiliza la paleta de LabHub y Asistencias de Laboratorios:

| Token | Valor | Uso |
| --- | --- | --- |
| `--fondo` | `#07065d` | Fondo de acceso |
| `--fondo-profundo` | `#04042e` | Overlay del fondo |
| `--superficie-azul` | `#06065c` | Botones y cabeceras |
| `--acento` | `#0f49b6` | Hover, enlaces y énfasis |
| `--acento-claro` | `#6ea2ff` | Texto secundario sobre azul |
| `--superficie-clara` | `#f3f4f6` | Fondo de contenido |
| `--tarjeta` | `#ffffff` | Tarjetas y formularios |
| `--borde` | `#e3e8f2` | Bordes |
| `--texto` | `#0a1633` | Texto principal |
| `--tenue` | `#56648a` | Texto secundario |

## Requisitos

- Node.js 20 o superior
- npm
- Un proyecto de Supabase

## Puesta en marcha

```bash
npm install
cp .env.example .env.local
npm run dev
```

Abre `http://localhost:3000`.

## Variables de entorno

```dotenv
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
NEXT_PUBLIC_DOMINIO_INSTITUCIONAL=unitec.edu,unitec.edu.hn
SUPABASE_SERVICE_ROLE_KEY=
POWER_AUTOMATE_URL=
```

- Las variables `NEXT_PUBLIC_*` se inlinean en el build: deben existir antes de
  `npm run build`.
- `SUPABASE_SERVICE_ROLE_KEY` es **solo de servidor**. Se usa para el CRUD de
  usuarios, las solicitudes y las tareas administrativas.
- `POWER_AUTOMATE_URL` es **solo de servidor**. Si falta, la app funciona pero
  no envía correos.
- En desarrollo no se envían correos aunque haya URL: el envío solo se activa
  con `NODE_ENV=production` o con `CORREOS_PERMITIR_LOCAL=true` para pruebas
  controladas con un flujo o un servidor simulado.
- Sin las variables públicas, la pantalla de login funciona pero avisa que
  falta configurar Supabase.

## Base de datos

Las migraciones viven en `supabase/migrations/` y son la fuente de verdad:

| Migración | Contenido |
| --- | --- |
| `0001_perfiles.sql` | `perfiles`, alta automática y cuenta inactiva |
| `0002_roles.sql` | roles `admin`, `usuario`, `consultor`, `checklist` |
| `0003_auditorias_computo.sql` | `labs_computo`, ítems y auditorías |
| `0004_auditorias_semanales.sql` | computadoras, días, equipos y respuestas |
| `0005_trimestres_semanas.sql` | trimestre y número de semana (Q1–Q4) |
| `0006_rls_endurecida.sql` | políticas RLS por rol y cierre de la API |
| `0007_rls_vistas.sql` | cierre automático de vistas y vistas materializadas |
| `0008_anio_auditorias.sql` | año del trimestre en las auditorías de cómputo |
| `0009_revision_semanal_unica.sql` | una sola revisión por semana (sin días) |
| `0010_estados_checkbox.sql` | estados `pendiente`/`ok` y conteo de problemas |
| `0011_config_trimestres.sql` | fechas de inicio por año/trimestre, RLS y recálculo de semanas |
| `0012_trimestres_sin_activo.sql` | trimestres siempre con 10 semanas, sin estado activo/inactivo |
| `0013_laboratorios_globales.sql` | catálogo global de laboratorios para los módulos distintos de cómputo |
| `0014_catalogo_compra.sql` | categorías, catálogo de ítems, imágenes y RLS |
| `0015_solicitudes_compra.sql` | cabecera, líneas, RPC transaccionales y RLS |
| `0016_compras_cantidad_entera.sql` | cantidades enteras y sin unidad obligatoria |
| `0017_compras_items_libres.sql` | ítems libres escritos por el usuario |
| `0018_compras_proveedor_unidad.sql` | proveedor y unidad opcional; admin crea solicitudes |
| `0019_correos_compra.sql` | destinatarios de notificación e historial de envíos |
| `0020_trimestres_service_role.sql` | grants de `service_role` en `trimestres_config` y defaults para tablas nuevas |
| `0024_auditorias_5s_seguridad.sql` | auditorías 5S y de seguridad, catálogos, RLS y semillas |
| `0025_auditorias_usuario_hallazgos.sql` | rol usuario en auditorías y varios hallazgos por riesgo |
| `0026_criterios_5s_por_laboratorio.sql` | criterios 5S editables por laboratorio, sembrados desde los Excel |

En local:

```bash
supabase start
supabase migration up
```

En producción:

```bash
supabase link --project-ref <ref>
supabase db push
```

La cuenta se crea **inactiva** (`activo = false`) hasta que el administrador la
apruebe.

## Datos de demostración (local)

```bash
npm run db:demo
```

El script `scripts/poblar-local.mjs` solo se ejecuta contra Supabase local
(`127.0.0.1` o `localhost`). Es idempotente: crea o actualiza las cuentas demo,
categorías, catálogo, solicitudes de compra con sus líneas y correos, y
auditorías de cómputo con respuestas. No toca los datos que no identifica como
demo.

| Rol | Correo | Contraseña |
| --- | --- | --- |
| Admin | `demo.admin@unitec.edu` | `Demo2026!` |
| Usuario | `demo.usuario@unitec.edu` | `Demo2026!` |
| Usuario | `demo.usuario2@unitec.edu` | `Demo2026!` |
| Checklist | `demo.checklist@unitec.edu` | `Demo2026!` |
| Consultor | `demo.consultor@unitec.edu` | `Demo2026!` |

Rutas recomendadas:

- `/panel` y `/panel/usuarios` con `demo.admin`.
- `/panel/solicitudes` y el catálogo con `demo.admin`.
- `/panel/compras` y `/panel/compras/nueva` con `demo.usuario`.
- `/panel/auditorias/computo` con `demo.checklist`.

Las auditorías sembradas llevan el prefijo `[demo]` en las observaciones para
poder identificarlas y reemplazarlas en cada ejecución.

## Despliegue en Netlify

El repo incluye `netlify.toml` con Node 22. Netlify detecta Next.js 16 con su
adaptador OpenNext, así que no hay que declarar plugins.

1. Importa el repositorio en Netlify.
2. Configura estas variables en **Production** y **Deploy previews**:

   | Variable | Valor |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | `https://<ref>.supabase.co` |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | publishable key del proyecto |
   | `SUPABASE_SERVICE_ROLE_KEY` | service role key (solo servidor) |
   | `POWER_AUTOMATE_URL` | URL del trigger HTTP del flujo de correo (solo servidor) |
   | `NEXT_PUBLIC_DOMINIO_INSTITUCIONAL` | dominios extra; por defecto `unitec.edu` y `unitec.edu.hn` |

   Las variables `NEXT_PUBLIC_*` se incrustan en el build: si cambian, hay que
   volver a desplegar.

3. En Supabase → **Authentication → URL Configuration**:
   - **Site URL**: la URL del sitio en Netlify.
   - **Redirect URLs**: `https://<sitio>.netlify.app/**` y, para desarrollo,
     `http://localhost:3000/**`. El flujo de recuperación de contraseña usa
     `https://<sitio>/auth/callback`, así que esa URL debe quedar cubierta.

4. Aplica las migraciones con `supabase db push` antes del primer despliegue.
5. Crea el primer administrador (ver abajo).

### Primer administrador

El registro público siempre crea cuentas inactivas, así que el primer `admin`
se crea a mano:

1. En Supabase → **Authentication → Users → Add user**, crea el correo con
   contraseña y marca **Auto Confirm User**.
2. En el SQL Editor:

   ```sql
   update public.perfiles
   set rol = 'admin', activo = true
   where correo = 'tu-correo@unitec.edu';
   ```

3. Inicia sesión en la app y desde `/panel/usuarios` crea al resto de cuentas
   (la acción de administración crea la cuenta ya confirmada y activa el perfil).

El registro público crea la cuenta de Auth ya confirmada (sin enviar correo);
el perfil queda inactivo hasta que un administrador lo apruebe. Si necesitas
dar de alta una cuenta sin pasar por `/registro`, usa el CRUD de usuarios.

## Seguridad de la base (RLS)

La API REST de Supabase queda expuesta con la publishable key, así que RLS es la
barrera que impide leer o escribir sin pasar por la app. El modelo está en
`supabase/migrations/0006_rls_endurecida.sql` y sigue el patrón de
`Proyectos/proyectoReserva`:

- `anon` no tiene **ningún** privilegio: todo el sistema exige sesión.
- `authenticated` recibe permisos por tabla; RLS filtra las filas.
- El backend usa `service_role` (bypassa RLS) y es el único que escribe en la
  práctica.
- Una tabla nueva nace **cerrada**: sin grants para `anon`/`authenticated`.
  Además, un event trigger (`rls_por_defecto`) habilita RLS automáticamente en
  cada `CREATE TABLE` dentro de `public`.
- Las vistas nuevas también nacen cerradas y con `security_invoker = true`,
  porque una vista creada por un rol con BYPASSRLS podría saltarse las políticas
  de sus tablas base.

### Helpers

| Función | Qué hace |
| --- | --- |
| `mi_rol()` | Rol del usuario autenticado. |
| `mi_cuenta_activa()` | Si su cuenta está aprobada. |
| `tiene_rol(...)` | Rol permitido **y** cuenta activa. |
| `es_admin()`, `es_usuario()`, `es_consultor()`, `es_checklist()` | Atajos. |
| `puede_leer_computo()` / `puede_escribir_computo()` | Matriz de cómputo. |
| `puede_configurar_trimestres()` | Admin o checklist: editar fechas de trimestres. |
| `puede_leer_laboratorios()` | Admin, usuario, consultor y checklist: leer el catálogo global. |
| `puede_leer_solicitudes()` / `puede_escribir_solicitudes()` | Solicitudes. |

Son `security definer` con `search_path` fijo para leer `perfiles` sin
recursión en las políticas.

### Matriz aplicada

| Tabla | SELECT | INSERT / UPDATE / DELETE |
| --- | --- | --- |
| `perfiles` | propio o admin | propio (sin cambiar rol ni `activo`) o admin |
| `labs_computo`, `computadoras`, `checklist_items`, auditorías, equipos y respuestas | admin, consultor, checklist | solo checklist |
| `trimestres_config` | admin, consultor, checklist | admin y checklist |
| `laboratorios` | admin, usuario, consultor, checklist | solo admin |
| `categorias_compra`, `catalogo_compra` | admin, usuario, consultor | solo admin |
| `solicitudes_compra` | admin/consultor todo; usuario solo las suyas | solo backend (`service_role` / RPC) |
| `solicitudes_compra_detalle` | mismas reglas que su solicitud | solo backend (`service_role` / RPC) |

Admin y consultor son **solo lectura** en el resto de cómputo; `checklist` es el
único que escribe auditorías, laboratorios, computadoras e ítems. La única
excepción es `trimestres_config`, donde admin también puede escribir. Una cuenta
inactiva no pasa ninguna política aunque tenga sesión.

En compras, `authenticated` solo recibe `SELECT`. Crear y editar solicitudes pasa
por las funciones `crear_solicitud_compra` y `actualizar_solicitud_compra`, que
son transaccionales y solo las ejecuta `service_role` desde Server Actions. Así
no se pueden crear cabeceras sin líneas ni falsear estados por REST. Las tablas
de solicitudes guardan snapshots de laboratorio, ítem, proveedor y unidad para
que el borrado físico del catálogo no rompa el historial.

### Cómo agregar una tabla nueva

1. `create table public.mi_tabla (...)` — el event trigger activa RLS y quita
   grants automáticamente.
2. Crea políticas explícitas (`select`, `insert`, `update`, `delete`) con
   `to authenticated` y los helpers de arriba.
3. Concede lo mínimo: `grant select, insert, update, delete on public.mi_tabla
   to authenticated;` (RLS sigue filtrando).
4. Verifica con `npm run db:rls`.

Si creas una función `security definer`, recuerda que PostgreSQL le da
`EXECUTE` a `PUBLIC` por defecto: haz `revoke all on function ... from public,
anon;` y concede solo a quien corresponda.

### Tablas de auditoría (append-only)

Para tablas como `audit_logs`, replica el patrón de `proyectoReserva`:

- `grant select` a `authenticated`, sin `insert/update/delete`.
- Una sola política `select` para admin.
- Los inserts los hace un trigger `security definer` o la `service_role`.
- Sin políticas de `update`/`delete`, la tabla es inmutable desde el cliente.

Por eso una tabla con "una sola política" puede estar **completa**: la ausencia
de políticas de escritura es intencional.

## Prueba local

Con Supabase local (`supabase start`) y la migración aplicada:

```bash
npm run dev
```

| Servicio | URL |
| --- | --- |
| Aplicación | http://localhost:3000 |
| Supabase Studio | http://127.0.0.1:54323 |
| Mailpit (correos) | http://127.0.0.1:54324 |

Para probar el flujo de aprobación, regístrate en `/registro` y luego activa la
cuenta desde el Studio o con SQL:

```sql
update public.perfiles
set activo = true, rol = 'usuario'
where correo = 'jefe@unitec.edu';
```

> `supabase db reset` borra los usuarios y vuelve a aplicar las migraciones.
> Después hay que registrar de nuevo las cuentas de prueba.

## Flujo de acceso

1. La persona se registra en `/registro` con su correo institucional.
2. La cuenta de Auth se crea ya confirmada; no se envía correo de confirmación.
3. El perfil se crea con rol `usuario` y `activo = false`.
4. El administrador revisa la cuenta, la activa y le asigna el rol.
5. La persona inicia sesión en `/login`.

El administrador puede **aprobar** las cuentas registradas o **crear usuarios
directamente** desde el panel, con una contraseña temporal y el rol asignado.

## Roles

| Rol | Acceso |
| --- | --- |
| `admin` | Panel de administración (usuarios, bandeja de compras, catálogo de ítems y laboratorios globales), auditorías 5S, de seguridad y de cómputo; configuración de trimestres. |
| `usuario` | Jefe de área / Instructor: solicitudes de compra, mantenimiento, descarte y auditorías 5S y de seguridad. Los catálogos siguen reservados al admin. |
| `consultor` | Solo lectura de los módulos. |
| `checklist` | Auditorías de cómputo: laboratorios, ítems, registro semanal y configuración de trimestres. |

El auto-registro crea la cuenta como `usuario` inactivo. El administrador la
activa y, si corresponde, cambia el rol a `consultor` o `checklist`. La
navegación y el acceso a cada módulo se validan en el servidor con la matriz de
`src/lib/roles.ts`.

## Panel de administración

El panel tiene un layout con sidebar, navegación por rol y cierre de sesión.
La sección **Usuarios** (solo para `admin`) permite:

- Buscar por nombre o correo y filtrar por rol.
- Ver el resumen de cuentas: total, activas, pendientes y administradores.
- Crear usuarios con nombre, correo, área, rol y contraseña temporal.
- Cambiar el rol: administrador, usuario, consultor o checklist.
- Activar o desactivar cuentas.
- Eliminar usuarios.
- Protecciones: no puedes cambiar tu propio rol, desactivarte, eliminarte ni
  dejar el sistema sin administradores activos.

Requiere `SUPABASE_SERVICE_ROLE_KEY` en el servidor, porque el CRUD bypassa RLS.

### Configuración recomendada en Supabase

- **Auth → Providers → Email**: habilitado.
- **Auth → Settings → Confirm email**: no es necesario activarlo; el registro
  crea la cuenta ya confirmada desde el servidor.
- **Auth → Settings → Allowed email domains**: agregar los dominios
  institucionales (`unitec.edu` y `unitec.edu.hn`) como segunda barrera.
- **Auth → Emails**: el proyecto no usa el SMTP integrado ni un SMTP externo.
  Los correos de Auth los envía la función `send-email` a través del flujo de
  Power Automate que ya usa la app (ver abajo).

### Correos de Auth por Power Automate

El flujo de recuperación de contraseña no depende del correo integrado de
Supabase. Supabase Auth invoca la Edge Function `supabase/functions/send-email`
con un **Send Email Hook**; la función verifica la firma con Standard Webhooks y
reenvía el correo al trigger de Power Automate (`POWER_AUTOMATE_URL`).

Configuración en el proyecto de Supabase (la hace un Owner/Administrator):

1. **Authentication → Hooks → Send Email → HTTPS**
   - URL: `https://<ref>.supabase.co/functions/v1/send-email`
   - Genera el secreto y guárdalo.
2. **Edge Functions → Secrets**:
   - `SEND_EMAIL_HOOK_SECRET`: el `v1,whsec_...` del hook.
   - `POWER_AUTOMATE_URL`: la misma URL del flujo que usa la app.
   - `APP_URL`: la URL pública del sitio.
3. **Authentication → Rate Limits → Emails sent per hour**: al menos `30`.
4. Despliega la función con:

   ```bash
   supabase functions deploy send-email --no-verify-jwt --use-api
   ```

   La función siempre valida la firma del hook; `--no-verify-jwt` solo evita
   que Supabase exija un JWT de usuario, porque Auth no lo envía.

Los secretos locales de la función se documentan en
`supabase/functions/.env.example` (no se versiona el `.env` real).

### Recuperación de contraseña

1. En `/login`, el enlace **¿Olvidaste tu contraseña?** lleva a `/recuperar`.
2. La persona escribe su correo y Supabase dispara el hook de correo.
3. La función construye el enlace con `token_hash`, lo envía por Power Automate
   y el enlace pasa por `/auth/callback`, que crea la sesión de recuperación y
   redirige a `/restablecer`.
4. En `/restablecer` se define la contraseña nueva; luego se cierra la sesión y
   se vuelve a `/login` con un aviso de confirmación.

El callback soporta el flujo PKCE (`?code=`) y `token_hash` + `type`
(`?token_hash=...&type=recovery`). La respuesta de `/recuperar` es siempre
neutra para no revelar si un correo tiene cuenta.

El registro valida el dominio en el navegador y en las acciones del servidor.
Por defecto se aceptan `unitec.edu` y `unitec.edu.hn`;
`NEXT_PUBLIC_DOMINIO_INSTITUCIONAL` solo agrega dominios extra (separados por
coma).

## Rutas actuales

| Ruta | Descripción |
| --- | --- |
| `/` | Redirige a `/login` o `/panel` según la sesión |
| `/login` | Inicio de sesión |
| `/recuperar` | Solicitud de enlace para restablecer contraseña |
| `/restablecer` | Crear una contraseña nueva con la sesión de recuperación |
| `/auth/callback` | Canjea el enlace del correo por una sesión |
| `/registro` | Registro con correo institucional |
| `/panel` | Panel con módulos y estado de la cuenta |
| `/panel/usuarios` | CRUD de usuarios (solo admin) |
| `/panel/solicitudes` | Bandeja de aprobación de compras (solo admin) |
| `/panel/solicitudes/compras/nueva` | Nueva solicitud creada por el admin |
| `/panel/solicitudes/compras/[id]` | Revisión de una solicitud de compra (solo admin) |
| `/panel/solicitudes/compras/catalogo` | Catálogo de ítems de compra (solo admin) |
| `/panel/solicitudes/compras/catalogo/categorias` | Gestión de categorías (solo admin) |
| `/panel/compras` | Solicitudes de compra propias (usuario) o todas en lectura (consultor) |
| `/panel/compras/nueva` | Nueva solicitud con varias líneas (usuario) |
| `/panel/compras/[id]` | Detalle de la solicitud (dueño o consultor) |
| `/panel/compras/[id]/editar` | Editar una solicitud pendiente o devuelta (dueño) |
| `/panel/configuracion/laboratorios` | Catálogo global de laboratorios (solo admin) |
| `/panel/configuracion/correos` | Destinatarios de las notificaciones de compras (solo admin) |
| `/api/solicitudes/[id]/documento` | Descarga del formulario Word de una solicitud |
| `/api/auditorias/5s/[id]/excel` | Descarga la auditoría 5S en Excel |
| `/api/auditorias/seguridad/[id]/excel` | Descarga la auditoría de seguridad en Excel |
| `/panel/mantenimiento` | Solicitudes de mantenimiento (usuario) |
| `/panel/descarte` | Solicitudes de descarte (usuario) |
| `/panel/auditorias/5s` | Auditorías 5S (admin y consultor) |
| `/panel/auditorias/5s/[id]` | Ejecución y detalle de una auditoría 5S |
| `/panel/auditorias/5s/catalogo` | Catálogo de criterios 5S por laboratorio (solo admin) |
| `/panel/auditorias/seguridad` | Auditorías de seguridad (admin y consultor) |
| `/panel/auditorias/seguridad/[id]` | Ejecución y detalle de una auditoría de seguridad |
| `/panel/auditorias/seguridad/catalogo` | Catálogo de riesgos por laboratorio (solo admin) |
| `/panel/auditorias/computo` | Auditorías de cómputo (admin, consultor y checklist) |
| `/panel/auditorias/computo/laboratorios/[id]` | Detalle del laboratorio: computadoras y edición (solo checklist escribe) |
| `/panel/configuracion/trimestres` | Fechas de inicio de Q1–Q4 por año (admin y checklist editan) |

### Flujo de solicitudes de compra

1. El `usuario` entra a `/panel/compras` y crea una solicitud con laboratorio,
   justificación y **varias líneas** de ítem + cantidad.
2. El `admin` también puede crearla desde `/panel/solicitudes`; la solicitud
   queda registrada a su nombre y aparece en la misma bandeja.
3. La solicitud nace `pendiente`. El usuario puede editarla o cancelarla
   mientras esté `pendiente` o `devuelta`.
4. El `admin` la revisa en `/panel/solicitudes` y puede **aprobar, devolver o
   rechazar** con comentario. Al devolverla, el usuario la corrige y vuelve a
   `pendiente`.
5. El `consultor` ve todas las solicitudes en solo lectura.

El catálogo se muestra como una tabla compacta sin miniaturas, paginada de 10
en 10: la imagen de un ítem se abre en una vista previa al pulsar el botón junto
a su nombre. Los ítems agregados viven en un carrito (con contador en el icono)
y se ajustan desde su modal: cantidad, unidad y proveedor para los ítems libres.
Un ítem nuevo escrito en el buscador también se confirma en un modal antes de
agregarse.

El catálogo de ítems se administra en `/panel/solicitudes/compras/catalogo`.
Cada ítem tiene nombre, descripción, proveedor opcional, unidad opcional,
categoría opcional e imagen. Las cantidades son números enteros porque los
ítems son piezas individuales (computadoras, monitores, etc.); la unidad es una
métrica libre que puede quedar vacía (por ejemplo, una carretilla) o indicar
"litros" para un vaso de precipitados. Al crear o editar un ítem se puede
escribir una categoría nueva: se crea en `categorias_compra` y queda disponible
para futuros ítems. Las categorías se pueden renombrar, activar, desactivar o
eliminar desde `/panel/solicitudes/compras/catalogo/categorias`. Las imágenes
se comprimen en el navegador a 1200 px y WebP antes de subirlas al bucket
`catalogo-compra` (máximo 2 MB).

En una misma solicitud se pueden mezclar ítems del catálogo e ítems escritos a
mano. Si el usuario escribe un nombre y no selecciona una sugerencia, la línea
se guarda como ítem libre (`item_id = null`, `es_libre = true`) con el texto
tal como se escribió, y el formulario permite indicar su unidad y proveedor
opcionales. Así el catálogo no bloquea compras de cosas que todavía no están
registradas.

Los laboratorios de compras viven en la tabla global `laboratorios`, separada de
`labs_computo`. Compras, 5S, seguridad, mantenimiento y descarte comparten esa
lista; las auditorías de cómputo conservan sus cinco laboratorios propios.

Tanto los ítems como los laboratorios se pueden **desactivar** (borrado lógico)
o **eliminar** (borrado físico). Las solicitudes guardan snapshots para conservar
el nombre del ítem aunque el catálogo cambie o se elimine.

#### Documento y correos

- Cada solicitud se puede descargar en **Word** desde su detalle (dueño, admin
  y consultor) en `/api/solicitudes/[id]/documento`. El archivo incluye el
  encabezado UNITEC, el correlativo, solicitante, laboratorio, justificación,
  la tabla de ítems con proveedor y unidad, el estado y los espacios de firma.
- Al crear una solicitud se envía automáticamente:
  - una **notificación** del aviso a todos los correos activos de
    `/panel/configuracion/correos`;
  - una **confirmación** al correo del solicitante.
- Los correos son solo avisos: **no llevan adjuntos**. El formulario Word se
  descarga desde el detalle de la solicitud.
- Cada envío queda en `correos_solicitud` y se muestra en el detalle del admin.
- El formulario Word se genera en el servidor con `docx`; el logo va embebido,
  así que el documento no depende de archivos externos.

El envío usa `POWER_AUTOMATE_URL` con el payload
`{ destinatario, asunto, cuerpo }`, el mismo contrato que ya usa el proyecto de
Asistencias. No hay que modificar el flujo de Power Automate.

### Flujo de auditorías de cómputo

El rol `checklist` registra la revisión en tres pasos:

1. Elige el año y el laboratorio de la lista.
2. Elige el trimestre (`Q1`–`Q4`).
3. Elige la semana (1–10). Al abrirla se cargan las computadoras del
   laboratorio con sus ítems de Hardware y Software.

La revisión es **semanal, no diaria**: hay una sola lista por semana y
laboratorio, sin días individuales. La semana se crea la primera vez que se abre
y queda en `borrador`. Cada ítem es un checkbox: por defecto está `pendiente` y
solo se marca si está OK. Al completar la semana se cuentan automáticamente todos
los checkboxes sin marcar como problemas; el total se guarda en
`auditorias_computo.problemas` y la semana pasa a `completada` (ya no se edita).
Las observaciones por computadora viven en `auditoria_computo_equipos` y las
generales en `auditorias_computo.observaciones`. El año se guarda en
`auditorias_computo.anio`, así que el mismo trimestre puede repetirse en años
distintos. Admin y consultor ven el mismo asistente en modo lectura.

### Configuración de trimestres

En `/panel/configuracion/trimestres`, admin y checklist definen el **lunes de la
semana 1** de cada trimestre. Las 10 semanas se calculan siempre desde esa
fecha. La pantalla permite:

- Escribir cualquier año entre 2000 y 2100, sin listas cerradas.
- Crear Q1–Q4 de ese año con el calendario predeterminado.
- Editar el lunes de la semana 1 de cualquier trimestre.
- Ver cuántas auditorías se recalcularán y confirmar el cambio en un modal.

La configuración vive en `trimestres_config` y se siembra automáticamente para
el año actual y el siguiente. Al guardar una fecha, la función SQL
`guardar_trimestre_config` actualiza `semana_inicio` de todas las auditorías de
ese año y trimestre; no borra respuestas, observaciones, estados ni horas de
cierre. No existe un estado activo/inactivo por trimestre: si el lunes está
definido, las 10 semanas existen automáticamente.

El rango lunes–viernes se usa solo como **etiqueta** de la semana; no se guarda
ninguna fecha de revisión por día.

Al finalizar se guarda `auditorias_computo.completado_en` con la fecha y hora
(zona de El Salvador) en que se cerró la revisión. El detalle de la semana la
muestra como **Completado en:**. Si se cerró por error, el rol `checklist` puede
usar **Reabrir para edición** en el cuadro superior: la semana vuelve a
`borrador`, se limpia `completado_en` y al volver a completarla se registra la
hora nueva.

Debajo del cuadro de información hay una barra de búsqueda de computadoras por
código o nombre. Ignora mayúsculas, acentos y guiones: escribir `24` muestra
`PC-24`, y `pc 24` también. Funciona igual en la revisión editable y en la vista
de solo lectura; en la revisión editable las tarjetas se ocultan sin quitar sus
campos del formulario, para no perder marcas al guardar con un filtro activo.

Las computadoras ya no tienen una lista global: se administran desde el
**detalle del laboratorio** (enlace "Abrir" en la lista de laboratorios).
Ahí el rol `checklist` puede editar los datos del laboratorio, agregar, editar,
activar/desactivar y eliminar computadoras. Los ítems del checklist se
administran desde la pestaña `Ítems`, en dos bloques (Hardware y Software): se
pueden crear, editar, activar/desactivar y eliminar, y el orden se ajusta con las
flechas de subir/bajar de cada fila. Admin y consultor solo leen.

### Descarga de Excel

En `/panel/auditorias/computo` hay un formulario **Descargar checklist en Excel**
para admin, checklist y consultor. Permite elegir año, trimestre, semana y modo:

- **Resultados guardados**: incluye los checks y las observaciones de la semana.
- **Plantilla en blanco**: hojas listas para imprimir o llenar fuera del sistema.

El endpoint es `GET /api/auditorias/computo/excel?anio=2026&trimestre=Q4&semana=6&modo=resultados`.
Solo acepta años válidos, trimestres `Q1`–`Q4`, semanas `1`–`10` y los dos modos
anteriores. Valida sesión activa y rol en servidor; sin sesión responde `401` y
con un rol sin acceso responde `403`.

El archivo trae una hoja por **laboratorio activo**, con el mismo bloque
HARDWARE/SOFTWARE del formato usado hasta ahora, más encabezado con trimestre,
semana y rango lunes–viernes, columnas y filas dinámicas, observaciones por
computadora, resumen de problemas, encabezados congelados y ajuste de impresión.
Antes de descargar se muestra un aviso con la lista de laboratorios activos que
todavía no tienen registro para la semana elegida; esas hojas se exportan como
plantilla.

### Flujo de auditorías 5S y de seguridad

Ambos módulos usan el catálogo global `laboratorios` y siguen el mismo ciclo:

1. El `admin` crea la auditoría con laboratorio y fecha.
2. El sistema guarda una copia de los criterios o riesgos activos para que el
   histórico no cambie si el catálogo se edita después.
3. El `admin` captura puntajes, hallazgos y observaciones.
4. Al completar, se guardan los totales y la auditoría queda inmutable.
5. El `admin` puede reabrirla si necesita corregir algo.
6. El `consultor` ve todo en modo solo lectura.

**5S:** cinco pasos con pesos 20/25/15/15/15. Cada criterio vale hasta 5 puntos.
El total se normaliza sobre 100% y el Excel se genera con el formato original de
`Recursos/Auditorias 5's/`.

**Seguridad:** catálogo de actos y condiciones inseguras por laboratorio, con
pesos de 1 a 5. El cumplimiento se calcula como
`(1 − peso detectado / peso aplicable) × 100`; los riesgos “no aplica” no
suman al denominador. El Excel incluye la matriz evaluada y el plan de acción.

## Integración con LabHub

Cada módulo se publica como una **tarjeta individual** en LabHub. La tarjeta
debe apuntar a la ruta del módulo:

| Tarjeta | Ruta |
| --- | --- |
| Compras | `/panel/compras` |
| Mantenimiento | `/panel/mantenimiento` |
| Descarte | `/panel/descarte` |
| Auditorías 5S | `/panel/auditorias/5s` |
| Auditorías de seguridad | `/panel/auditorias/seguridad` |
| Auditorías de cómputo | `/panel/auditorias/computo` |

Si la persona no tiene sesión, el proxy la envía a:

```text
/login?next=<ruta original>
```

Después del login, la aplicación valida que el rol tenga acceso y la devuelve al
módulo solicitado. Si no tiene acceso, la manda a `/panel`.

El parámetro `next` solo acepta rutas internas que empiecen con `/panel`;
cualquier otro valor se descarta para evitar redirecciones abiertas.

## Scripts

```bash
npm run dev      # desarrollo
npm run lint     # ESLint
npm run build    # build de producción
npm run start    # producción local
npm run db:rls   # audita RLS; falla si una tabla quedó expuesta
```

Verificación antes de cerrar una tarea:

```bash
npm run lint
npx tsc --noEmit
npm run build
npm run db:rls
```

## Pendientes

### Power Automate

- Migrar el proveedor a Microsoft Graph más adelante sin cambiar las pantallas
  ni el contrato de `enviarPorPowerAutomate`.

## Estado

- [x] Proyecto Next.js inicializado
- [x] Login y registro con Supabase
- [x] Perfiles con aprobación del administrador
- [x] Layout del panel con sidebar, navegación por rol y logout
- [x] CRUD de usuarios (crear, rol, activar/desactivar, eliminar)
- [x] Catálogo global de laboratorios
- [x] Módulo de solicitudes de compra (multi-ítem, catálogo, categorías e imágenes)
- [x] Formulario Word de la solicitud y descarga desde el detalle
- [x] Notificación automática por correo y configuración de destinatarios
- [ ] Módulo de mantenimiento
- [ ] Módulo de descarte
- [x] Auditorías 5S
- [x] Auditorías de seguridad
- [x] Auditorías de cómputo
