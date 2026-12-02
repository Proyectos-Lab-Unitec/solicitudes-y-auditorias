/**
 * Puebla la base local con datos de demostración.
 *
 * Solo funciona contra Supabase local (127.0.0.1 / localhost): usa la service
 * role key para saltarse RLS y crear usuarios, catálogo, solicitudes y
 * auditorías. Se puede ejecutar varias veces: actualiza/reemplaza únicamente
 * los datos demo que él mismo identifica.
 *
 * Uso: npm run db:demo
 */

import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  throw new Error(
    "Falta NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en .env.local."
  );
}

const host = new URL(url).hostname;
if (!["127.0.0.1", "localhost"].includes(host)) {
  throw new Error(
    `Este script solo puede ejecutarse contra la base local. URL actual: ${url}`
  );
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const PASSWORD = "Demo2026!";
const ahora = new Date();
const ANIO = ahora.getUTCFullYear();
const TRIMESTRE = `Q${Math.floor(ahora.getUTCMonth() / 3) + 1}`;
const MESES_TRIMESTRE = { Q1: 1, Q2: 4, Q3: 7, Q4: 10 };

async function consultar(promesa, contexto) {
  const { data, error } = await promesa;

  if (error) {
    throw new Error(`${contexto}: ${error.message}`);
  }

  return data;
}

function normalizar(texto) {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function primerLunes(anio, mes) {
  const fecha = new Date(Date.UTC(anio, mes - 1, 1));
  const dia = fecha.getUTCDay();
  fecha.setUTCDate(fecha.getUTCDate() + ((8 - dia) % 7));
  return fecha.toISOString().slice(0, 10);
}

function sumarDias(fechaIso, dias) {
  const fecha = new Date(`${fechaIso}T00:00:00Z`);
  fecha.setUTCDate(fecha.getUTCDate() + dias);
  return fecha.toISOString().slice(0, 10);
}

function fechaHaceDias(dias) {
  const fecha = new Date(ahora);
  fecha.setHours(10, 0, 0, 0);
  fecha.setDate(fecha.getDate() - dias);
  return fecha;
}

// ---------------------------------------------------------------------------
// Usuarios demo
// ---------------------------------------------------------------------------

const USUARIOS = [
  {
    clave: "admin",
    correo: "demo.admin@unitec.edu",
    nombre: "Ana Martínez",
    rol: "admin",
    area: "Coordinación de Laboratorios",
  },
  {
    clave: "usuario1",
    correo: "demo.usuario@unitec.edu",
    nombre: "Carlos Ramírez",
    rol: "usuario",
    area: "Laboratorio de Cómputo 1",
  },
  {
    clave: "usuario2",
    correo: "demo.usuario2@unitec.edu",
    nombre: "Laura Torres",
    rol: "usuario",
    area: "Laboratorio de Redes",
  },
  {
    clave: "checklist",
    correo: "demo.checklist@unitec.edu",
    nombre: "María López",
    rol: "checklist",
    area: "Laboratorio de Cómputo 2",
  },
  {
    clave: "consultor",
    correo: "demo.consultor@unitec.edu",
    nombre: "José Hernández",
    rol: "consultor",
    area: "Dirección de Ingeniería",
  },
];

async function asegurarUsuario(datos) {
  let userId = null;

  const { data: creado, error } = await supabase.auth.admin.createUser({
    email: datos.correo,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { nombre: datos.nombre },
  });

  if (creado?.user) {
    userId = creado.user.id;
  } else if (
    error?.code === "email_exists" ||
    error?.message?.includes("already been registered") ||
    error?.message?.includes("already registered")
  ) {
    const perfil = await consultar(
      supabase
        .from("perfiles")
        .select("id")
        .eq("correo", datos.correo)
        .maybeSingle(),
      `Buscar perfil de ${datos.correo}`
    );

    if (perfil) {
      userId = perfil.id;
    } else {
      const { data: lista, error: errorLista } =
        await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });

      if (errorLista) throw new Error(errorLista.message);

      const usuario = lista.users.find(
        (fila) => fila.email?.toLowerCase() === datos.correo
      );

      if (!usuario) {
        throw new Error(`No se encontró el usuario ${datos.correo}.`);
      }

      userId = usuario.id;
    }

    await supabase.auth.admin.updateUserById(userId, {
      password: PASSWORD,
      email_confirm: true,
    });
  } else if (error) {
    throw new Error(
      `Crear usuario ${datos.correo}: ${error.message}`
    );
  }

  if (!userId) {
    throw new Error(`No se pudo resolver el usuario ${datos.correo}.`);
  }

  const { data: actualizado, error: errorPerfil } = await supabase
    .from("perfiles")
    .update({
      nombre: datos.nombre,
      rol: datos.rol,
      activo: true,
      area: datos.area,
    })
    .eq("id", userId)
    .select("id")
    .maybeSingle();

  if (errorPerfil) {
    throw new Error(`Actualizar perfil ${datos.correo}: ${errorPerfil.message}`);
  }

  if (!actualizado) {
    const { error: errorInsert } = await supabase.from("perfiles").insert({
      id: userId,
      nombre: datos.nombre,
      correo: datos.correo,
      rol: datos.rol,
      activo: true,
      area: datos.area,
    });

    if (errorInsert) {
      throw new Error(`Crear perfil ${datos.correo}: ${errorInsert.message}`);
    }
  }

  return userId;
}

// ---------------------------------------------------------------------------
// Catálogo de compras
// ---------------------------------------------------------------------------

const CATEGORIAS = [
  "Cómputo",
  "Redes",
  "Laboratorio",
  "Oficina",
  "Mobiliario",
  "Consumibles",
  "Otros",
];

