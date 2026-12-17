"use client";

import { memo, useId, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Ban, Check, ChevronRight, CircleDashed, Clock, Download, Inbox, LoaderCircle, Paperclip, X } from "lucide-react";
import type { CargaEstado, StatusCargaTela } from "@/hooks/useExecucao";
import { br, tamanho } from "@/lib/formatos";
import { IconeArquivo } from "./IconeArquivo";

const STATUS: Record<StatusCargaTela, { rotulo: (c: CargaEstado) => string; badge: string; icone: React.ReactNode }> = {
  pendente: {
    rotulo: () => "Na fila",
    badge: "bg-zinc-100 text-zinc-500",
    icone: <CircleDashed className="size-5 text-zinc-300" aria-hidden />,
  },
  baixando: {
    rotulo: (c) => (c.arquivos.length ? `Baixando · ${c.arquivos.length}` : "Abrindo anexos"),
    badge: "bg-emerald-100 text-emerald-800",
    icone: <LoaderCircle className="size-5 animate-spin text-emerald-600" aria-hidden />,
  },
  ok: {
    rotulo: (c) => `${c.anexos} anexo${c.anexos === 1 ? "" : "s"}`,
    badge: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70 ring-inset",
    icone: (
      <span className="grid size-5 place-items-center rounded-full bg-emerald-500 text-white shadow-sm shadow-emerald-500/40">
        <Check className="size-3" strokeWidth={3.5} aria-hidden />
      </span>
    ),
  },
  vazia: {
    rotulo: () => "Sem anexos",
    badge: "bg-zinc-100 text-zinc-500",
    icone: <Paperclip className="size-5 text-zinc-300" aria-hidden />,
  },
  "sem-opcao": {
    rotulo: () => "Sem opção Anexos",
    badge: "bg-zinc-100 text-zinc-500",
    icone: <Ban className="size-5 text-zinc-300" aria-hidden />,
  },
  falhou: {
    rotulo: () => "Falhou",
    badge: "bg-rose-50 text-rose-700 ring-1 ring-rose-200/70 ring-inset",
    icone: (
      <span className="grid size-5 place-items-center rounded-full bg-rose-500 text-white">
        <X className="size-3" strokeWidth={3.5} aria-hidden />
      </span>
    ),
  },
  "nao-processada": {
    rotulo: () => "Não processada",
    badge: "bg-amber-50 text-amber-700 ring-1 ring-amber-200/70 ring-inset",
    icone: <Clock className="size-5 text-amber-500" aria-hidden />,
  },
};

