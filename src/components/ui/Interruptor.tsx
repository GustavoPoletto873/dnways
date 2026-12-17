"use client";

import { useId } from "react";
import { motion } from "motion/react";

/** Chave liga/desliga com o botão deslizando (role="switch"). */
export function Interruptor({
  ligado,
  onChange,
  rotulo,
  descricao,
  icone,
}: {
  ligado: boolean;
  onChange: (v: boolean) => void;
  rotulo: string;
  descricao?: string;
  icone?: React.ReactNode;
}) {
  const id = useId();
  return (
    <div className="group flex items-center gap-3 rounded-xl px-2 py-1.5 transition-colors hover:bg-zinc-50">
      {icone && (
        <span
          className={`grid size-8 shrink-0 place-items-center rounded-lg transition-colors duration-300 ${
            ligado ? "bg-emerald-50 text-emerald-600" : "bg-zinc-100 text-zinc-400"
          }`}
        >
          {icone}
        </span>
      )}
      <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer">
        <span className="block text-sm text-zinc-800">{rotulo}</span>
        {descricao && <span className="block text-xs text-zinc-500">{descricao}</span>}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={ligado}
        onClick={() => onChange(!ligado)}
        className={`flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors duration-300 focus-visible:ring-4 focus-visible:ring-emerald-500/25 focus-visible:outline-none ${
          ligado ? "justify-end bg-emerald-500" : "justify-start bg-zinc-300"
        }`}
      >
        <motion.span
          layout
          transition={{ type: "spring", stiffness: 700, damping: 35 }}
          className="block size-5 rounded-full bg-white shadow-sm shadow-zinc-900/20"
        />
      </button>
    </div>
  );
}