const ITEMS = [
  // Cómputo
  {
    nombre: 'Monitor LED 24"',
    categoria: "Cómputo",
    unidad: "Unidad",
    proveedor: "TecnoLab",
    descripcion: "Monitor Full HD con entradas HDMI y VGA.",
  },
  {
    nombre: "Teclado USB",
    categoria: "Cómputo",
    unidad: "Unidad",
    proveedor: "TecnoLab",
    descripcion: "Teclado alámbrico con distribución en español.",
  },
  {
    nombre: "Mouse óptico USB",
    categoria: "Cómputo",
    unidad: "Unidad",
    proveedor: "TecnoLab",
    descripcion: "Mouse de 3 botones y 1600 DPI.",
  },
  {
    nombre: "Disco SSD 480 GB",
    categoria: "Cómputo",
    unidad: "Unidad",
    proveedor: "Almacenaje SV",
    descripcion: "SSD SATA de 2.5 pulgadas para actualización de equipos.",
  },
  {
    nombre: "Memoria RAM DDR4 8 GB",
    categoria: "Cómputo",
    unidad: "Unidad",
    proveedor: "Almacenaje SV",
    descripcion: "Módulo de memoria para equipos de escritorio.",
  },
  {
    nombre: "Cable HDMI 2 m",
    categoria: "Cómputo",
    unidad: "Unidad",
    proveedor: "TecnoLab",
    descripcion: "Cable HDMI 2.0 de 2 metros.",
  },
  {
    nombre: "Adaptador USB-C a HDMI",
    categoria: "Cómputo",
    unidad: "Unidad",
    proveedor: "TecnoLab",
    descripcion: "Adaptador para conexión de proyectores.",
  },
  {
    nombre: "Webcam Full HD",
    categoria: "Cómputo",
    unidad: "Unidad",
    proveedor: "TecnoLab",
    descripcion: "Cámara USB con micrófono integrado.",
  },
  {
    nombre: "Regulador de voltaje 8 tomas",
    categoria: "Cómputo",
    unidad: "Unidad",
    proveedor: "Energía Segura",
    descripcion: "Protector de voltaje para estaciones de trabajo.",
  },
  {
    nombre: "UPS 650 VA",
    categoria: "Cómputo",
    unidad: "Unidad",
    proveedor: "Energía Segura",
    descripcion: "Respaldo de energía para equipos críticos.",
  },
  {
    nombre: 'Laptop 14" Core i5',
    categoria: "Cómputo",
    unidad: "Unidad",
    proveedor: "TecnoLab",
    descripcion: "Equipo portátil para prácticas y reuniones.",
  },
  {
    nombre: "Hub USB 3.0 4 puertos",
    categoria: "Cómputo",
    unidad: "Unidad",
    proveedor: "TecnoLab",
    descripcion: "Concentrador USB para periféricos.",
  },
  {
    nombre: "Soporte para laptop",
    categoria: "Cómputo",
    unidad: "Unidad",
    proveedor: "Oficina Total",
    descripcion: "Base ergonómica ajustable.",
  },
  {
    nombre: "Kit de limpieza para pantallas",
    categoria: "Cómputo",
    unidad: "Caja",
    proveedor: "TecnoLab",
    descripcion: "Paños de microfibra y solución limpiadora.",
  },
  {
    nombre: "Cable de poder 1.8 m",
    categoria: "Cómputo",
    unidad: "Unidad",
    proveedor: "TecnoLab",
    descripcion: "Cable de alimentación para PC y monitor.",
  },
  // Redes
  {
    nombre: "Patch cord Cat6 2 m",
    categoria: "Redes",
    unidad: "Unidad",
    proveedor: "Redes y Soluciones",
    descripcion: "Cable de red certificado para racks.",
  },
  {
    nombre: "Switch 8 puertos Gigabit",
    categoria: "Redes",
    unidad: "Unidad",
    proveedor: "Redes y Soluciones",
    descripcion: "Switch no administrable para laboratorio.",
  },
  {
    nombre: "Access point WiFi 6",
    categoria: "Redes",
    unidad: "Unidad",
    proveedor: "Redes y Soluciones",
    descripcion: "Punto de acceso para cobertura de laboratorio.",
  },
  {
    nombre: "Cable UTP Cat6 caja 305 m",
    categoria: "Redes",
    unidad: "Caja",
    proveedor: "Redes y Soluciones",
    descripcion: "Cable de red para cableado estructurado.",
  },
  {
    nombre: "Conector RJ45 Cat6",
    categoria: "Redes",
    unidad: "Caja",
    proveedor: "Redes y Soluciones",
    descripcion: "Conectores para ponchado de cables.",
  },
  {
    nombre: "Patch panel 24 puertos",
    categoria: "Redes",
    unidad: "Unidad",
    proveedor: "Redes y Soluciones",
    descripcion: "Panel de parcheo para rack.",
  },
  {
    nombre: "Organizador de cables",
    categoria: "Redes",
    unidad: "Unidad",
    proveedor: "Redes y Soluciones",
    descripcion: "Guía de cables para gabinete.",
  },
  {
    nombre: "Etiquetas para cables",
    categoria: "Redes",
    unidad: "Caja",
    proveedor: "Oficina Total",
    descripcion: "Etiquetas adhesivas para identificación.",
  },
  // Laboratorio
  {
    nombre: "Vaso de precipitados 250 ml",
    categoria: "Laboratorio",
    unidad: "Unidad",
    proveedor: "Química SV",
    descripcion: "Vidrio borosilicato graduado.",
  },
  {
    nombre: "Probeta graduada 100 ml",
    categoria: "Laboratorio",
    unidad: "Unidad",
    proveedor: "Química SV",
    descripcion: "Probeta de vidrio con base estable.",
  },
  {
    nombre: "Guantes de nitrilo caja 100",
    categoria: "Laboratorio",
    unidad: "Caja",
    proveedor: "Distribuidora Médica",
    descripcion: "Guantes desechables sin polvo.",
  },
  {
    nombre: "Gafas de seguridad",
    categoria: "Laboratorio",
    unidad: "Unidad",
    proveedor: "Seguridad Industrial",
    descripcion: "Protección ocular contra salpicaduras.",
  },
  {
    nombre: "Alcohol isopropílico 1 L",
    categoria: "Laboratorio",
    unidad: "Litro",
    proveedor: "Química SV",
    descripcion: "Alcohol para limpieza de equipos.",
  },
  {
    nombre: "Paños de microfibra",
    categoria: "Laboratorio",
    unidad: "Caja",
    proveedor: "Distribuidora Médica",
    descripcion: "Paños reutilizables para limpieza.",
  },
  {
    nombre: "Multímetro digital",
    categoria: "Laboratorio",
    unidad: "Unidad",
    proveedor: "Electrónica Total",
    descripcion: "Multímetro para prácticas de electrónica.",
  },
  {
    nombre: "Destornillador de precisión",
    categoria: "Laboratorio",
    unidad: "Unidad",
    proveedor: "Ferretería Industrial",
    descripcion: "Juego de puntas para equipos.",
  },
  {
    nombre: "Aire comprimido 400 ml",
    categoria: "Laboratorio",
    unidad: "Unidad",
    proveedor: "TecnoLab",
    descripcion: "Latas de aire para limpieza de teclados.",
  },
  {
    nombre: "Cinta antiestática",
    categoria: "Laboratorio",
    unidad: "Unidad",
    proveedor: "Electrónica Total",
    descripcion: "Pulsera y cinta para trabajo con componentes.",
  },
  // Oficina
  {
    nombre: "Resma de papel carta",
    categoria: "Oficina",
    unidad: "Resma",
    proveedor: "Oficina Total",
    descripcion: "Papel bond 75 g, 500 hojas.",
  },
  {
    nombre: "Bolígrafos azules caja",
    categoria: "Oficina",
    unidad: "Caja",
    proveedor: "Oficina Total",
    descripcion: "Caja de 12 bolígrafos.",
  },
  {
    nombre: "Folder plástico",
    categoria: "Oficina",
    unidad: "Unidad",
    proveedor: "Oficina Total",
    descripcion: "Folder tamaño carta con broche.",
  },
  {
    nombre: "Cinta adhesiva",
    categoria: "Oficina",
    unidad: "Unidad",
    proveedor: "Oficina Total",
    descripcion: "Cinta transparente para oficina.",
  },
  {
    nombre: "Marcadores permanentes",
    categoria: "Oficina",
    unidad: "Caja",
    proveedor: "Oficina Total",
    descripcion: "Juego de marcadores de colores.",
  },
  {
    nombre: "Cuaderno cuadriculado",
    categoria: "Oficina",
    unidad: "Unidad",
    proveedor: "Oficina Total",
    descripcion: "Cuaderno de 100 hojas.",
  },
  // Mobiliario
  {
    nombre: "Silla ergonómica",
    categoria: "Mobiliario",
    unidad: "Unidad",
    proveedor: "Mobiliario Escolar",
    descripcion: "Silla con soporte lumbar y brazos ajustables.",
  },
  {
    nombre: "Mesa plegable",
    categoria: "Mobiliario",
    unidad: "Unidad",
    proveedor: "Mobiliario Escolar",
    descripcion: "Mesa rectangular para prácticas.",
  },
  {
    nombre: "Estante metálico 4 niveles",
    categoria: "Mobiliario",
    unidad: "Unidad",
    proveedor: "Ferretería Industrial",
    descripcion: "Estante para almacenamiento de equipos.",
  },
  {
    nombre: "Organizador de escritorio",
    categoria: "Mobiliario",
    unidad: "Unidad",
    proveedor: "Oficina Total",
    descripcion: "Organizador de documentos y útiles.",
  },
  // Consumibles
  {
    nombre: "Tóner para impresora",
    categoria: "Consumibles",
    unidad: "Unidad",
    proveedor: "Oficina Total",
    descripcion: "Cartucho compatible para impresora láser.",
  },
  {
    nombre: "Papel fotográfico",
    categoria: "Consumibles",
    unidad: "Caja",
    proveedor: "Oficina Total",
    descripcion: "Papel para impresión de alta calidad.",
  },
  {
    nombre: "Baterías AA",
    categoria: "Consumibles",
    unidad: "Caja",
    proveedor: "Ferretería Industrial",
    descripcion: "Paquete de baterías alcalinas.",
  },
  {
    nombre: "Cinta de embalaje",
    categoria: "Consumibles",
    unidad: "Unidad",
    proveedor: "Oficina Total",
    descripcion: "Cinta adhesiva para envíos.",
  },
  // Otros
  {
    nombre: "Extintor PQS 4 kg",
    categoria: "Otros",
    unidad: "Unidad",
    proveedor: "Seguridad Industrial",
    descripcion: "Extintor recargable tipo ABC.",
  },
  {
    nombre: "Botiquín básico",
    categoria: "Otros",
    unidad: "Unidad",
    proveedor: "Distribuidora Médica",
    descripcion: "Kit de primeros auxilios.",
  },
  {
    nombre: "Señalética de evacuación",
    categoria: "Otros",
    unidad: "Unidad",
    proveedor: "Seguridad Industrial",
    descripcion: "Señal fotoluminiscente.",
  },
  // Fuera de catálogo activo (para ver estados)
  {
    nombre: 'Monitor CRT 17"',
    categoria: "Cómputo",
    unidad: "Unidad",
    proveedor: "TecnoLab",
    descripcion: "Monitor antiguo para reemplazo.",
    activo: false,
  },
  {
    nombre: "Cable VGA 1.8 m",
    categoria: "Cómputo",
    unidad: "Unidad",
    proveedor: "TecnoLab",
    descripcion: "Cable VGA para equipos antiguos.",
    activo: false,
  },
  {
    nombre: "Teclado PS/2",
    categoria: "Cómputo",
    unidad: "Unidad",
    proveedor: "TecnoLab",
    descripcion: "Teclado de conexión PS/2.",
    activo: false,
  },
];

