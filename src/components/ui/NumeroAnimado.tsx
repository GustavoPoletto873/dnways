"use client";

import { useEffect } from "react";
import { motion, useSpring, useTransform } from "motion/react";

/** Número que "conta" até o valor novo em vez de trocar de repente. */
export function NumeroAnimado({
  valor,
  de,
  formatar = (n) => String(Math.round(n)),
  className = "",
}: {
  valor: number;
  /** Valor de partida na primeira exibição (ex.: 0 para contar desde o zero). */
  de?: number;
  formatar?: (n: number) => string;
  className?: string;
}) {
  const mola = useSpring(de ?? valor, { stiffness: 140, damping: 24, mass: 0.6 });
  const texto = useTransform(mola, (v) => formatar(v));

  useEffect(() => {
    mola.set(valor);
  }, [mola, valor]);

  return <motion.span className={`tabular-nums ${className}`}>{texto}</motion.span>;
}
