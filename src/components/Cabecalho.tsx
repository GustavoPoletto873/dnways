"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, FileDown, LoaderCircle, LogOut, Pause, TriangleAlert } from "lucide-react";
import { progressoAmostra, type Execucao } from "@/hooks/useExecucao";

const FASES: Record<string, string> = {
  login: "Entrando no dnways",
  abrindo: "Abrindo Cargas",
  consultando: "Consultando",
  baixando: "Baixando",
};

function status(estado: Execucao): { chave: string; texto: string; tom: string; icone: React.ReactNode } {
  const total = estado.cargas?.length ?? 0;
  const feitas = estado.cargas?.filter((c) => !["pendente", "baixando"].includes(c.status)).length ?? 0;
  const nDatas = estado.consultas?.length ?? 0;
  switch (estado.status) {
    case "rodando":
      return {
        chave: `rodando-${estado.fase}`,
        texto: nDatas
          ? `Data ${(estado.consultaAtual ?? 0) + 1}/${nDatas} · ${FASES[estado.fase ?? "login"]}…`
          : estado.fase === "baixando" && total
            ? `Baixando ${feitas}/${total}`
            : FASES[estado.fase ?? "login"] + "…",
        tom: "bg-emerald-50 text-emerald-800 ring-emerald-200",
        icone: <LoaderCircle className="size-3.5 animate-spin" aria-hidden />,
      };
    case "zipando":
      return {
        chave: "zip",
        texto: "Montando o .zip…",
        tom: "bg-emerald-50 text-emerald-800 ring-emerald-200",
        icone: <LoaderCircle className="size-3.5 animate-spin" aria-hidden />,
      };
    case "pronto":
      return {
        chave: "pronto",
        texto: estado.arquivos ? `Pronto · ${estado.arquivos} arquivo${estado.arquivos === 1 ? "" : "s"}` : "Pronto",
        tom: "bg-emerald-600 text-white ring-emerald-600",
        icone: <Check className="size-3.5" strokeWidth={3} aria-hidden />,
      };
    case "erro":
      return {
        chave: "erro",
        texto: "Terminou com erro",
        tom: "bg-rose-50 text-rose-700 ring-rose-200",
        icone: <TriangleAlert className="size-3.5" aria-hidden />,
      };
    case "cancelado":
      return {
        chave: "cancelado",
        texto: "Cancelado",
        tom: "bg-amber-50 text-amber-800 ring-amber-200",
        icone: <Pause className="size-3.5" aria-hidden />,
      };
    default:
      return {
        chave: "ocioso",
        texto: "Robô pronto",
        tom: "bg-white text-zinc-600 ring-zinc-200",
        icone: (
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60" />
            <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
          </span>
        ),
      };
  }
}

export function Cabecalho({ estado }: { estado: Execucao }) {
  const s = status(estado);
  const rodando = estado.status === "rodando" || estado.status === "zipando";
  const total = estado.cargas?.length ?? 0;
  const feitas = estado.cargas?.filter((c) => !["pendente", "baixando"].includes(c.status)).length ?? 0;
  const progresso = estado.consultas ? progressoAmostra(estado) : total ? feitas / total : 0;

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200/70 bg-white/70 backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:px-6">
        <motion.span
          className="relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-600/25"
          whileHover={{ rotate: -6, scale: 1.05 }}
          transition={{ type: "spring", stiffness: 400, damping: 15 }}
        >
          <span aria-hidden className="absolute inset-x-0 top-0 h-1/2 bg-white/15" />
          <FileDown className="relative size-5" aria-hidden />
        </motion.span>
        <div className="min-w-0">
          <h1 className="text-[15px] leading-tight font-semibold tracking-tight text-zinc-900">Anexos das cessões</h1>
          <p className="hidden truncate text-xs text-zinc-500 sm:block">
            REC | Planner › Importação e Monitor de Cessões › Cargas
          </p>
        </div>

        <div className="ml-auto flex items-center gap-2">
          <motion.div
            layout
            transition={{ type: "spring", stiffness: 500, damping: 38 }}
            className={`relative flex h-8 items-center overflow-hidden rounded-full px-3 text-xs font-medium ring-1 transition-colors duration-500 ${s.tom}`}
            role="status"
          >
            {/* barra de progresso dentro da pílula enquanto baixa */}
            {rodando && progresso > 0 && (
              <motion.span
                aria-hidden
                className="absolute inset-y-0 left-0 bg-emerald-200/50"
                initial={{ width: 0 }}
                animate={{ width: `${progresso * 100}%` }}
                transition={{ type: "spring", stiffness: 80, damping: 20 }}
              />
            )}
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={s.chave + s.texto}
                initial={{ opacity: 0, y: 8, filter: "blur(2px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -8, filter: "blur(2px)" }}
                transition={{ duration: 0.2 }}
                className="relative flex items-center gap-1.5 whitespace-nowrap"
              >
                {s.icone}
                {s.texto}
              </motion.span>
            </AnimatePresence>
          </motion.div>

          {/* POST comum (não Server Action): troca a página inteira, então o aviso de
              "execução em andamento" do navegador ainda protege quem clicar sem querer. */}
          <form method="post" action="/api/sair">
            <button
              type="submit"
              title="Sair do app"
              className="group inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-sm text-zinc-600 transition hover:bg-zinc-900/5 hover:text-zinc-900 focus-visible:ring-2 focus-visible:ring-emerald-500/40 focus-visible:outline-none"
            >
              <LogOut className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