const CargaItem = memo(function CargaItem({ carga, abrirPadrao, ordem }: { carga: CargaEstado; abrirPadrao: boolean; ordem: number }) {
  const [abertoManual, setAbertoManual] = useState<boolean | null>(null);
  const aberto = abertoManual ?? (carga.status === "baixando" || abrirPadrao);
  const st = STATUS[carga.status];
  const temArquivos = carga.arquivos.length > 0;
  const baixando = carga.status === "baixando";
  const meta = [
    `#${carga.idHeader}`,
    carga.data && `aquisição ${br(carga.data)}`,
    carga.layout,
    carga.dataGravacao && `gravada ${carga.dataGravacao}`,
    carga.nominal && `R$ ${carga.nominal}`,
  ].filter(Boolean);

  return (
    <motion.li
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto", transition: { delay: Math.min(ordem, 14) * 0.035, duration: 0.3 } }}
      exit={{ opacity: 0, height: 0, transition: { duration: 0.2 } }}
      className="relative overflow-hidden"
    >
      <AnimatePresence>
        {baixando && (
          <motion.span
            aria-hidden
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 animate-varrer bg-[linear-gradient(100deg,transparent_20%,rgb(16_185_129/0.09)_50%,transparent_80%)] bg-[length:200%_100%]"
          >
            <span className="absolute top-2.5 bottom-2.5 left-0 w-1 rounded-r-full bg-emerald-500" />
          </motion.span>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => temArquivos && setAbertoManual(!aberto)}
        aria-expanded={temArquivos ? aberto : undefined}
        className={`relative flex w-full items-center gap-3 px-4 py-3 text-left transition-colors sm:px-5 ${
          temArquivos ? "hover:bg-zinc-50/80" : "cursor-default"
        }`}
      >
        <span className="grid size-6 shrink-0 place-items-center">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={carga.status}
              initial={{ scale: 0, rotate: -90, opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              transition={{ type: "spring", stiffness: 500, damping: 22 }}
              className="grid"
            >
              {st.icone}
            </motion.span>
          </AnimatePresence>
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block truncate text-sm font-medium ${carga.status === "pendente" ? "text-zinc-500" : "text-zinc-900"}`}>
            {carga.arquivoCarga || `Carga ${carga.idHeader}`}
          </span>
          <span className="block truncate text-xs text-zinc-500">{meta.join(" · ")}</span>
          {carga.erro && <span className="mt-0.5 block text-xs text-rose-600">{carga.erro}</span>}
        </span>
        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums transition-colors duration-300 ${st.badge}`}>
          {st.rotulo(carga)}
        </span>
        <motion.span
          animate={{ rotate: aberto ? 90 : 0 }}
          transition={{ type: "spring", stiffness: 400, damping: 25 }}
          className={temArquivos ? "" : "invisible"}
        >
          <ChevronRight className="size-4 shrink-0 text-zinc-400" aria-hidden />
        </motion.span>
      </button>

      <AnimatePresence initial={false}>
        {aberto && temArquivos && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 32 }}
            className="relative overflow-hidden"
          >
            <ul className="mr-4 mb-3 ml-12 space-y-0.5 rounded-2xl bg-zinc-50/80 p-1 ring-1 ring-zinc-100 sm:mr-5 sm:ml-14">
              <AnimatePresence initial={false}>
                {carga.arquivos.map((a) => {
                  const nome = a.caminho.slice(a.caminho.lastIndexOf("/") + 1);
                  return (
                    <motion.li
                      key={a.caminho}
                      initial={{ opacity: 0, x: -10, height: 0 }}
                      animate={{ opacity: 1, x: 0, height: "auto" }}
                      transition={{ type: "spring", stiffness: 400, damping: 32 }}
                      className="group/arq flex items-center gap-2.5 rounded-xl px-2 py-1.5 transition-colors hover:bg-white hover:shadow-sm"
                    >
                      <IconeArquivo nome={a.nome} comFundo />
                      <span className="min-w-0 flex-1 truncate text-sm text-zinc-800" title={a.nome}>
                        {nome}
                      </span>
                      <span className="shrink-0 text-xs text-zinc-400 tabular-nums">{tamanho(a.tamanho)}</span>
                      <a
                        href={a.url}
                        download={nome}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-emerald-700 transition hover:bg-emerald-50"
                        title="Baixar só este arquivo"
                      >
                        <Download className="size-3.5 transition-transform group-hover/arq:translate-y-0.5" aria-hidden />
                        <span className="hidden sm:inline">Baixar</span>
                      </a>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  );
});

type Filtro = "todas" | "com" | "sem" | "falhas";

const ehCom = (c: CargaEstado) => c.arquivos.length > 0 || (c.temAnexos && ["pendente", "baixando"].includes(c.status));
const ehSem = (c: CargaEstado) => ["vazia", "sem-opcao"].includes(c.status) || !c.temAnexos;
const ehFalha = (c: CargaEstado) => ["falhou", "nao-processada"].includes(c.status);

export const ListaCargas = memo(function ListaCargas({ cargas }: { cargas: CargaEstado[] }) {
  const id = useId();
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const contagem = useMemo(
    () => ({
      todas: cargas.length,
      com: cargas.filter(ehCom).length,
      sem: cargas.filter(ehSem).length,
      falhas: cargas.filter(ehFalha).length,
    }),
    [cargas],
  );
  const visiveis = cargas.filter((c) =>
    filtro === "com" ? ehCom(c) : filtro === "sem" ? ehSem(c) : filtro === "falhas" ? ehFalha(c) : true,
  );
  // Com poucas cargas com arquivos, já mostra os arquivos abertos.
  const poucas = cargas.filter((c) => c.arquivos.length > 0).length <= 3;
  const filtros: { id: Filtro; rotulo: string }[] = [
    { id: "todas", rotulo: "Todas" },
    { id: "com", rotulo: "Com anexos" },
    { id: "sem", rotulo: "Sem anexos" },
    ...(contagem.falhas ? [{ id: "falhas" as const, rotulo: "Falhas" }] : []),
  ];

  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 260, damping: 28 }}
      className="overflow-hidden rounded-3xl border border-zinc-200/80 bg-white/80 shadow-sm shadow-zinc-900/[0.03] backdrop-blur-xl"
      aria-label="Cargas"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 px-4 py-3 sm:px-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
          Cargas encontradas
          <span className="rounded-full bg-zinc-900 px-2 py-0.5 text-[11px] font-semibold text-white tabular-nums">{cargas.length}</span>
        </h2>
        <div className="flex flex-wrap gap-0.5 rounded-xl bg-zinc-100/80 p-0.5" role="tablist" aria-label="Filtrar cargas">
          {filtros.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filtro === f.id}
              onClick={() => setFiltro(f.id)}
              className="relative rounded-lg px-2.5 py-1 text-xs font-medium"
            >
              {filtro === f.id && (
                <motion.span
                  layoutId={`${id}-filtro`}
                  aria-hidden
                  className="absolute inset-0 rounded-lg bg-white shadow-sm shadow-zinc-900/10"
                  transition={{ type: "spring", stiffness: 500, damping: 36 }}
                />
              )}
              <span className={`relative transition-colors ${filtro === f.id ? "text-zinc-900" : "text-zinc-500 hover:text-zinc-800"}`}>
                {f.rotulo} <span className="opacity-50 tabular-nums">{contagem[f.id]}</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      {visiveis.length === 0 ? (
        <div className="flex flex-col items-center gap-2 px-5 py-10 text-center text-sm text-zinc-500">
          <Inbox className="size-6 text-zinc-300" aria-hidden />
          Nenhuma carga neste filtro.
        </div>
      ) : (
        <ul className="rolagem-fina max-h-[560px] divide-y divide-zinc-100 overflow-auto">
          <AnimatePresence initial={true}>
            {visiveis.map((c, i) => (
              <CargaItem key={c.indice} carga={c} abrirPadrao={poucas} ordem={i} />
            ))}
          </AnimatePresence>
        </ul>
      )}
    </motion.section>
  );
});
