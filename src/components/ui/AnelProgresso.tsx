"use client";

import { useEffect, useId } from "react";
import { motion, useSpring, useTransform } from "motion/react";

export type TomAnel = "progresso" | "sucesso" | "erro" | "aviso" | "neutro";

const CORES: Record<TomAnel, [string, string]> = {
  progresso: ["#10b981", "#0d9488"],
  sucesso: ["#10b981", "#14b8a6"],
  erro: ["#f43f5e", "#e11d48"],
  aviso: ["#f59e0b", "#d97706"],
  neutro: ["#a1a1aa", "#71717a"],
};

/**
 * Anel de progresso em SVG. `valor` de 0 a 1; `null` gira sem parar
 * (fase em que ainda não dá para saber o total).
 */
export function AnelProgresso({
  valor,
  tom = "progresso",
  tamanho = 132,
  espessura = 10,
  children,
}: {
  valor: number | null;
  tom?: TomAnel;
  tamanho?: number;
  espessura?: number;
  children?: React.ReactNode;
}) {
  const id = useId();
  const r = (tamanho - espessura) / 2;
  const c = 2 * Math.PI * r;
  const indeterminado = valor === null;

  const mola = useSpring(indeterminado ? 0.22 : valor, { stiffness: 70, damping: 18 });
  const deslocamento = useTransform(mola, (v) => c * (1 - Math.min(1, Math.max(0, v))));

  useEffect(() => {
    mola.set(indeterminado ? 0.22 : valor);
  }, [mola, valor, indeterminado]);

  const [de, ate] = CORES[tom];

  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: tamanho, height: tamanho }}>
      {/* halo suave atrás */}
      <div
        aria-hidden
        className="absolute inset-3 rounded-full opacity-60 blur-xl transition-colors duration-700"
        style={{ background: `radial-gradient(circle, ${de}33, transparent 70%)` }}
      />
      <motion.svg
        aria-hidden
        viewBox={`0 0 ${tamanho} ${tamanho}`}
        className="absolute inset-0"
        initial={{ rotate: 270 }}
        animate={indeterminado ? { rotate: [270, 630] } : { rotate: 270 }}
        transition={indeterminado ? { duration: 1.3, ease: "linear", repeat: Infinity } : { duration: 0.6 }}
      >
        <defs>
          <linearGradient id={`${id}-g`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={de} />
            <stop offset="100%" stopColor={ate} />
          </linearGradient>
        </defs>
        <circle cx={tamanho / 2} cy={tamanho / 2} r={r} fill="none" strokeWidth={espessura} className="stroke-zinc-100" />
        <motion.circle
          cx={tamanho / 2}
          cy={tamanho / 2}
          r={r}
          fill="none"
          stroke={`url(#${id}-g)`}
          strokeWidth={espessura}
          strokeLinecap="round"
          strokeDasharray={c}
          style={{ strokeDashoffset: deslocamento }}
        />
      </motion.svg>
      <div className="relative flex flex-col items-center text-center">{children}</div>
    </div>
  );
}
