"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CircleAlert, FileSpreadsheet, LoaderCircle, ShieldCheck, TriangleAlert, UploadCloud, X } from "lucide-react";
import { ErroAmostra, fundoDoNomeArquivo, lerAmostra } from "@/lib/amostra";
import { abreviarFundo, br, fimDeSemana } from "@/lib/formatos";

export type AmostraCarregada = {
  arquivo: string;
  /** Datas distintas de DATA_AQUISICAO, em ordem. `titulos` falta quando veio do histórico. */
  datas: { data: string; titulos?: number }[];
  /** Datas marcadas para buscar. */
  selecionadas: string[];
  titulos?: number;
  /** NOME_FUNDO da planilha (ou o nome tirado do arquivo). */
  fundo?: string;
  variosFundos?: boolean;
  totalInvalidas?: number;
  invalidas?: { linha: number; valor: string }[];
  semData?: number;
};

type Props = {
  amostra: AmostraCarregada | null;
  onAmostra: (a: AmostraCarregada | null) => void;
  /** Carteira do dnways que bate com o fundo da amostra, e se é a que está escolhida. */
  sugerida: { nome: string; escolhida: boolean } | null;
  onUsarSugerida: () => void;
  desabilitado?: boolean;
};

const LIMITE_BYTES = 30 * 1024 * 1024;