async function asegurarCategoria(nombre, adminId) {
  const existente = await consultar(
    supabase
      .from("categorias_compra")
      .select("id")
      .ilike("nombre", nombre)
      .maybeSingle(),
    `Buscar categoría ${nombre}`
  );

  if (existente) return existente.id;

  const creada = await consultar(
    supabase
      .from("categorias_compra")
      .insert({ nombre, creado_por: adminId })
      .select("id")
      .single(),
    `Crear categoría ${nombre}`
  );

  return creada.id;
}

async function asegurarItem(item, categoriaId, adminId) {
  const existente = await consultar(
    supabase
      .from("catalogo_compra")
      .select("id")
      .ilike("nombre", item.nombre)
      .maybeSingle(),
    `Buscar ítem ${item.nombre}`
  );

  if (existente) return existente.id;

  const creado = await consultar(
    supabase
      .from("catalogo_compra")
      .insert({
        nombre: item.nombre,
        descripcion: item.descripcion,
        unidad: item.unidad,
        proveedor: item.proveedor,
        categoria_id: categoriaId,
        activo: item.activo ?? true,
        creado_por: adminId,
      })
      .select("id")
      .single(),
    `Crear ítem ${item.nombre}`
  );

  return creado.id;
}

// ---------------------------------------------------------------------------
// Solicitudes de compra
// ---------------------------------------------------------------------------

