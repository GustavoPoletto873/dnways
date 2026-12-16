"use client";

import { History, RotateCcw } from "lucide-react";
import { abreviarFundo, periodoTexto, relativo, tamanho } from "@/lib/formatos";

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
};

type Props = {
  itens: ItemHistorico[];
  agora: number;
  desabilitado?: boolean;
  onUsar: (item: ItemHistorico) => void;
  onRepetir: (item: ItemHistorico) => void;
  onLimpar: () => void;
};

function resultado(i: ItemHistorico) {
  if (i.status === "erro") return { texto: "Erro", cor: "text-red-600" };
  if (i.status === "cancelado") return { texto: "Cancelada", cor: "text-amber-700" };
  if (i.cargas === 0) return { texto: "Nenhuma carga", cor: "text-zinc-400" };
  if (i.arquivos === 0) return { texto: `${i.cargas} carga(s), sem anexos`, cor: "text-zinc-400" };
  return { texto: `${i.arquivos} arquivo${i.arquivos === 1 ? "" : "s"} · ${tamanho(i.bytes)}`, cor: "text-emerald-700" };
}

export function Historico({ itens, agora, desabilitado, onUsar, onRepetir, onLimpar }: Props) {
  if (itens.length === 0) return null;
  return (
    <section className="rounded-xl border border-zinc-200 bg-white shadow-sm" aria-label="Consultas recentes">
      <div className="flex items-center justify-between px-5 pb-1 pt-4">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold text-zinc-900">
          <History className="size-4 text-zinc-400" aria-hidden />
          Consultas recentes
        </h2>
        <button type="button" onClick={onLimpar} className="text-xs text-zinc-400 hover:text-zinc-700">
          Limpar
        </button>
      </div>
      <ul className="px-2 pb-2">
        {itens.map((i) => {
          const r = resultado(i);
          return (
            <li key={i.id} className="group flex items-center gap-1 rounded-lg hover:bg-zinc-50">
              <button
                type="button"
                disabled={desabilitado}
                onClick={() => onUsar(i)}
                title="Preencher o formulário com esta consulta"
                className="min-w-0 flex-1 px-3 py-2 text-left disabled:cursor-not-allowed"
              >
                <span className="block truncate text-sm text-zinc-800">{abreviarFundo(i.carteiraNome)}</span>
                <span className="flex gap-1.5 text-xs">
                  <span className="text-zinc-500">{periodoTexto(i.dataInicial, i.dataFim)}</span>
                  <span className="text-zinc-300">·</span>
                  <span className={r.cor}>{r.texto}</span>
                </span>
              </button>
              <span className="shrink-0 text-[11px] text-zinc-400 group-hover:hidden">{agora ? relativo(i.quando, agora) : ""}</span>
              <button
                type="button"
                disabled={desabilitado}
                onClick={() => onRepetir(i)}
                aria-label={`Rodar de novo: ${abreviarFundo(i.carteiraNome)} em ${periodoTexto(i.dataInicial, i.dataFim)}`}
                title="Rodar de novo"
                className="mr-1 hidden shrink-0 rounded-md p-2 text-zinc-500 hover:bg-white hover:text-emerald-700 disabled:opacity-40 group-hover:block focus-visible:block"
              >
                <RotateCcw className="size-4" aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