export function CampoAmostra({ amostra, onAmostra, sugerida, onUsarSugerida, desabilitado }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [arrastando, setArrastando] = useState(false);
  const [lendo, setLendo] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  async function carregar(arquivo: File | undefined) {
    if (!arquivo || desabilitado) return;
    setErro(null);
    if (!/\.xls[xm]$/i.test(arquivo.name)) {
      setErro(
        /\.xls$/i.test(arquivo.name)
          ? "Esse é o formato antigo do Excel (.xls). Abra no Excel e salve como .xlsx."
          : "Envie a planilha da amostra em Excel (.xlsx).",
      );
      return;
    }
    if (arquivo.size > LIMITE_BYTES) {
      setErro("Arquivo grande demais para uma amostra (mais de 30 MB).");
      return;
    }
    setLendo(arquivo.name);
    try {
      const l = await lerAmostra(await arquivo.arrayBuffer());
      onAmostra({
        arquivo: arquivo.name,
        datas: l.datas,
        selecionadas: l.datas.map((d) => d.data),
        titulos: l.titulos,
        fundo: l.fundos[0] ?? (fundoDoNomeArquivo(arquivo.name) || undefined),
        variosFundos: l.fundos.length > 1,
        totalInvalidas: l.totalInvalidas,
        invalidas: l.invalidas,
        semData: l.semData,
      });
    } catch (e) {
      console.error("[amostra]", e);
      setErro(e instanceof ErroAmostra ? e.message : "Não consegui ler essa planilha. Confira se o arquivo abre no Excel.");
    } finally {
      setLendo(null);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function alternar(data: string) {
    if (!amostra) return;
    const marcada = amostra.selecionadas.includes(data);
    onAmostra({
      ...amostra,
      selecionadas: marcada ? amostra.selecionadas.filter((d) => d !== data) : [...amostra.selecionadas, data].sort(),
    });
  }

  const todas = !!amostra && amostra.selecionadas.length === amostra.datas.length;

  const soltar = {
    onDragOver: (e: React.DragEvent) => {
      if (desabilitado) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
      setArrastando(true);
    },
    onDragLeave: (e: React.DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setArrastando(false);
    },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setArrastando(false);
      void carregar(e.dataTransfer.files[0]);
    },
  };

  return (
    <div className="space-y-2" {...soltar}>
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xlsm,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => void carregar(e.target.files?.[0])}
      />

      <AnimatePresence mode="wait" initial={false}>
        {amostra && !lendo ? (
          <motion.div
            key={`carregada-${amostra.arquivo}`}
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
            className={`rounded-2xl border bg-white p-3 shadow-sm shadow-zinc-900/[0.03] transition-colors ${
              arrastando ? "border-emerald-400 ring-4 ring-emerald-500/10" : "border-zinc-200"
            }`}
          >
            <div className="flex items-start gap-2.5">
              <motion.span
                initial={{ scale: 0, rotate: -20 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 500, damping: 18, delay: 0.05 }}
                className="grid size-9 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/70"
              >
                <FileSpreadsheet className="size-4.5" aria-hidden />
              </motion.span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-zinc-900" title={amostra.arquivo}>
                  {amostra.arquivo}
                </p>
                <p className="text-xs text-zinc-500">
                  {amostra.titulos !== undefined && `${amostra.titulos} título${amostra.titulos === 1 ? "" : "s"} · `}
                  {amostra.datas.length} data{amostra.datas.length === 1 ? "" : "s"} de aquisição
                </p>
              </div>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="shrink-0 rounded-lg px-2 py-1 text-xs font-medium text-emerald-700 transition hover:bg-emerald-50"
              >
                Trocar
              </button>
              <button
                type="button"
                onClick={() => onAmostra(null)}
                aria-label="Tirar a amostra"
                className="grid size-7 shrink-0 place-items-center rounded-lg text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>

            {/* datas: clicar tira ou põe a data na busca */}
            <div className="mt-3 flex items-center justify-between text-[11px]">
              <span className="font-semibold tracking-wider text-zinc-400 uppercase">
                {amostra.selecionadas.length === amostra.datas.length
                  ? "Datas da busca"
                  : `${amostra.selecionadas.length} de ${amostra.datas.length} datas`}
              </span>
              {amostra.datas.length > 1 && (
                <button
                  type="button"
                  onClick={() => onAmostra({ ...amostra, selecionadas: todas ? [] : amostra.datas.map((d) => d.data) })}
                  className="font-medium text-zinc-500 transition hover:text-zinc-900"
                >
                  {todas ? "Desmarcar todas" : "Marcar todas"}
                </button>
              )}
            </div>
            <ul className="rolagem-fina mt-1.5 flex max-h-40 flex-wrap gap-1.5 overflow-y-auto pb-0.5">
              {amostra.datas.map((d, i) => {
                const marcada = amostra.selecionadas.includes(d.data);
                const fds = fimDeSemana(d.data);
                return (
                  <motion.li
                    key={d.data}
                    initial={{ opacity: 0, scale: 0.8, y: 4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{ type: "spring", stiffness: 500, damping: 28, delay: Math.min(i, 20) * 0.025 }}
                  >
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.92 }}
                      onClick={() => alternar(d.data)}
                      aria-pressed={marcada}
                      title={`${d.titulos !== undefined ? `${d.titulos} título(s) da amostra` : br(d.data)}${fds ? " · fim de semana" : ""} — clique para ${marcada ? "tirar da" : "pôr na"} busca`}
                      className={`flex items-center gap-1.5 rounded-full py-1 pr-1.5 pl-2.5 text-xs tabular-nums transition-colors ${
                        marcada
                          ? "bg-emerald-50 font-medium text-emerald-800 ring-1 ring-emerald-300 ring-inset hover:bg-emerald-100"
                          : "text-zinc-400 line-through ring-1 ring-zinc-200 ring-inset hover:text-zinc-600"
                      }`}
                    >
                      {br(d.data)}
                      {d.titulos !== undefined && (
                        <span
                          className={`rounded-full px-1.5 text-[10px] ${
                            marcada ? (fds ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-700") : "bg-zinc-100 text-zinc-400"
                          }`}
                        >
                          {d.titulos}
                        </span>
                      )}
                    </motion.button>
                  </motion.li>
                );
              })}
            </ul>

            {/* fundo da amostra x fundo escolhido */}
            {amostra.fundo && (
              <div className="mt-2.5 text-xs">
                {sugerida?.escolhida ? (
                  <p className="flex items-start gap-1.5 text-emerald-700">
                    <ShieldCheck className="mt-px size-3.5 shrink-0" aria-hidden />
                    Fundo da amostra confere com o escolhido.
                  </p>
                ) : sugerida ? (
                  <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-amber-800">
                    <TriangleAlert className="size-3.5 shrink-0" aria-hidden />
                    A amostra é do {abreviarFundo(sugerida.nome)}.
                    <button type="button" onClick={onUsarSugerida} className="font-semibold underline underline-offset-2 hover:text-amber-950">
                      Usar esse fundo
                    </button>
                  </p>
                ) : (
                  <p className="flex items-start gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-amber-800">
                    <TriangleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
                    <span>
                      Fundo da amostra: <span className="font-medium">{amostra.fundo}</span>. Não achei na lista do dnways: confira o
                      fundo escolhido.
                    </span>
                  </p>
                )}
                {amostra.variosFundos && (
                  <p className="mt-1 flex items-start gap-1.5 text-amber-800">
                    <TriangleAlert className="mt-px size-3.5 shrink-0" aria-hidden />A coluna NOME_FUNDO tem mais de um fundo.
                  </p>
                )}
              </div>
            )}

            {!!amostra.totalInvalidas && (
              <p className="mt-1.5 flex items-start gap-1.5 text-xs text-amber-800">
                <TriangleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
                <span>
                  {amostra.totalInvalidas} linha{amostra.totalInvalidas === 1 ? "" : "s"} com DATA_AQUISICAO que não é data (
                  {amostra.invalidas?.map((x) => `linha ${x.linha}: "${x.valor}"`).join(", ")}
                  {amostra.totalInvalidas > (amostra.invalidas?.length ?? 0) ? "…" : ""}). Ficaram de fora.
                </span>
              </p>
            )}
            {!!amostra.semData && (
              <p className="mt-1.5 flex items-start gap-1.5 text-xs text-zinc-500">
                <CircleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
                {amostra.semData} linha{amostra.semData === 1 ? "" : "s"} sem DATA_AQUISICAO.
              </p>
            )}
          </motion.div>
        ) : (
          <motion.button
            key="soltar"
            type="button"
            disabled={desabilitado || !!lendo}
            onClick={() => inputRef.current?.click()}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0, scale: arrastando ? 1.02 : 1 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ type: "spring", stiffness: 400, damping: 28 }}
            className={`group relative flex w-full flex-col items-center gap-1.5 overflow-hidden rounded-2xl border-2 border-dashed px-4 py-5 text-center transition-colors focus-visible:ring-4 focus-visible:ring-emerald-500/20 focus-visible:outline-none ${
              arrastando
                ? "border-emerald-500 bg-emerald-50/80"
                : "border-zinc-200 bg-zinc-50/50 hover:border-emerald-300 hover:bg-emerald-50/40"
            }`}
          >
            {arrastando && <span aria-hidden className="listras animate-listras absolute inset-0 opacity-[0.07]" />}
            <motion.span
              animate={lendo ? { rotate: 0 } : arrastando ? { y: -4, scale: 1.1 } : { y: 0, scale: 1 }}
              transition={{ type: "spring", stiffness: 400, damping: 15 }}
              className={`relative grid size-11 place-items-center rounded-2xl shadow-sm ring-1 transition-colors ${
                arrastando || lendo
                  ? "bg-emerald-500 text-white ring-emerald-500"
                  : "bg-white text-emerald-600 ring-zinc-200 group-hover:ring-emerald-200"
              }`}
            >
              {lendo ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : <UploadCloud className="size-5 transition-transform group-hover:-translate-y-0.5" aria-hidden />}
            </motion.span>
            <span className="relative text-sm font-medium text-zinc-800">
              {lendo ? `Lendo ${lendo}…` : arrastando ? "Solte para ler a amostra" : "Arraste a planilha da amostra"}
            </span>
            {!lendo && (
              <span className="relative text-xs text-zinc-500">
                ou <span className="font-medium text-emerald-700 underline-offset-2 group-hover:underline">clique para escolher</span> · .xlsx com
                a coluna DATA_AQUISICAO
              </span>
            )}
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {erro && (
          <motion.p
            role="alert"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="flex items-start gap-1.5 overflow-hidden rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs text-rose-800"
          >
            <CircleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
            {erro}
          </motion.p>
        )}
      </AnimatePresence>

      <p className="flex items-center gap-1.5 text-[11px] text-zinc-400">
        <ShieldCheck className="size-3.5 shrink-0" aria-hidden />A planilha é lida aqui no navegador: só as datas vão para o robô.
      </p>
    </div>
  );
}