const SOLICITUDES = [
  {
    codigo: "9001",
    estado: "pendiente",
    lab: "LC1",
    solicitante: "usuario1",
    dias: 1,
    justificacion:
      "Actualización de los equipos del laboratorio de cómputo 1. Se requieren periféricos para reponer estaciones con fallas y monitores adicionales para las prácticas.",
    lineas: [
      { item: 'Monitor LED 24"', cantidad: 2 },
      { item: "Teclado USB", cantidad: 5 },
      { item: "Mouse óptico USB", cantidad: 5 },
      { item: "Cable HDMI 2 m", cantidad: 2 },
    ],
  },
  {
    codigo: "9002",
    estado: "pendiente",
    lab: "LC2",
    solicitante: "usuario1",
    dias: 2,
    justificacion:
      "Reposición de cables y conectores para las prácticas de redes del laboratorio de cómputo 2. El material actual está deteriorado.",
    lineas: [
      { item: "Patch cord Cat6 2 m", cantidad: 20 },
      { item: "Conector RJ45 Cat6", cantidad: 1 },
      { item: "Etiquetas para cables", cantidad: 1 },
    ],
  },
  {
    codigo: "9003",
    estado: "pendiente",
    lab: "RED",
    solicitante: "usuario2",
    dias: 3,
    justificacion:
      "Ampliación de la red inalámbrica del laboratorio de redes para cubrir el área de prácticas y conectar los nuevos equipos.",
    lineas: [
      { item: "Access point WiFi 6", cantidad: 2 },
      { item: "Switch 8 puertos Gigabit", cantidad: 2 },
      { item: "Patch panel 24 puertos", cantidad: 1 },
    ],
  },
  {
    codigo: "9004",
    estado: "pendiente",
    lab: "QUI",
    solicitante: "usuario2",
    dias: 4,
    justificacion:
      "Insumos para las prácticas de química del próximo ciclo: material de vidrio, guantes y protección ocular para los estudiantes.",
    lineas: [
      { item: "Vaso de precipitados 250 ml", cantidad: 10 },
      { item: "Probeta graduada 100 ml", cantidad: 6 },
      { item: "Guantes de nitrilo caja 100", cantidad: 4 },
      { item: "Gafas de seguridad", cantidad: 10 },
    ],
  },
  {
    codigo: "9005",
    estado: "devuelta",
    lab: "ELE",
    solicitante: "usuario1",
    dias: 8,
    justificacion:
      "Herramientas para el mantenimiento de equipos electrónicos del laboratorio. Se necesita reponer el multímetro y el juego de destornilladores.",
    comentario:
      "Falta detallar la marca y el modelo del multímetro. Amplía la justificación y vuelve a enviarla.",
    lineas: [
      { item: "Multímetro digital", cantidad: 2 },
      { item: "Destornillador de precisión", cantidad: 3 },
      { item: "Cinta antiestática", cantidad: 2 },
    ],
  },
  {
    codigo: "9006",
    estado: "devuelta",
    lab: "LC3",
    solicitante: "usuario2",
    dias: 10,
    justificacion:
      "Limpieza profunda de las estaciones de cómputo del laboratorio 3. Se requiere material para retirar polvo de teclados, pantallas y gabinetes.",
    comentario:
      "La cantidad de aire comprimido parece alta. Ajusta el cálculo según el número de equipos.",
    lineas: [
      { item: "Kit de limpieza para pantallas", cantidad: 10 },
      { item: "Aire comprimido 400 ml", cantidad: 10 },
      { item: "Alcohol isopropílico 1 L", cantidad: 2 },
    ],
  },
  {
    codigo: "9007",
    estado: "aprobada",
    lab: "LC4",
    solicitante: "usuario1",
    dias: 16,
    justificacion:
      "Reemplazo de discos y memoria en los equipos del laboratorio de cómputo 4 para mejorar el rendimiento de las prácticas.",
    comentario:
      "Aprobada. Se comprará con el presupuesto del trimestre en curso.",
    lineas: [
      { item: "Disco SSD 480 GB", cantidad: 6 },
      { item: "Memoria RAM DDR4 8 GB", cantidad: 6 },
      { item: "Cable de poder 1.8 m", cantidad: 6 },
    ],
  },
  {
    codigo: "9008",
    estado: "aprobada",
    lab: "SOFT",
    solicitante: "usuario2",
    dias: 18,
    justificacion:
      "Equipo portátil para pruebas de software y reuniones con estudiantes del laboratorio de software.",
    comentario: "Aprobada por la coordinación de laboratorios.",
    lineas: [
      { item: 'Laptop 14" Core i5', cantidad: 1 },
      { item: "Soporte para laptop", cantidad: 1 },
      { item: "Hub USB 3.0 4 puertos", cantidad: 1 },
    ],
  },
  {
    codigo: "9009",
    estado: "aprobada",
    lab: "AUT",
    solicitante: "usuario1",
    dias: 20,
    justificacion:
      "Sensores y cables para las prácticas de automatización. Se necesita cableado estructurado y organización del rack.",
    comentario: "Aprobada.",
    lineas: [
      { item: "Cable UTP Cat6 caja 305 m", cantidad: 1 },
      { item: "Organizador de cables", cantidad: 2 },
      { item: "Etiquetas para cables", cantidad: 2 },
    ],
  },
  {
    codigo: "9010",
    estado: "aprobada",
    lab: "IND",
    solicitante: "usuario2",
    dias: 24,
    justificacion:
      "Mobiliario para el área de trabajo del laboratorio de industrial. Se requieren sillas y mesas para el nuevo espacio.",
    comentario: "Aprobada con cargo al presupuesto de infraestructura.",
    lineas: [
      { item: "Silla ergonómica", cantidad: 4 },
      { item: "Mesa plegable", cantidad: 2 },
      { item: "Estante metálico 4 niveles", cantidad: 2 },
    ],
  },
  {
    codigo: "9011",
    estado: "rechazada",
    lab: "LC5",
    solicitante: "usuario1",
    dias: 26,
    justificacion:
      "Compra de tóner y papel fotográfico para las impresoras del laboratorio de cómputo 5.",
    comentario:
      "Rechazada: el laboratorio no tiene impresoras asignadas en este momento.",
    lineas: [
      { item: "Tóner para impresora", cantidad: 2 },
      { item: "Papel fotográfico", cantidad: 2 },
    ],
  },
  {
    codigo: "9012",
    estado: "rechazada",
    lab: "BIO",
    solicitante: "usuario2",
    dias: 28,
    justificacion:
      "Equipos de protección personal para las prácticas de bioseguridad del laboratorio de biomedicina.",
    comentario:
      "Rechazada: estos insumos deben solicitarse por el procedimiento de bioseguridad.",
    lineas: [
      { item: "Guantes de nitrilo caja 100", cantidad: 6 },
      { item: "Gafas de seguridad", cantidad: 6 },
      { item: "Botiquín básico", cantidad: 2 },
    ],
  },
  {
    codigo: "9013",
    estado: "cancelada",
    lab: "LC1",
    solicitante: "usuario1",
    dias: 30,
    justificacion:
      "Compra de monitores adicionales para el laboratorio de cómputo 1.",
    comentario: "Cancelada por el solicitante.",
    lineas: [{ item: 'Monitor LED 24"', cantidad: 4 }],
  },
  {
    codigo: "9014",
    estado: "cancelada",
    lab: "RED",
    solicitante: "usuario2",
    dias: 34,
    justificacion:
      "Cableado adicional para el rack del laboratorio de redes.",
    comentario: "Cancelada: se usará el inventario existente.",
    lineas: [
      { item: "Cable UTP Cat6 caja 305 m", cantidad: 1 },
      { item: "Conector RJ45 Cat6", cantidad: 1 },
    ],
  },
  {
    codigo: "9015",
    estado: "pendiente",
    lab: "LC1",
    solicitante: "usuario2",
    dias: 5,
    justificacion:
      "Repuestos para teclados y mouse del laboratorio de cómputo 1. Varias estaciones tienen periféricos con fallas.",
    lineas: [
      { item: "Teclado USB", cantidad: 8 },
      { item: "Mouse óptico USB", cantidad: 8 },
      { item: "Cable de poder 1.8 m", cantidad: 4 },
    ],
  },
  {
    codigo: "9016",
    estado: "pendiente",
    lab: "LC2",
    solicitante: "usuario1",
    dias: 6,
    justificacion:
      "Material de oficina para la coordinación de laboratorios. Se necesita papel, bolígrafos y folders para el archivo del trimestre.",
    lineas: [
      { item: "Resma de papel carta", cantidad: 5 },
      { item: "Bolígrafos azules caja", cantidad: 2 },
      { item: "Folder plástico", cantidad: 20 },
      { item: "Cuaderno cuadriculado", cantidad: 10 },
    ],
  },
  {
    codigo: "9017",
    estado: "pendiente",
    lab: "FIS",
    solicitante: "usuario2",
    dias: 7,
    justificacion:
      "Insumos para el laboratorio de física. Se requieren baterías, cinta y marcadores para las prácticas de electricidad.",
    lineas: [
      { item: "Baterías AA", cantidad: 5 },
      { item: "Cinta adhesiva", cantidad: 3 },
      { item: "Marcadores permanentes", cantidad: 2 },
      {
        libre: "Cable de conexión para prácticas",
        cantidad: 4,
        unidad: "metros",
        proveedor: "Electrónica Total",
      },
    ],
  },
  {
    codigo: "9018",
    estado: "devuelta",
    lab: "MEC",
    solicitante: "usuario1",
    dias: 12,
    justificacion:
      "Herramientas y material de limpieza para el laboratorio de mecatrónica. Se necesita reponer el aire comprimido y los paños.",
    comentario:
      "Falta indicar si las herramientas son para uso general o para un equipo específico.",
    lineas: [
      { item: "Destornillador de precisión", cantidad: 4 },
      { item: "Aire comprimido 400 ml", cantidad: 6 },
      { item: "Paños de microfibra", cantidad: 4 },
    ],
  },
];

