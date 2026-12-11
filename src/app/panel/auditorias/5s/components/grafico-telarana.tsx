import { etiquetaPaso5S, formatearPorcentaje } from "@/lib/auditorias";

type DatoTelarana = {
  paso: number;
  nombre: string;
  porcentaje: number;
};

const TAMANO = 340;
const CENTRO = TAMANO / 2;
const RADIO = 108;
const ANGULOS = [-90, -18, 54, 126, 198];

function punto(indice: number, valor: number) {
  const angulo = (ANGULOS[indice] * Math.PI) / 180;
  const radio = (Math.max(0, Math.min(100, valor)) / 100) * RADIO;
  return {
    x: CENTRO + Math.cos(angulo) * radio,
    y: CENTRO + Math.sin(angulo) * radio,
  };
}

function poligono(niveles: number[]) {
  return niveles
    .map((nivel, indice) => {
      const { x, y } = punto(indice, nivel);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

export function GraficoTelarana({
  datos,
  titulo = "Perfil de las 5S",
}: {
  datos: DatoTelarana[];
  titulo?: string;
}) {
  const base = Array.from({ length: 5 }, () => 100);
  const valores = datos.slice(0, 5).map((dato) => dato.porcentaje);
  const relleno = Array.from({ length: 5 }, (_, indice) => valores[indice] ?? 0);

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox={`0 0 ${TAMANO} ${TAMANO}`}
        className="h-auto w-full max-w-[340px]"
        role="img"
        aria-label={`${titulo}: ${datos
          .map(
            (dato) =>
              `${etiquetaPaso5S(dato.paso)} ${formatearPorcentaje(
                dato.porcentaje
              )}`
          )
          .join(", ")}`}
      >
        <title>{titulo}</title>

        {[25, 50, 75, 100].map((nivel) => (
          <polygon
            key={nivel}
            points={poligono(Array.from({ length: 5 }, () => nivel))}
            fill="none"
            stroke="#dfe5f0"
            strokeWidth={1}
          />
        ))}

        {ANGULOS.map((angulo, indice) => {
          const { x, y } = punto(indice, 100);
          return (
            <line
              key={angulo}
              x1={CENTRO}
              y1={CENTRO}
              x2={x}
              y2={y}
              stroke="#e6ebf4"
              strokeWidth={1}
            />
          );
        })}

        <polygon
          points={poligono(base)}
          fill="none"
          stroke="#cfd8e8"
          strokeWidth={1}
        />

        <polygon
          points={poligono(relleno)}
          fill="rgba(15, 73, 182, 0.16)"
          stroke="#0f49b6"
          strokeWidth={2}
        />

        {relleno.map((valor, indice) => {
          const { x, y } = punto(indice, valor);
          return (
            <circle
              key={indice}
              cx={x}
              cy={y}
              r={3.5}
              fill="#0f49b6"
              stroke="#ffffff"
              strokeWidth={1.5}
            />
          );
        })}

        {datos.slice(0, 5).map((dato, indice) => {
          const { x, y } = punto(indice, 124);
          const ancla =
            Math.abs(x - CENTRO) < 12
              ? "middle"
              : x < CENTRO
                ? "end"
                : "start";
          return (
            <g key={dato.paso}>
              <text
                x={x}
                y={y}
                textAnchor={ancla}
                dominantBaseline="middle"
                fontSize={11}
                fontWeight={600}
                fill="#0a1633"
              >
                {etiquetaPaso5S(dato.paso)}
              </text>
              <text
                x={x}
                y={y + 14}
                textAnchor={ancla}
                dominantBaseline="middle"
                fontSize={9}
                fill="#5b678a"
              >
                {formatearPorcentaje(dato.porcentaje)}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="mt-2 grid w-full grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-3">
        {datos.slice(0, 5).map((dato) => (
          <p key={dato.paso} className="flex items-center justify-between gap-2">
            <span className="truncate text-tenue">
              <span className="font-semibold text-texto">
                {etiquetaPaso5S(dato.paso)}
              </span>{" "}
              {dato.nombre}
            </span>
            <span className="shrink-0 font-semibold text-texto">
              {formatearPorcentaje(dato.porcentaje)}
            </span>
          </p>
        ))}
      </div>
    </div>
  );
}
