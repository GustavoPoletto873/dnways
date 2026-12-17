"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronRight, Terminal } from "lucide-react";
import type { LinhaLog } from "@/hooks/useExecucao";

export function LogTecnico({ logs, abertoPadrao, rodando }: { logs: LinhaLog[]; abertoPadrao: boolean; rodando: boolean }) {
  const [aberto, setAberto] = useState<boolean | null>(null);
  const mostrar = aberto ?? abertoPadrao;
  const rolagem = useRef<HTMLDivElement>(null);

  // acompanha a última linha, como num terminal
  useEffect(() => {
    const el = rolagem.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [logs.length, mostrar]);

  if (logs.length === 0) return null;
  const avisos = logs.filter((l) => l.nivel !== "info").length;

  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 260, damping: 28, delay: 0.05 }}
      className="overflow-hidden rounded-3xl bg-zinc-950 shadow-lg shadow-zinc-900/10 ring-1 ring-zinc-800"
    >
      <button
        type="button"
        onClick={() => setAberto(!mostrar)}
        aria-expanded={mostrar}
        className="flex w-full items-center gap-3 px-5 py-3 text-left text-zinc-300 transition-colors hover:bg-white/[0.03]"
      >
        <span aria-hidden className="flex gap-1.5">
          <span className="size-2.5 rounded-full bg-rose-500/80" />
          <span className="size-2.5 rounded-full bg-amber-400/80" />
          <span className="size-2.5 rounded-full bg-emerald-500/80" />
        </span>
        <Terminal className="size-4 text-zinc-500" aria-hidden />
        <span className="text-sm font-medium">Log técnico</span>
        <span className="text-xs text-zinc-500 tabular-nums">{logs.length} linhas</span>
        {avisos > 0 && (
          <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-xs font-medium text-amber-300">
            {avisos} aviso{avisos > 1 ? "s" : ""}
          </span>
        )}
        <motion.span className="ml-auto" animate={{ rotate: mostrar ? 90 : 0 }} transition={{ type: "spring", stiffness: 400, damping: 25 }}>
          <ChevronRight className="size-4 text-zinc-500" aria-hidden />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {mostrar && (
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: "auto" }}
            exit={{ height: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 34 }}
            className="overflow-hidden"
          >
            <div
              ref={rolagem}
              className="max-h-64 overflow-auto border-t border-white/5 px-5 py-3 font-mono text-xs leading-relaxed [scrollbar-color:var(--color-zinc-700)_transparent] [scrollbar-width:thin]"
            >
              {logs.map((l, i) => (
                <div
                  key={i}
                  className={l.nivel === "erro" ? "text-rose-400" : l.nivel === "aviso" ? "text-amber-300" : "text-zinc-300"}
                >
                  <span className="text-zinc-600 select-none">{l.hora} </span>
                  {l.mensagem}
                </div>
              ))}
              {rodando && <span aria-hidden className="mt-0.5 inline-block h-3.5 w-1.5 animate-piscar bg-emerald-400" />}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
}