async function sembrarCompras({ adminId, usuarios }) {
  const laboratorios = await consultar(
    supabase.from("laboratorios").select("id, codigo, nombre"),
    "Cargar laboratorios"
  );
  const labPorCodigo = new Map(
    laboratorios.map((lab) => [lab.codigo, lab])
  );

  const items = await consultar(
    supabase
      .from("catalogo_compra")
      .select("id, nombre, unidad, proveedor"),
    "Cargar catálogo"
  );
  const itemPorNombre = new Map(
    items.map((item) => [normalizar(item.nombre), item])
  );

  await consultar(
    supabase
      .from("solicitudes_compra")
      .delete()
      .like("codigo", `SC-${ANIO}-9%`),
    "Limpiar solicitudes demo"
  );

  const correos = [
    "compras@unitec.edu",
    "admin@unitec.edu",
    "coordinacion.laboratorios@unitec.edu",
  ];

  for (const correo of correos) {
    const existente = await consultar(
      supabase
        .from("correos_compra")
        .select("id")
        .ilike("correo", correo)
        .maybeSingle(),
      `Buscar correo ${correo}`
    );

    if (!existente) {
      await consultar(
        supabase
          .from("correos_compra")
          .insert({ correo, creado_por: adminId }),
        `Crear correo ${correo}`
      );
    }
  }

  const resumen = [];

  for (const [indice, solicitud] of SOLICITUDES.entries()) {
    const lab = labPorCodigo.get(solicitud.lab);

    if (!lab) {
      throw new Error(`No existe el laboratorio ${solicitud.lab}.`);
    }

    const solicitante = usuarios[solicitud.solicitante];
    const creado = fechaHaceDias(solicitud.dias);
    const revisado = new Date(creado.getTime() + 24 * 60 * 60 * 1000);
    const revisor = ["devuelta", "aprobada", "rechazada"].includes(
      solicitud.estado
    )
      ? adminId
      : null;
    const codigo = `SC-${ANIO}-${solicitud.codigo}`;

    const cabecera = await consultar(
      supabase
        .from("solicitudes_compra")
        .insert({
          codigo,
          laboratorio_id: lab.id,
          laboratorio_nombre: lab.nombre,
          justificacion: solicitud.justificacion,
          estado: solicitud.estado,
          comentario_admin: solicitud.comentario ?? null,
          solicitante_id: solicitante.id,
          revisado_por: revisor,
          revisado_en: revisor ? revisado.toISOString() : null,
          creado_en: creado.toISOString(),
          actualizado_en: creado.toISOString(),
        })
        .select("id")
        .single(),
      `Crear solicitud ${codigo}`
    );

    const lineas = solicitud.lineas.map((linea, orden) => {
      if (linea.libre) {
        return {
          solicitud_id: cabecera.id,
          item_id: null,
          item_nombre: linea.libre,
          cantidad: linea.cantidad,
          orden: orden + 1,
          es_libre: true,
          unidad: linea.unidad ?? null,
          proveedor: linea.proveedor ?? null,
        };
      }

      const item = itemPorNombre.get(normalizar(linea.item));

      if (!item) {
        throw new Error(
          `La solicitud ${codigo} usa un ítem inexistente: ${linea.item}`
        );
      }

      return {
        solicitud_id: cabecera.id,
        item_id: item.id,
        item_nombre: item.nombre,
        cantidad: linea.cantidad,
        orden: orden + 1,
        es_libre: false,
        unidad: item.unidad ?? null,
        proveedor: item.proveedor ?? null,
      };
    });

    await consultar(
      supabase.from("solicitudes_compra_detalle").insert(lineas),
      `Crear líneas de ${codigo}`
    );

    const correosSolicitud = [
      {
        solicitud_id: cabecera.id,
        tipo: "notificacion",
        destinatario: "compras@unitec.edu",
        asunto: `Nueva solicitud de compra ${codigo} · ${lab.nombre}`,
        adjunto: false,
        estado: "enviado",
        creado_en: new Date(creado.getTime() + 60_000).toISOString(),
      },
      {
        solicitud_id: cabecera.id,
        tipo: "confirmacion",
        destinatario: solicitante.correo,
        asunto: `Solicitud de compra ${codigo} registrada`,
        adjunto: false,
        estado: "enviado",
        creado_en: new Date(creado.getTime() + 61_000).toISOString(),
      },
    ];

    if (indice === 0) {
      correosSolicitud.push({
        solicitud_id: cabecera.id,
        tipo: "manual",
        destinatario: "proveedores@example.com",
        asunto: `Consulta de cotización ${codigo}`,
        adjunto: false,
        estado: "error",
        error: "SMTP no configurado en el entorno local.",
        creado_en: new Date(creado.getTime() + 120_000).toISOString(),
      });
    }

    await consultar(
      supabase.from("correos_solicitud").insert(correosSolicitud),
      `Crear correos de ${codigo}`
    );

    resumen.push(codigo);
  }

  return resumen;
}

