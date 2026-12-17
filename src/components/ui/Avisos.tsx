"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CircleAlert, CircleCheck, Info, Star } from "lucide-react";

type Tom = "sucesso" | "info" | "erro" | "favorito";
type Aviso = { id: number; texto: string; tom: Tom };

const Contexto = createContext<(texto: string, tom?: Tom) => void>(() => {});

const ICONES: Record<Tom, React.ReactNode> = {
  sucesso: <CircleCheck className="size-4 text-emerald-400" aria-hidden />,
  info: <Info className="size-4 text-sky-300" aria-hidden />,
  erro: <CircleAlert className="size-4 text-rose-400" aria-hidden />,
  favorito: <Star className="size-4 text-amber-300" fill="currentColor" aria-hidden />,
};

/** Avisos rápidos ("toasts") no rodapé da tela. */
export function ProvedorAvisos({ children }: { children: React.ReactNode }) {
  const [lista, setLista] = useState<Aviso[]>([]);
  const proximo = useRef(1);

  const avisar = useCallback((texto: string, tom: Tom = "info") => {
    const id = proximo.current++;
    setLista((l) => [...l.filter((a) => a.texto !== texto).slice(-2), { id, texto, tom }]);
    setTimeout(() => setLista((l) => l.filter((a) => a.id !== id)), 3600);
  }, []);

  return (
    <Contexto value={avisar}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex flex-col items-center gap-2 px-4"
      >
        <AnimatePresence initial={false}>
          {lista.map((a) => (
            <motion.div
              key={a.id}
              layout
              initial={{ opacity: 0, y: 24, scale: 0.9, filter: "blur(4px)" }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: 10, scale: 0.95, filter: "blur(4px)" }}
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              className="pointer-events-auto flex items-center gap-2.5 rounded-full bg-zinc-900/90 py-2 pr-4 pl-3 text-sm text-white shadow-xl shadow-zinc-900/25 ring-1 ring-white/10 backdrop-blur-md"
            >
              {ICONES[a.tom]}
              {a.texto}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Contexto>
  );
}

export function useAvisos() {
  return useContext(Contexto);
}
