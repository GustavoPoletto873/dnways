"use client";

import { AnimatePresence, motion } from "motion/react";
import { History, RotateCcw } from "lucide-react";
import { abreviarFundo, periodoTexto, relativo, tamanho } from "@/lib/formatos";
import { AvatarFundo } from "@/components/ui/AvatarFundo";

export type ItemHistorico = {
  id: string;
  carteiraId: string;
  carteiraNome: string;
  dataInicial: string;
  dataFim: string;
  quando: number;
  status: "pronto" | "erro" | "cancelado";
  cargas: number;
  arquivos: number;
  bytes: number;
  /** Busca pela amostra: as datas consultadas e o nome da planilha. */
  datas?: string[];
  amostra?: string;
};

/** "15/12/2026", "01/12/2026 a 15/12/2026" ou "Amostra · 4 datas". */
export function quandoTexto(i: Pick<ItemHistorico, "dataInicial" | "dataFim" | "datas">) {
  return i.datas?.length
    ? `Amostra · ${i.datas.length} data${i.datas.length === 1 ? "" : "s"}`
    : periodoTexto(i.dataInicial, i.dataFim);
}

type Props = {
  itens: ItemHistorico[];
  agora: number;
  desabilitado?: boolean;
  onUsar: (item: ItemHistorico) => void;
  onRepetir: (item: ItemHistorico) => void;
  onLimpar: () => void;
};

function resultado(i: ItemHistorico) {
  if (i.status === "erro") return { texto: "Erro", cor: "text-rose-600", ponto: "bg-rose-500" };
  if (i.status === "cancelado") return { texto: "Cancelada", cor: "text-amber-700", ponto: "bg-amber-500" };
  if (i.cargas === 0) return { texto: "Nenhuma carga", cor: "text-zinc-400", ponto: "bg-zinc-300" };
  if (i.arquivos === 0) return { texto: `${i.cargas} carga(s), sem anexos`, cor: "text-zinc-400", ponto: "bg-zinc-300" };
  return {
    texto: `${i.arquivos} arquivo${i.arquivos === 1 ? "" : "s"} · ${tamanho(i.bytes)}`,
    cor: "text-emerald-700",
    ponto: "bg-emerald-500",
  };
}

export function Historico({ itens, agora, desabilitado, onUsar, onRepetir, onLimpar }: Props) {
  return (
    <AnimatePresence initial={false}>
      {itens.length > 0 && (
        <motion.section
          key="historico"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12, transition: { duration: 0.15 } }}
          className="rounded-3xl border border-zinc-200/80 bg-white/80 shadow-sm shadow-zinc-900/[0.03] backdrop-blur-xl"
          aria-label="Consultas recentes"
        >
          <div className="flex items-center justify-between px-5 pt-4 pb-1">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
              <History className="size-4 text-zinc-400" aria-hidden />
              Consultas recentes
            </h2>
            <button
              type="button"
              onClick={onLimpar}
              className="rounded-md px-1.5 py-0.5 text-xs text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700"
            >
              Limpar
            </button>
          </div>
          <ul className="px-2 pb-2">
            <AnimatePresence initial={false}>
              {itens.map((i, n) => {
                const r = resultado(i);
                return (
                  <motion.li
                    key={i.id}
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto", transition: { delay: n * 0.03 } }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="group relative flex items-center gap-3 rounded-2xl px-2 py-2 transition-colors hover:bg-zinc-50">
                      <span className="relative">
                        <AvatarFundo nome={i.carteiraNome} tamanho="sm" />
                        <span aria-hidden className={`absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full ring-2 ring-white ${r.ponto}`} />
                      </span>
                      <button
                        type="button"
                        disabled={desabilitado}
                        onClick={() => onUsar(i)}
                        title="Preencher o formulário com esta consulta"
                        className="min-w-0 flex-1 text-left after:absolute after:inset-0 after:rounded-2xl disabled:cursor-not-allowed"
                      >
                        <span className="block truncate text-sm font-medium text-zinc-800">{abreviarFundo(i.carteiraNome)}</span>
                        <span className="flex gap-1.5 text-xs">
                          <span className="shrink-0 text-zinc-500" title={i.amostra}>
                            {quandoTexto(i)}
                          </span>
                          <span className="text-zinc-300">·</span>
                          <span className={`truncate ${r.cor}`}>{r.texto}</span>
                        </span>
                      </button>
                      <span className="shrink-0 text-[11px] text-zinc-400 transition-all duration-200 group-hover:translate-x-2 group-hover:opacity-0">
                        {agora ? relativo(i.quando, agora) : ""}
                      </span>
                      <button
                        type="button"
                        disabled={desabilitado}
                        onClick={() => onRepetir(i)}
                        aria-label={`Rodar de novo: ${abreviarFundo(i.carteiraNome)}, ${quandoTexto(i)}`}
                        title="Rodar de novo"
                        className="absolute right-2 z-10 grid size-8 translate-x-2 place-items-center rounded-xl bg-white text-zinc-500 opacity-0 shadow-sm ring-1 ring-zinc-200 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100 hover:text-emerald-700 focus-visible:translate-x-0 focus-visible:opacity-100 disabled:hidden"
                      >
                        <RotateCcw className="size-4 transition-transform duration-500 group-hover:-rotate-180" aria-hidden />
                      </button>
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