// ---------------------------------------------------------------------------
// Auditorías de cómputo
// ---------------------------------------------------------------------------

const LABS_COMPUTO = [
  {
    codigo: "LC1",
    nombre: "Laboratorio de Cómputo 1",
    ubicacion: "Edificio B, segundo nivel",
  },
  {
    codigo: "LC2",
    nombre: "Laboratorio de Cómputo 2",
    ubicacion: "Edificio B, segundo nivel",
  },
  {
    codigo: "LC3",
    nombre: "Laboratorio de Cómputo 3",
    ubicacion: "Edificio C, primer nivel",
  },
  {
    codigo: "LC4",
    nombre: "Laboratorio de Cómputo 4",
    ubicacion: "Edificio C, segundo nivel",
  },
  {
    codigo: "LC5",
    nombre: "Laboratorio de Cómputo 5",
    ubicacion: "Edificio D, primer nivel",
  },
];

const ITEMS_CHECKLIST = [
  {
    nombre: "Fuente de poder",
    categoria: "Hardware",
    orden: 9,
  },
  {
    nombre: "Limpieza física",
    categoria: "Hardware",
    orden: 10,
  },
  {
    nombre: "Antivirus actualizado",
    categoria: "Software",
    orden: 11,
  },
  {
    nombre: "Navegador actualizado",
    categoria: "Software",
    orden: 12,
  },
];

