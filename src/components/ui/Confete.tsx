"use client";

import { useMemo } from "react";
import { motion } from "motion/react";

const CORES = ["#10b981", "#14b8a6", "#f59e0b", "#0ea5e9", "#f43f5e", "#8b5cf6", "#22c55e"];

/** Pseudoaleatório estável (mesma saída a cada render, sem Math.random). */
function sorteio(i: number, semente: number) {
  const x = Math.sin(i * 12.9898 + semente * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/** Explosão curta de confete a partir do centro do elemento pai (que deve ser `relative`). */
export function Confete({ quantidade = 36 }: { quantidade?: number }) {
  const pecas = useMemo(
    () =>
      Array.from({ length: quantidade }, (_, i) => {
        const angulo = sorteio(i, 1) * Math.PI * 2;
        const distancia = 70 + sorteio(i, 2) * 120;
        return {
          x: Math.cos(angulo) * distancia,
          y: Math.sin(angulo) * distancia * 0.8 - 40,
          giro: sorteio(i, 3) * 720 - 360,
          cor: CORES[i % CORES.length],
          largura: 5 + sorteio(i, 4) * 5,
          altura: 3 + sorteio(i, 5) * 7,
          atraso: sorteio(i, 6) * 0.15,
          redondo: sorteio(i, 7) > 0.7,
        };
      }),
    [quantidade],
  );

  return (
    <div aria-hidden className="pointer-events-none absolute top-1/2 left-1/2 z-20">
      {pecas.map((p, i) => (
        <motion.span
          key={i}
          className="absolute block"
          style={{
            width: p.largura,
            height: p.redondo ? p.largura : p.altura,
            background: p.cor,
            borderRadius: p.redondo ? 999 : 2,
          }}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0, scale: 0.4 }}
          animate={{ x: p.x, y: [0, p.y, p.y + 90], opacity: [1, 1, 0], rotate: p.giro, scale: 1 }}
          transition={{ duration: 1.6, delay: p.atraso, ease: [0.15, 0.7, 0.3, 1], times: [0, 0.45, 1] }}
        />
      ))}
    </div>
  );
}
