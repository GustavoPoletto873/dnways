"use client";

import { AnimatePresence, motion } from "motion/react";
import { Bell, Bot, FileArchive, FileSpreadsheet, FileText, Folder, Keyboard, Landmark, Star } from "lucide-react";
import { abreviarFundo, periodoTexto } from "@/lib/formatos";
import { AvatarFundo } from "@/components/ui/AvatarFundo";

type Props = { fundo: string | null; dataInicial: string; dataFim: string; datas?: string[]; ehMac: boolean };

function No({
  icone,
  titulo,
  texto,
  atraso,
  destaque,
}: {
  icone: React.ReactNode;
  titulo: React.ReactNode;
  texto: React.ReactNode;
  atraso: string;
  destaque?: boolean;
}) {
  // no celular os nós ficam em coluna (ícone à esquerda, texto ao lado); a partir de sm, lado a lado
  return (
    <div className="flex min-w-0 items-center gap-4 sm:flex-col sm:gap-0 sm:text-center">
      <div className="animate-flutuar relative shrink-0" style={{ animationDelay: atraso }}>
        {destaque && <span aria-hidden className="absolute -inset-2 animate-pulse rounded-[1.4rem] bg-emerald-400/15 blur-md" />}
        <div
          className={`relative grid size-14 place-items-center rounded-2xl bg-white shadow-lg ring-1 sm:size-16 ${
            destaque ? "shadow-emerald-600/15 ring-emerald-200" : "shadow-zinc-900/5 ring-zinc-200/80"
          }`}
        >
          {icone}
        </div>
      </div>
      <div className="min-w-0 flex-1 sm:mt-3 sm:w-full sm:flex-none">
        <div className="text-sm font-semibold break-words text-zinc-900">{titulo}</div>
        <div className="mt-0.5 text-xs text-zinc-500">{texto}</div>
      </div>
    </div>
  );
}

const ponto = "absolute size-2 rounded-full bg-emerald-500 shadow-[0_0_10px_2px_rgb(16_185_129/0.5)]";

function Conector({ atraso }: { atraso: string }) {
  return (
    <div
      aria-hidden
      className="relative my-1 ml-[27px] h-7 w-0 border-l-2 border-dashed border-emerald-200 sm:mx-0 sm:my-0 sm:mt-8 sm:h-0 sm:w-auto sm:border-t-2 sm:border-l-0"
    >
      {/* o ponto desce no celular e viaja para a direita no resto */}
      <span className={`animate-descer -left-[5px] -translate-y-1/2 sm:hidden ${ponto}`} style={{ animationDelay: atraso }} />
      <span className={`animate-viajar -top-[5px] hidden -translate-x-1/2 sm:block ${ponto}`} style={{ animationDelay: atraso }} />
    </div>
  );
}

const linha = {
  oculto: { opacity: 0, x: -8 },
  visivel: { opacity: 1, x: 0 },
};