const PLAN_AUDITORIAS = [
  { lab: "LC1", semanas: [2, 5, 6, 8, 9] },
  { lab: "LC2", semanas: [2, 5, 6, 8, 9] },
  { lab: "LC3", semanas: [6, 8, 9] },
  { lab: "LC4", semanas: [6, 8, 9] },
  { lab: "LC5", semanas: [6, 8, 9] },
];

const OBSERVACIONES = [
  "Semana revisada sin incidencias relevantes.",
  "Se encontraron equipos con teclado y mouse en mal estado.",
  "Pendiente revisar dos estaciones al final de la semana.",
  "Los equipos de la fila central requieren limpieza profunda.",
  "Se reportaron fallas de conexión en tres estaciones.",
];

async function sembrarComputo({ adminId, checklistId }) {
  const fechaInicio =
    await consultar(
      supabase
        .from("trimestres_config")
        .select("fecha_inicio")
        .eq("anio", ANIO)
        .eq("trimestre", TRIMESTRE)
        .maybeSingle(),
      "Buscar configuración del trimestre"
    ) ?? null;

  const inicio =
    fechaInicio?.fecha_inicio ??
    primerLunes(ANIO, MESES_TRIMESTRE[TRIMESTRE]);

  if (!fechaInicio) {
    await consultar(
      supabase.from("trimestres_config").insert({
        anio: ANIO,
        trimestre: TRIMESTRE,
        fecha_inicio: inicio,
        actualizado_por: adminId,
      }),
      "Crear configuración del trimestre"
    );
  }

  const labs = [];

  for (const lab of LABS_COMPUTO) {
    const existente = await consultar(
      supabase
        .from("labs_computo")
        .select("id")
        .eq("codigo", lab.codigo)
        .maybeSingle(),
      `Buscar laboratorio ${lab.codigo}`
    );

    if (existente) {
      await consultar(
        supabase
          .from("labs_computo")
          .update({
            nombre: lab.nombre,
            ubicacion: lab.ubicacion,
            activo: true,
          })
          .eq("id", existente.id),
        `Actualizar laboratorio ${lab.codigo}`
      );

      labs.push({ ...lab, id: existente.id });
    } else {
      const creado = await consultar(
        supabase
          .from("labs_computo")
          .insert({
            codigo: lab.codigo,
            nombre: lab.nombre,
            ubicacion: lab.ubicacion,
            creado_por: adminId,
          })
          .select("id")
          .single(),
        `Crear laboratorio ${lab.codigo}`
      );

      labs.push({ ...lab, id: creado.id });
    }
  }

  for (const lab of labs.filter((fila) =>
    ["LC3", "LC4", "LC5"].includes(fila.codigo)
  )) {
    const computadoras = Array.from({ length: 15 }, (_, indice) => ({
      laboratorio_id: lab.id,
      codigo: `PC-${String(indice + 1).padStart(2, "0")}`,
      nombre: `Equipo ${indice + 1}`,
      orden: indice + 1,
      activo: true,
      creado_por: adminId,
    }));

    await consultar(
      supabase
        .from("computadoras")
        .upsert(computadoras, {
          onConflict: "laboratorio_id,codigo",
          ignoreDuplicates: false,
        }),
      `Crear computadoras de ${lab.codigo}`
    );
  }

  const itemsExistentes = await consultar(
    supabase
      .from("checklist_items")
      .select("id, nombre")
      .order("orden"),
    "Cargar ítems de checklist"
  );

  const nombresChecklist = new Set(
    itemsExistentes.map((item) => normalizar(item.nombre))
  );

  for (const item of ITEMS_CHECKLIST) {
    if (nombresChecklist.has(normalizar(item.nombre))) continue;

    await consultar(
      supabase.from("checklist_items").insert({
        ...item,
        creado_por: adminId,
      }),
      `Crear ítem de checklist ${item.nombre}`
    );
  }

  await consultar(
    supabase
      .from("auditorias_computo")
      .delete()
      .like("observaciones", "[demo]%"),
    "Limpiar auditorías demo"
  );

  const existentes = await consultar(
    supabase
      .from("auditorias_computo")
      .select("laboratorio_id, numero_semana")
      .eq("anio", ANIO)
      .eq("trimestre", TRIMESTRE),
    "Cargar auditorías existentes"
  );

  const clavesExistentes = new Set(
    existentes.map(
      (fila) => `${fila.laboratorio_id}:${fila.numero_semana}`
    )
  );

  const itemsActivos = await consultar(
    supabase
      .from("checklist_items")
      .select("id")
      .eq("activo", true)
      .order("orden"),
    "Cargar ítems activos"
  );

  let auditoriasCreadas = 0;
  let respuestasCreadas = 0;

  for (const plan of PLAN_AUDITORIAS) {
    const lab = labs.find((fila) => fila.codigo === plan.lab);

    if (!lab) continue;

    const computadoras = await consultar(
      supabase
        .from("computadoras")
        .select("id")
        .eq("laboratorio_id", lab.id)
        .eq("activo", true)
        .order("orden"),
      `Cargar computadoras de ${plan.lab}`
    );

    for (const semana of plan.semanas) {
      if (clavesExistentes.has(`${lab.id}:${semana}`)) continue;

      const completada = semana <= 8;
      const semanaInicio = sumarDias(inicio, (semana - 1) * 7);
      const observacion = `[demo] ${
        OBSERVACIONES[(semana + plan.lab.length) % OBSERVACIONES.length]
      }`;

      const auditoria = await consultar(
        supabase
          .from("auditorias_computo")
          .insert({
            laboratorio_id: lab.id,
            semana_inicio: semanaInicio,
            estado: completada ? "completada" : "borrador",
            auditor_id: checklistId,
            observaciones: observacion,
            creado_en: new Date(
              `${semanaInicio}T08:00:00Z`
            ).toISOString(),
            completado_en: completada
              ? new Date(`${semanaInicio}T17:00:00Z`).toISOString()
              : null,
            trimestre: TRIMESTRE,
            numero_semana: semana,
            anio: ANIO,
            problemas: completada ? 2 : 4,
          })
          .select("id")
          .single(),
        `Crear auditoría ${plan.lab} semana ${semana}`
      );

      auditoriasCreadas += 1;

      const respuestas = [];
      let indice = 0;
      const limite = completada ? 9 : 6;

      for (const computadora of computadoras) {
        for (const item of itemsActivos) {
          const ok = (indice * 7 + semana) % 10 < limite;

          respuestas.push({
            auditoria_id: auditoria.id,
            computadora_id: computadora.id,
            item_id: item.id,
            estado: ok ? "ok" : "pendiente",
          });

          indice += 1;
        }
      }

      for (let posicion = 0; posicion < respuestas.length; posicion += 500) {
        const lote = respuestas.slice(posicion, posicion + 500);

        await consultar(
          supabase.from("auditoria_computo_respuestas").insert(lote),
          `Crear respuestas de ${plan.lab} semana ${semana}`
        );

        respuestasCreadas += lote.length;
      }
    }
  }

  return { auditoriasCreadas, respuestasCreadas, inicio };
}

// ---------------------------------------------------------------------------
// Ejecución
// ---------------------------------------------------------------------------

async function principal() {
  console.log("Poblando la base local de demostración…\n");

  const usuarios = {};

  for (const usuario of USUARIOS) {
    const id = await asegurarUsuario(usuario);
    usuarios[usuario.clave] = { ...usuario, id };
    console.log(`Usuario ${usuario.rol.padEnd(9)} ${usuario.correo}`);
  }

  const adminId = usuarios.admin.id;

  const categoriaIds = new Map();

  for (const nombre of CATEGORIAS) {
    categoriaIds.set(nombre, await asegurarCategoria(nombre, adminId));
  }

  for (const item of ITEMS) {
    await asegurarItem(item, categoriaIds.get(item.categoria), adminId);
  }

  console.log(`\nCatálogo: ${ITEMS.length} ítems revisados.`);

  const solicitudes = await sembrarCompras({ adminId, usuarios });
  console.log(`Solicitudes demo: ${solicitudes.length}.`);

  const computo = await sembrarComputo({
    adminId,
    checklistId: usuarios.checklist.id,
  });

  console.log(
    `Auditorías demo: ${computo.auditoriasCreadas} · respuestas: ${computo.respuestasCreadas}.`
  );

  const resumen = await Promise.all([
    supabase
      .from("catalogo_compra")
      .select("id", { count: "exact", head: true }),
    supabase
      .from("solicitudes_compra")
      .select("id", { count: "exact", head: true }),
    supabase
      .from("solicitudes_compra_detalle")
      .select("id", { count: "exact", head: true }),
    supabase
      .from("auditorias_computo")
      .select("id", { count: "exact", head: true }),
    supabase
      .from("auditoria_computo_respuestas")
      .select("id", { count: "exact", head: true }),
  ]);

  const [itemsTotal, solicitudesTotal, lineasTotal, auditoriasTotal, respuestasTotal] =
    resumen.map((fila) => fila.count ?? 0);

  console.log("\nTotales en la base local:");
  console.log(`  Catálogo de compras:       ${itemsTotal}`);
  console.log(`  Solicitudes de compra:     ${solicitudesTotal}`);
  console.log(`  Líneas de solicitud:       ${lineasTotal}`);
  console.log(`  Auditorías de cómputo:     ${auditoriasTotal}`);
  console.log(`  Respuestas de auditoría:   ${respuestasTotal}`);

  console.log("\nCredenciales demo (todas con la misma contraseña):");
  for (const usuario of Object.values(usuarios)) {
    console.log(
      `  ${usuario.rol.padEnd(9)} ${usuario.correo.padEnd(30)} ${PASSWORD}`
    );
  }

  console.log("\nRutas para revisar:");
  console.log("  /panel                                (demo.admin)");
  console.log("  /panel/solicitudes                    (demo.admin)");
  console.log("  /panel/solicitudes/compras/catalogo   (demo.admin)");
  console.log("  /panel/compras                        (demo.usuario)");
  console.log("  /panel/compras/nueva                  (demo.usuario)");
  console.log("  /panel/auditorias/computo             (demo.checklist)");
  console.log("  /panel/configuracion/trimestres       (demo.admin)");
  console.log("  /panel/usuarios                       (demo.admin)");
}

principal().catch((error) => {
  console.error("\nNo se pudo poblar la base:", error.message);
  process.exitCode = 1;
});