export function EstadoInicial({ fundo, dataInicial, dataFim, datas, ehMac }: Props) {
  const curto = fundo ? abreviarFundo(fundo) : null;
  const amostra = datas !== undefined;
  const nDatas = datas?.length ?? 0;
  const periodo = amostra
    ? nDatas
      ? `${nDatas} data${nDatas === 1 ? "" : "s"} da amostra`
      : "e a planilha da amostra"
    : dataInicial && dataFim
      ? periodoTexto(dataInicial, dataFim)
      : "";
  const periodoArquivo = amostra
    ? `amostra ${nDatas || "N"} data${nDatas === 1 ? "" : "s"}`
    : dataInicial === dataFim
      ? dataInicial
      : `${dataInicial} a ${dataFim}`;
  const nomeZip = `Anexos - ${curto ?? "Fundo"} - ${periodoArquivo || "data"}.zip`;
  const exemplo = datas?.[0] ?? dataInicial ?? "2026-12-15";

  const pasta = <Folder className="size-3.5 shrink-0 text-zinc-400" aria-hidden />;
  const pdf = <FileText className="size-3.5 shrink-0 text-rose-500" aria-hidden />;
  const planilha = <FileSpreadsheet className="size-3.5 shrink-0 text-emerald-600" aria-hidden />;
  const recuo = ["", "pl-5", "pl-10", "pl-15"];
  const linhasZip: { nivel: number; icone: React.ReactNode; texto: string; apagado?: boolean }[] = amostra
    ? [
        { nivel: 1, icone: pasta, texto: `Aquisição ${exemplo}/` },
        { nivel: 2, icone: pasta, texto: `${exemplo} - Carga 2422 - CB151202.REM/` },
        { nivel: 3, icone: pdf, texto: "Contrato de cessão.pdf" },
        { nivel: 3, icone: planilha, texto: "Borderô.xlsx" },
        { nivel: 1, icone: pasta, texto: "… uma pasta para cada data da amostra", apagado: true },
        { nivel: 1, icone: planilha, texto: "Resumo da busca.csv (o que veio de cada data)" },
      ]
    : [
        { nivel: 1, icone: pasta, texto: `${exemplo} - Carga 2422 - CB151202.REM/` },
        { nivel: 2, icone: pdf, texto: "Contrato de cessão.pdf" },
        { nivel: 2, icone: planilha, texto: "Borderô.xlsx" },
        { nivel: 1, icone: pasta, texto: "… uma pasta para cada carga com anexos", apagado: true },
      ];

  return (
    <div className="overflow-hidden rounded-3xl border border-zinc-200/80 bg-white/70 shadow-sm shadow-zinc-900/[0.03] backdrop-blur-xl">
      <div className="p-6 sm:p-8">
        <p className="text-xs font-semibold tracking-wider text-emerald-600 uppercase">Como funciona</p>
        <h2 className="mt-1 text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
          Você escolhe, o robô busca.
        </h2>
        <p className="mt-1.5 max-w-xl text-sm text-zinc-500">
          Ele entra no dnways, abre cada carga do período e baixa tudo da coluna Ações. No fim, você recebe um .zip
          organizado.
        </p>

        {/* fluxo animado: reflete o que está escolhido no formulário */}
        <div className="mt-6 flex flex-col sm:mt-8 sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(1.5rem,4rem)_minmax(0,1fr)_minmax(1.5rem,4rem)_minmax(0,1fr)] sm:items-start sm:gap-3">
          <No
            atraso="0s"
            icone={
              <AnimatePresence mode="popLayout" initial={false}>
                {fundo ? (
                  <motion.span
                    key={fundo}
                    initial={{ scale: 0.4, opacity: 0, rotate: -20 }}
                    animate={{ scale: 1, opacity: 1, rotate: 0 }}
                    exit={{ scale: 0.4, opacity: 0 }}
                    transition={{ type: "spring", stiffness: 450, damping: 20 }}
                  >
                    <AvatarFundo nome={fundo} tamanho="md" />
                  </motion.span>
                ) : (
                  <motion.span key="vazio" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <Landmark className="size-6 text-zinc-400" aria-hidden />
                  </motion.span>
                )}
              </AnimatePresence>
            }
            titulo={
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={curto ?? "-"}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.15 }}
                  className={`line-clamp-2 ${curto ? "" : "text-zinc-400"}`}
                  title={fundo ?? undefined}
                >
                  {curto ?? "Escolha o fundo"}
                </motion.span>
              </AnimatePresence>
            }
            texto={periodo || "e a data de aquisição"}
          />
          <Conector atraso="0s" />
          <No
            atraso="-1.6s"
            destaque
            icone={<Bot className="size-6 text-emerald-600" aria-hidden />}
            titulo="Robô no dnways"
            texto={amostra ? "uma busca por data" : <>Cargas › ⋮ › Anexos</>}
          />
          <Conector atraso="1.3s" />
          <No
            atraso="-3.2s"
            icone={<FileArchive className="size-6 text-amber-500" aria-hidden />}
            titulo="Um .zip organizado"
            texto={amostra ? "uma pasta por data" : "uma pasta por carga"}
          />
        </div>
      </div>

      {/* prévia do .zip com os nomes de verdade */}
      <div className="border-t border-zinc-200/70 bg-zinc-50/70 px-6 py-5 sm:px-8">
        <p className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">Prévia do que vem no .zip</p>
        <motion.ul
          key={amostra ? "amostra" : "datas"}
          initial="oculto"
          animate="visivel"
          transition={{ staggerChildren: 0.07, delayChildren: 0.2 }}
          className="mt-3 space-y-1 font-mono text-xs text-zinc-600"
        >
          <motion.li variants={linha} className="flex items-center gap-2">
            <FileArchive className="size-3.5 shrink-0 text-amber-500" aria-hidden />
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={nomeZip}
                initial={{ opacity: 0, filter: "blur(3px)" }}
                animate={{ opacity: 1, filter: "blur(0px)" }}
                exit={{ opacity: 0, filter: "blur(3px)" }}
                transition={{ duration: 0.2 }}
                className="truncate font-medium text-zinc-800"
              >
                {nomeZip}
              </motion.span>
            </AnimatePresence>
          </motion.li>
          {linhasZip.map((l) => (
            <motion.li
              key={l.texto}
              variants={linha}
              className={`flex items-center gap-2 ${recuo[l.nivel]} ${l.apagado ? "text-zinc-400" : ""}`}
            >
              {l.icone}
              <span className="truncate">{l.texto}</span>
            </motion.li>
          ))}
        </motion.ul>

        <div className="mt-5 grid gap-2 sm:grid-cols-3">
          {[
            {
              icone: <Keyboard className="size-4" aria-hidden />,
              texto: (
                <>
                  <kbd className="rounded border border-zinc-200 bg-white px-1 font-sans text-[10px]">{ehMac ? "⌘" : "Ctrl"}</kbd> +{" "}
                  <kbd className="rounded border border-zinc-200 bg-white px-1 font-sans text-[10px]">Enter</kbd> busca de qualquer lugar
                </>
              ),
            },
            { icone: <Star className="size-4" aria-hidden />, texto: "Marque ★ nos fundos que você usa sempre" },
            { icone: <Bell className="size-4" aria-hidden />, texto: "Pode trocar de aba: o título mostra o progresso" },
          ].map((d, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 + i * 0.08 }}
              className="flex items-start gap-2 rounded-xl bg-white/80 p-2.5 text-xs text-zinc-600 ring-1 ring-zinc-200/70"
            >
              <span className="mt-px text-emerald-600">{d.icone}</span>
              <span>{d.texto}</span>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
