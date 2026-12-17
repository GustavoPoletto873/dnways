"use client";

import { memo } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  CalendarDays,
  Check,
  CircleAlert,
  Download,
  FileArchive,
  Globe,
  HardDrive,
  Layers,
  LoaderCircle,
  Minus,
  Paperclip,
  Pause,
  RotateCcw,
  Search,
  SearchX,
  Timer,
  TriangleAlert,
  X,
} from "lucide-react";
import { progressoAmostra, type CargaEstado, type ConsultaData, type Execucao, type StatusConsulta } from "@/hooks/useExecucao";
import type { Fase } from "@/lib/protocolo";
import {
  abreviarFundo,
  br,
  brCurto,
  diaUtilAnterior,
  duracao,
  fimDoMes,
  inicioDoMes,
  periodoTexto,
  tamanho,
} from "@/lib/formatos";
import { AnelProgresso, type TomAnel } from "@/components/ui/AnelProgresso";
import { AvatarFundo } from "@/components/ui/AvatarFundo";
import { Confete } from "@/components/ui/Confete";
import { NumeroAnimado } from "@/components/ui/NumeroAnimado";
import { EstadoInicial } from "@/components/execucao/EstadoInicial";
import { IconeArquivo } from "@/components/execucao/IconeArquivo";
import { ListaCargas } from "@/components/execucao/ListaCargas";
import { LogTecnico } from "@/components/execucao/LogTecnico";

type Props = {
  estado: Execucao;
  agora: number;
  autoBaixou: boolean;
  previa: { fundo: string | null; dataInicial: string; dataFim: string; datas?: string[] };
  ehMac: boolean;
  onCancelar: () => void;
  onBaixarZip: () => void;
  onNova: () => void;
  onRepetir: () => void;
  /** Amostra: roda de novo só estas datas. */
  onRepetirDatas: (datas: string[]) => void;
  onSugestao: (ini: string, fim: string) => void;
};

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

const mola = { type: "spring", stiffness: 380, damping: 30 } as const;

const botaoPrimario =
  "inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 text-sm font-semibold text-white shadow-lg shadow-emerald-600/25 transition hover:shadow-emerald-600/40 hover:brightness-110 focus-visible:ring-4 focus-visible:ring-emerald-500/30 focus-visible:outline-none";
const botaoSecundario =
  "inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-sm font-medium text-zinc-700 ring-1 ring-zinc-200 transition hover:bg-zinc-50 hover:ring-zinc-300 focus-visible:ring-4 focus-visible:ring-emerald-500/30 focus-visible:outline-none";

/* ------------------------------------------------------------------ */
/* Etapas                                                              */
/* ------------------------------------------------------------------ */

const ETAPAS: { fase: Fase | "zip"; rotulo: string }[] = [
  { fase: "login", rotulo: "Entrar no dnways" },
  { fase: "abrindo", rotulo: "Abrir Cargas" },
  { fase: "consultando", rotulo: "Consultar" },
  { fase: "baixando", rotulo: "Baixar anexos" },
  { fase: "zip", rotulo: "Montar .zip" },
];

type EstadoMarcador = "feito" | "ativo" | "erro" | "pendente";

function Marcador({ estado, n }: { estado: EstadoMarcador; n: number }) {
  return (
    <span className="relative grid size-6 shrink-0 place-items-center">
      <AnimatePresence mode="popLayout" initial={false}>
        {estado === "feito" ? (
          <motion.span
            key="feito"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0 }}
            transition={{ type: "spring", stiffness: 600, damping: 18 }}
            className="grid size-6 place-items-center rounded-full bg-emerald-500 text-white shadow-sm shadow-emerald-500/40"
          >
            <Check className="size-3.5" strokeWidth={3} aria-hidden />
          </motion.span>
        ) : estado === "ativo" ? (
          <motion.span
            key="ativo"
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.5, opacity: 0 }}
            className="relative grid size-6 place-items-center rounded-full bg-white ring-2 ring-emerald-500"
          >
            <span aria-hidden className="absolute inset-0 animate-ping rounded-full bg-emerald-400/40" />
            <span className="size-2 rounded-full bg-emerald-500" />
          </motion.span>
        ) : estado === "erro" ? (
          <motion.span
            key="erro"
            initial={{ scale: 0, rotate: -90 }}
            animate={{ scale: 1, rotate: 0 }}
            exit={{ scale: 0 }}
            className="grid size-6 place-items-center rounded-full bg-rose-500 text-white"
          >
            <X className="size-3.5" strokeWidth={3} aria-hidden />
          </motion.span>
        ) : (
          <motion.span
            key="pendente"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="grid size-6 place-items-center rounded-full bg-white text-[11px] font-medium text-zinc-400 ring-1 ring-zinc-200"
          >
            {n}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

function Etapas({ estado }: { estado: Execucao }) {
  const atual =
    estado.status === "zipando" || estado.status === "pronto"
      ? 4
      : Math.max(0, ETAPAS.findIndex((e) => e.fase === estado.fase));
  const terminou = estado.status === "pronto";
  const falhou = estado.status === "erro" || estado.status === "cancelado";
  const lista = ETAPAS.filter((e) => !(e.fase === "zip" && terminou && !estado.zip));

  return (
    <ol className="min-w-0 flex-1 space-y-2.5" aria-label="Etapas">
      {lista.map((e, i) => {
        const idx = ETAPAS.indexOf(e);
        const feito = terminou || idx < atual;
        const ativo = !terminou && !falhou && idx === atual;
        const erro = falhou && idx === atual;
        const m: EstadoMarcador = erro ? "erro" : feito ? "feito" : ativo ? "ativo" : "pendente";
        return (
          <li key={e.fase} className="relative flex items-center gap-3" aria-current={ativo ? "step" : undefined}>
            {i < lista.length - 1 && (
              <span aria-hidden className="absolute top-6 left-[11px] h-2.5 w-0.5 overflow-hidden rounded-full bg-zinc-200">
                <motion.span
                  className="block size-full origin-top bg-emerald-500"
                  initial={false}
                  animate={{ scaleY: feito ? 1 : 0 }}
                  transition={{ duration: 0.35, ease: "easeOut" }}
                />
              </span>
            )}
            <Marcador estado={m} n={i + 1} />
            <span
              className={`truncate text-sm transition-colors duration-300 ${
                ativo ? "font-semibold text-zinc-900" : erro ? "font-medium text-rose-700" : feito ? "text-zinc-600" : "text-zinc-400"
              }`}
            >
              {e.rotulo}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/* ------------------------------------------------------------------ */
/* Centro do anel                                                      */
/* ------------------------------------------------------------------ */

function ChecagemDesenhada({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <motion.path
        d="M5 12.5l4.5 4.5L19 7.5"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.5, delay: 0.25, ease: "easeOut" }}
      />
    </svg>
  );
}

function CentroAnel({ estado, concluidas, total }: { estado: Execucao; concluidas: number; total: number }) {
  const { status, fase } = estado;
  let chave = "";
  let conteudo: React.ReactNode = null;

  if (status === "rodando" && estado.consultas) {
    const n = estado.consultas.length;
    const feitas = estado.consultas.filter((c) => c.status !== "pendente" && c.status !== "rodando").length;
    chave = "datas";
    conteudo = (
      <>
        <span className="text-3xl leading-none font-semibold tracking-tight text-zinc-900">
          <NumeroAnimado valor={feitas} />
          <span className="text-lg font-medium text-zinc-400">/{n}</span>
        </span>
        <span className="mt-1 text-[11px] font-medium tracking-wider text-zinc-400 uppercase">datas</span>
      </>
    );
  } else if (status === "rodando" && fase === "baixando" && total > 0) {
    chave = "contagem";
    conteudo = (
      <>
        <span className="text-3xl leading-none font-semibold tracking-tight text-zinc-900">
          <NumeroAnimado valor={concluidas} />
          <span className="text-lg font-medium text-zinc-400">/{total}</span>
        </span>
        <span className="mt-1 text-[11px] font-medium tracking-wider text-zinc-400 uppercase">cargas</span>
      </>
    );
  } else if (status === "rodando") {
    chave = `fase-${fase}`;
    const Icone = fase === "consultando" ? Search : Globe;
    conteudo = (
      <>
        <motion.span animate={{ scale: [1, 1.12, 1] }} transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}>
          <Icone className="size-8 text-emerald-600" aria-hidden />
        </motion.span>
        <span className="mt-1.5 text-[11px] font-medium tracking-wider text-zinc-400 uppercase">
          {fase === "consultando" ? "consultando" : fase === "abrindo" ? "abrindo" : "entrando"}
        </span>
      </>
    );
  } else if (status === "zipando") {
    chave = "zip";
    conteudo = (
      <>
        <motion.span animate={{ y: [0, -4, 0], rotate: [0, -6, 6, 0] }} transition={{ duration: 1, repeat: Infinity }}>
          <FileArchive className="size-8 text-amber-500" aria-hidden />
        </motion.span>
        <span className="mt-1.5 text-[11px] font-medium tracking-wider text-zinc-400 uppercase">zipando</span>
      </>
    );
  } else if (status === "pronto" && estado.arquivos > 0) {
    chave = "ok";
    conteudo = <ChecagemDesenhada className="size-14 text-emerald-600" />;
  } else if (status === "pronto") {
    chave = "vazio";
    conteudo = total === 0 ? <SearchX className="size-9 text-zinc-400" aria-hidden /> : <Paperclip className="size-9 text-zinc-400" aria-hidden />;
  } else if (status === "erro") {
    chave = "erro";
    conteudo = <X className="size-10 text-rose-500" strokeWidth={2.5} aria-hidden />;
  } else if (status === "cancelado") {
    chave = "cancelado";
    conteudo = <Pause className="size-9 text-amber-500" aria-hidden />;
  }

  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.div
        key={chave}
        initial={{ opacity: 0, scale: 0.6 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.6 }}
        transition={{ type: "spring", stiffness: 400, damping: 24 }}
        className="flex flex-col items-center"
      >
        {conteudo}
      </motion.div>
    </AnimatePresence>
  );
}

/* ------------------------------------------------------------------ */
/* Datas da amostra                                                    */
/* ------------------------------------------------------------------ */

const ESTILO_CONSULTA: Record<StatusConsulta, string> = {
  pendente: "bg-white text-zinc-400 ring-zinc-200",
  rodando: "bg-emerald-50 text-emerald-800 ring-emerald-400",
  ok: "bg-emerald-600 text-white ring-emerald-600",
  vazia: "bg-zinc-100 text-zinc-500 ring-zinc-200",
  erro: "bg-rose-50 text-rose-700 ring-rose-300",
  cancelada: "bg-white text-zinc-400 ring-zinc-200 line-through",
};

function dicaConsulta(c: ConsultaData) {
  switch (c.status) {
    case "pendente":
      return "Na fila";
    case "rodando":
      return "Buscando agora";
    case "ok":
      return `${plural(c.arquivos, "arquivo", "arquivos")} de ${plural(c.cargas, "carga", "cargas")}`;
    case "vazia":
      return c.cargas ? `${plural(c.cargas, "carga", "cargas")} sem anexos` : "Nenhuma carga no dnways";
    case "erro":
      return c.erro ?? "Falhou";
    case "cancelada":
      return "Cancelada";
  }
}

function DatasDaBusca({ consultas }: { consultas: ConsultaData[] }) {
  const feitas = consultas.filter((c) => c.status !== "pendente" && c.status !== "rodando").length;
  return (
    <div className="mt-6">
      <p className="mb-2 flex items-center justify-between text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
        <span>Datas da amostra</span>
        <span className="font-medium tracking-normal normal-case tabular-nums">
          {feitas} de {consultas.length}
        </span>
      </p>
      <ul className="flex flex-wrap gap-1.5" aria-label="Datas da amostra">
        {consultas.map((c, i) => (
          <motion.li
            key={c.data}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: "spring", stiffness: 500, damping: 28, delay: Math.min(i, 24) * 0.02 }}
            title={`${br(c.data)}: ${dicaConsulta(c)}`}
            className={`relative flex h-7 items-center gap-1.5 rounded-full pr-2 pl-1.5 text-xs font-medium tabular-nums ring-1 transition-colors duration-500 ring-inset ${ESTILO_CONSULTA[c.status]}`}
          >
            {c.status === "rodando" && (
              <span aria-hidden className="absolute -inset-0.5 animate-pulse rounded-full ring-2 ring-emerald-400/40" />
            )}
            <span className="grid size-4 place-items-center">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={c.status}
                  initial={{ scale: 0, rotate: -60 }}
                  animate={{ scale: 1, rotate: 0 }}
                  exit={{ scale: 0 }}
                  transition={{ type: "spring", stiffness: 600, damping: 20 }}
                  className="grid place-items-center"
                >
                  {c.status === "rodando" ? (
                    <LoaderCircle className="size-3.5 animate-spin" aria-hidden />
                  ) : c.status === "ok" ? (
                    <Check className="size-3.5" strokeWidth={3} aria-hidden />
                  ) : c.status === "vazia" ? (
                    <Minus className="size-3.5" aria-hidden />
                  ) : c.status === "erro" ? (
                    <X className="size-3.5" strokeWidth={3} aria-hidden />
                  ) : c.status === "cancelada" ? (
                    <Pause className="size-3" aria-hidden />
                  ) : (
                    <span className="size-1.5 rounded-full bg-current opacity-60" />
                  )}
                </motion.span>
              </AnimatePresence>
            </span>
            {br(c.data)}
            {c.status === "ok" && (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 600, damping: 16 }}
                className="rounded-full bg-white/25 px-1.5 text-[10px]"
              >
                {c.arquivos}
              </motion.span>
            )}
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Atividade ao vivo                                                   */
/* ------------------------------------------------------------------ */

const ArquivosRecentes = memo(function ArquivosRecentes({ cargas }: { cargas: CargaEstado[] | null }) {
  const recentes = (cargas ?? []).flatMap((c) => c.arquivos).slice(-3).reverse();
  if (recentes.length === 0) return null;
  return (
    <div>
      <p className="mb-1.5 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">Chegaram agora</p>
      <ul className="space-y-1.5">
        <AnimatePresence initial={false} mode="popLayout">
          {recentes.map((a) => (
            <motion.li
              key={a.caminho}
              layout
              initial={{ opacity: 0, x: -24, scale: 0.95 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={mola}
              className="flex items-center gap-2.5 rounded-xl bg-white px-2.5 py-1.5 text-sm ring-1 ring-zinc-100"
            >
              <IconeArquivo nome={a.nome} comFundo />
              <span className="min-w-0 flex-1 truncate text-zinc-700" title={a.nome}>
                {a.caminho.slice(a.caminho.lastIndexOf("/") + 1)}
              </span>
              <span className="text-xs text-zinc-400 tabular-nums">{tamanho(a.tamanho)}</span>
              <Check className="size-4 text-emerald-500" aria-hidden />
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </div>
  );
});

function Atividade({ estado, total }: { estado: Execucao; total: number }) {
  const { recebendo, params, cargas } = estado;
  const atual = cargas?.find((c) => c.status === "baixando");
  const consulta = estado.consultas && estado.consultaAtual !== null ? estado.consultas[estado.consultaAtual] : null;
  let chave: string;
  let texto: string;
  if (estado.status === "zipando") {
    chave = "zip";
    texto = "Montando o .zip no seu navegador…";
  } else if (recebendo) {
    chave = `rec-${recebendo.nome}`;
    texto = `Recebendo ${recebendo.nome}`;
  } else if (estado.fase === "login") {
    chave = "login";
    texto = "Abrindo o navegador e entrando no dnways…";
  } else if (estado.fase === "abrindo") {
    chave = "abrindo";
    texto = "Abrindo Importação e Monitor de Cessões › Cargas…";
  } else if (estado.fase === "consultando" && consulta) {
    chave = `consultando-${consulta.data}`;
    texto = `Consultando cargas com aquisição em ${br(consulta.data)}…`;
  } else if (estado.fase === "consultando" && params) {
    chave = "consultando";
    texto = `Consultando cargas de ${br(params.dataInicial)}${params.dataFim !== params.dataInicial ? ` a ${br(params.dataFim)}` : ""}…`;
  } else if (atual && atual.data) {
    const daData = cargas!.filter((c) => c.data === atual.data);
    chave = `carga-${atual.indice}`;
    texto = `${brCurto(atual.data)} · carga ${daData.indexOf(atual) + 1} de ${daData.length}: ${atual.arquivoCarga || atual.idHeader}`;
  } else if (atual) {
    chave = `carga-${atual.indice}`;
    texto = `Carga ${atual.indice} de ${total}: ${atual.arquivoCarga || atual.idHeader}`;
  } else {
    chave = "baixando";
    texto = "Baixando anexos…";
  }
  const pctArquivo = recebendo ? Math.min(1, recebendo.recebidos / Math.max(recebendo.tamanho, 1)) : null;

  return (
    <motion.div
      key="atividade"
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      className="overflow-hidden"
    >
      <div className="space-y-3 pt-5">
        <div className="rounded-2xl bg-zinc-50 px-4 py-3 ring-1 ring-zinc-100">
          <div className="flex items-center gap-3">
            <span className="relative flex size-2.5 shrink-0">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-70" />
              <span className="relative inline-flex size-2.5 rounded-full bg-emerald-500" />
            </span>
            <div className="relative h-5 min-w-0 flex-1 overflow-hidden">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.p
                  key={chave}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -14 }}
                  transition={{ duration: 0.22 }}
                  className="truncate text-sm text-zinc-700"
                >
                  {texto}
                </motion.p>
              </AnimatePresence>
            </div>
            {pctArquivo !== null && recebendo && (
              <span className="shrink-0 text-xs text-zinc-500 tabular-nums">
                {Math.round(pctArquivo * 100)}% de {tamanho(recebendo.tamanho)}
              </span>
            )}
          </div>
          <AnimatePresence>
            {pctArquivo !== null && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 4 }}
                exit={{ opacity: 0, height: 0 }}
                className="mt-2.5 overflow-hidden rounded-full bg-zinc-200"
              >
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500"
                  animate={{ width: `${pctArquivo * 100}%` }}
                  transition={{ ease: "linear", duration: 0.15 }}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <ArquivosRecentes cargas={cargas} />
      </div>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Desfecho                                                            */
/* ------------------------------------------------------------------ */

function Bloco({
  tom,
  icone,
  titulo,
  children,
  acoes,
}: {
  tom: "neutro" | "aviso" | "erro";
  icone: React.ReactNode;
  titulo: string;
  children?: React.ReactNode;
  acoes?: React.ReactNode;
}) {
  const cores = {
    neutro: "bg-zinc-50 ring-zinc-200/70",
    aviso: "bg-amber-50/70 ring-amber-200/70",
    erro: "bg-rose-50/70 ring-rose-200/70",
  }[tom];
  return (
    <div className={`rounded-2xl p-4 ring-1 ${cores}`} role={tom === "erro" ? "alert" : "status"}>
      <div className="flex gap-3">
        <span className="mt-0.5 shrink-0">{icone}</span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-zinc-900">{titulo}</p>
          {children && <div className="mt-0.5 text-sm text-zinc-600">{children}</div>}
          {acoes && <div className="mt-3 flex flex-wrap gap-2">{acoes}</div>}
        </div>
      </div>
    </div>
  );
}

function Desfecho({ estado, agora, autoBaixou, onBaixarZip, onNova, onRepetir, onRepetirDatas, onSugestao }: Props) {
  const { status, resumo, zip, params, erro, consultas } = estado;
  if (!params) return null;
  const nTotal = estado.cargas?.length ?? 0;
  const faltaram = resumo ? resumo.cargas - resumo.processadas : 0;
  const segundos = ((estado.fimEm ?? agora) - (estado.inicio ?? agora)) / 1000;
  const falharam = consultas?.filter((c) => c.status === "erro") ?? [];
  const semCargas = consultas?.filter((c) => c.status === "vazia" && c.cargas === 0) ?? [];

  // Amostra: o que não deu certo em cada data, com o atalho para rodar só essas de novo.
  const avisoDatas = (mostrarSemCargas: boolean) =>
    consultas && (falharam.length > 0 || (mostrarSemCargas && semCargas.length > 0)) ? (
      <div className="mt-3 space-y-2">
        {falharam.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200/70">
            <TriangleAlert className="size-4 shrink-0 text-amber-600" aria-hidden />
            <span className="min-w-0 flex-1">
              Não deu certo em {plural(falharam.length, "data", "datas")}: {falharam.map((c) => br(c.data)).join(", ")}.
            </span>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => onRepetirDatas(falharam.map((c) => c.data))}
              className="inline-flex items-center gap-1.5 font-semibold text-amber-900 underline underline-offset-2 hover:text-amber-950"
            >
              <RotateCcw className="size-3.5" aria-hidden />
              Tentar de novo {falharam.length === 1 ? "essa data" : "essas datas"}
            </motion.button>
          </div>
        )}
        {mostrarSemCargas && semCargas.length > 0 && (
          <p className="flex items-start gap-1.5 text-xs text-zinc-500">
            <SearchX className="mt-px size-3.5 shrink-0" aria-hidden />
            Sem cargas no dnways em {semCargas.map((c) => br(c.data)).join(", ")}.
          </p>
        )}
      </div>
    ) : null;

  const nova = (
    <motion.button type="button" whileTap={{ scale: 0.96 }} onClick={onNova} className={botaoSecundario}>
      <Search className="size-4" aria-hidden />
      Nova consulta
    </motion.button>
  );
  const botaoZip = zip && (
    <motion.button type="button" whileTap={{ scale: 0.96 }} onClick={onBaixarZip} className={`group ${botaoPrimario}`}>
      <Download className="size-4 transition-transform group-hover:translate-y-0.5" aria-hidden />
      Baixar .zip <span className="font-normal opacity-80">({tamanho(zip.blob.size)})</span>
    </motion.button>
  );

  let conteudo: React.ReactNode;

  if (status === "cancelado") {
    conteudo = (
      <Bloco
        tom="aviso"
        icone={<TriangleAlert className="size-5 text-amber-600" aria-hidden />}
        titulo="Execução cancelada"
        acoes={
          <>
            <motion.button type="button" whileTap={{ scale: 0.96 }} onClick={onRepetir} className={botaoPrimario}>
              <RotateCcw className="size-4" aria-hidden />
              Rodar de novo
            </motion.button>
            {nova}
          </>
        }
      >
        {estado.arquivos > 0 ? `${estado.arquivos} arquivo(s) chegaram antes do cancelamento.` : "Nenhum arquivo foi baixado."}
      </Bloco>
    );
  } else if (status === "erro") {
    conteudo = (
      <Bloco
        tom="erro"
        icone={<CircleAlert className="size-5 text-rose-600" aria-hidden />}
        titulo="Não deu para terminar"
        acoes={
          <>
            <motion.button type="button" whileTap={{ scale: 0.96 }} onClick={onRepetir} className={botaoPrimario}>
              <RotateCcw className="size-4" aria-hidden />
              Tentar de novo
            </motion.button>
            {botaoZip}
          </>
        }
      >
        {erro}
        {zip && ` O .zip tem os ${estado.arquivos} arquivo(s) que chegaram até a falha.`}
      </Bloco>
    );
  } else if (nTotal === 0 && consultas) {
    conteudo = (
      <>
        <Bloco
          tom="neutro"
          icone={<SearchX className="size-5 text-zinc-400" aria-hidden />}
          titulo={falharam.length ? "Nenhuma carga encontrada" : `Nenhuma carga nas ${plural(consultas.length, "data", "datas")} da amostra`}
          acoes={nova}
        >
          O dnways não tem cargas de {abreviarFundo(params.carteiraNome)} com essas datas de aquisição (tipo de arquivo: Todos).
        </Bloco>
        {avisoDatas(false)}
      </>
    );
  } else if (nTotal === 0) {
    const dia = params.dataInicial === params.dataFim;
    const anterior = diaUtilAnterior(params.dataInicial);
    conteudo = (
      <Bloco
        tom="neutro"
        icone={<SearchX className="size-5 text-zinc-400" aria-hidden />}
        titulo={`Nenhuma carga em ${periodoTexto(params.dataInicial, params.dataFim)}`}
        acoes={
          <>
            {dia && (
              <motion.button type="button" whileTap={{ scale: 0.96 }} onClick={() => onSugestao(anterior, anterior)} className={botaoSecundario}>
                Tentar {brCurto(anterior)} (dia útil anterior)
              </motion.button>
            )}
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => onSugestao(inicioDoMes(params.dataInicial), dia ? fimDoMes(params.dataInicial) : params.dataFim)}
              className={botaoSecundario}
            >
              Buscar no mês inteiro
            </motion.button>
          </>
        }
      >
        O dnways não tem cargas de {abreviarFundo(params.carteiraNome)} nesse período (tipo de arquivo: Todos).
      </Bloco>
    );
  } else if (estado.arquivos === 0) {
    conteudo = (
      <>
        <Bloco tom="neutro" icone={<Paperclip className="size-5 text-zinc-400" aria-hidden />} titulo="Nenhum anexo para baixar" acoes={nova}>
          {nTotal} carga(s) encontrada(s), mas nenhuma tem arquivos na coluna Ações.
        </Bloco>
        {avisoDatas(true)}
      </>
    );
  } else {
    const comArquivos = estado.cargas?.filter((c) => c.arquivos.length > 0).length ?? 0;
    const datasComArquivos = consultas?.filter((c) => c.status === "ok").length ?? 0;
    conteudo = (
      <div role="status">
        <p className="text-2xl font-semibold tracking-tight text-zinc-900">
          <NumeroAnimado valor={estado.arquivos} de={0} /> arquivo{estado.arquivos === 1 ? " baixado" : "s baixados"}
        </p>
        <p className="mt-0.5 text-sm text-zinc-500">
          {comArquivos === nTotal ? `De ${nTotal} carga${nTotal === 1 ? "" : "s"}` : `De ${comArquivos} das ${nTotal} cargas encontradas`}
          {consultas && ` em ${plural(datasComArquivos, "data", "datas")}`}
          {" · "}
          {tamanho(estado.bytes)} · {duracao(segundos)}
        </p>
        {faltaram > 0 && (
          <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-sm text-amber-800">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            Faltaram {faltaram} carga(s) por causa do tempo limite do servidor.
            {consultas ? " Rode de novo a data em que isso aconteceu." : " Rode de novo com um período menor."}
          </p>
        )}
        {avisoDatas(true)}
        {zip && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...mola, delay: 0.25 }}
            className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-gradient-to-br from-emerald-50 via-white to-teal-50 p-3 ring-1 ring-emerald-200/60"
          >
            <motion.span
              initial={{ scale: 0, rotate: -30 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 400, damping: 14, delay: 0.35 }}
              className="grid size-11 shrink-0 place-items-center rounded-xl bg-white shadow-sm ring-1 ring-emerald-200"
            >
              <FileArchive className="size-5 text-amber-500" aria-hidden />
            </motion.span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-zinc-900" title={zip.nome}>
                {zip.nome}
              </p>
              <p className="flex items-center gap-1 text-xs text-emerald-700">
                {autoBaixou ? (
                  <>
                    <Check className="size-3.5" strokeWidth={3} aria-hidden /> Já foi baixado para o seu computador
                  </>
                ) : (
                  `${tamanho(zip.blob.size)} · pronto para baixar`
                )}
              </p>
            </div>
            {botaoZip}
          </motion.div>
        )}
        <div className="mt-3">{nova}</div>
      </div>
    );
  }

  return (
    <motion.div
      key="desfecho"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...mola, delay: 0.1 }}
      className="pt-5"
    >
      {conteudo}
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Visão da execução                                                   */
/* ------------------------------------------------------------------ */

function estimativa(cargas: CargaEstado[] | null, agora: number): number | null {
  if (!cargas) return null;
  const feitas = cargas.filter((c) => c.inicio && c.fim && ["ok", "vazia"].includes(c.status));
  if (feitas.length === 0) return null;
  const media = feitas.reduce((s, c) => s + (c.fim! - c.inicio!), 0) / feitas.length;
  const faltam = cargas.filter((c) => c.temAnexos && c.status === "pendente").length;
  const atual = cargas.find((c) => c.status === "baixando");
  const resto = atual?.inicio ? Math.max(0, media - (agora - atual.inicio)) : 0;
  return (faltam * media + resto) / 1000;
}

function estimativaAmostra(consultas: ConsultaData[], agora: number): number | null {
  const feitas = consultas.filter((c) => c.inicio && c.fim && (c.status === "ok" || c.status === "vazia"));
  if (feitas.length === 0) return null;
  const media = feitas.reduce((s, c) => s + (c.fim! - c.inicio!), 0) / feitas.length;
  const pendentes = consultas.filter((c) => c.status === "pendente").length;
  const atual = consultas.find((c) => c.status === "rodando");
  const resto = atual?.inicio ? Math.max(0, media - (agora - atual.inicio)) : 0;
  return (pendentes * media + resto) / 1000;
}

function Ladrilho({ icone, rotulo, children, extra }: { icone: React.ReactNode; rotulo: string; children: React.ReactNode; extra?: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-2xl bg-zinc-50/80 px-3.5 py-3 ring-1 ring-zinc-100">
      <dt className="flex items-center gap-1.5 text-xs text-zinc-500">
        {icone}
        {rotulo}
      </dt>
      <dd className="mt-1 truncate text-lg leading-tight font-semibold text-zinc-900 tabular-nums">{children}</dd>
      {extra}
    </div>
  );
}

function VisaoExecucao(props: Props) {
  const { estado, agora, onCancelar } = props;
  const params = estado.params!;
  const rodando = estado.status === "rodando" || estado.status === "zipando";
  const cargas = estado.cargas;
  const total = cargas?.length ?? 0;
  const concluidas = cargas?.filter((c) => !["pendente", "baixando", "nao-processada"].includes(c.status)).length ?? 0;
  const segundos = Math.max(0, ((estado.fimEm ?? agora) - (estado.inicio ?? agora)) / 1000);
  const consultas = estado.consultas;
  const consultaAtual = consultas && estado.consultaAtual !== null ? consultas[estado.consultaAtual] : null;
  const eta = !rodando
    ? null
    : consultas
      ? estimativaAmostra(consultas, agora)
      : estado.fase === "baixando"
        ? estimativa(cargas, agora)
        : null;
  const sucesso = estado.status === "pronto" && estado.arquivos > 0;

  const valorAnel =
    estado.status === "rodando" && consultas
      ? progressoAmostra(estado)
      : estado.status === "rodando"
      ? estado.fase === "baixando" && total > 0
        ? concluidas / total
        : null
      : estado.status === "zipando" || estado.status === "pronto"
        ? 1
        : total
          ? concluidas / total
          : 1;
  const tomAnel: TomAnel =
    estado.status === "erro"
      ? "erro"
      : estado.status === "cancelado"
        ? "aviso"
        : estado.status === "pronto"
          ? sucesso
            ? "sucesso"
            : "neutro"
          : "progresso";

  return (
    <div className="flex flex-col gap-4">
      <section
        className="relative overflow-hidden rounded-3xl border border-zinc-200/80 bg-white/80 shadow-sm shadow-zinc-900/[0.03] backdrop-blur-xl"
        aria-live="polite"
      >
        {/* barra fina no topo enquanto roda */}
        <AnimatePresence>
          {rodando && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-x-0 top-0 h-1 overflow-hidden bg-emerald-100"
            >
              {valorAnel === null ? (
                <div className="h-full w-1/3 animate-deslizar rounded-full bg-gradient-to-r from-emerald-400 to-teal-500" />
              ) : (
                <motion.div
                  className="h-full bg-gradient-to-r from-emerald-500 to-teal-500"
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.max(valorAnel * 100, 3)}%` }}
                  transition={{ type: "spring", stiffness: 60, damping: 20 }}
                />
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <AvatarFundo nome={params.carteiraNome} tamanho="lg" />
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-lg font-semibold tracking-tight text-zinc-900" title={params.carteiraNome}>
                {abreviarFundo(params.carteiraNome)}
              </h2>
              <p className="flex min-w-0 items-center gap-1.5 text-sm text-zinc-500">
                <CalendarDays className="size-3.5 shrink-0" aria-hidden />
                {consultas ? (
                  <span className="truncate" title={params.amostra}>
                    Amostra · {plural(consultas.length, "data", "datas")} de aquisição
                    {params.amostra && <span className="text-zinc-400"> · {params.amostra}</span>}
                  </span>
                ) : (
                  <>Aquisição em {periodoTexto(params.dataInicial, params.dataFim)}</>
                )}
              </p>
            </div>
            <AnimatePresence>
              {rodando && (
                <motion.button
                  type="button"
                  onClick={onCancelar}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  whileTap={{ scale: 0.94 }}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3 text-sm text-zinc-600 ring-1 ring-zinc-200 transition hover:bg-rose-50 hover:text-rose-700 hover:ring-rose-200"
                >
                  <X className="size-4" aria-hidden />
                  Cancelar
                </motion.button>
              )}
            </AnimatePresence>
          </div>

          <div className="mt-6 flex items-center gap-6 sm:gap-8">
            <div className="relative">
              <AnelProgresso valor={valorAnel} tom={tomAnel}>
                <CentroAnel estado={estado} concluidas={concluidas} total={total} />
              </AnelProgresso>
              {sucesso && <Confete />}
            </div>
            <div className="min-w-0 flex-1">
              <AnimatePresence mode="popLayout" initial={false}>
                {rodando && consultaAtual && (
                  <motion.p
                    key={consultaAtual.data}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="mb-2.5 text-xs font-semibold text-emerald-700"
                  >
                    Data {estado.consultaAtual! + 1} de {consultas!.length} · {br(consultaAtual.data)}
                  </motion.p>
                )}
              </AnimatePresence>
              <Etapas estado={estado} />
            </div>
          </div>

          {consultas && <DatasDaBusca consultas={consultas} />}

          <dl className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Ladrilho icone={<Layers className="size-3.5" aria-hidden />} rotulo="Cargas">
              {cargas ? (
                <>
                  <NumeroAnimado valor={concluidas} />
                  <span className="text-zinc-400">/{total}</span>
                </>
              ) : (
                "—"
              )}
            </Ladrilho>
            <Ladrilho icone={<Paperclip className="size-3.5" aria-hidden />} rotulo="Arquivos">
              <NumeroAnimado valor={estado.arquivos} />
            </Ladrilho>
            <Ladrilho icone={<HardDrive className="size-3.5" aria-hidden />} rotulo="Tamanho">
              {estado.bytes ? <NumeroAnimado valor={estado.bytes} formatar={(n) => tamanho(Math.round(n))} /> : "—"}
            </Ladrilho>
            <Ladrilho
              icone={<Timer className="size-3.5" aria-hidden />}
              rotulo="Tempo"
              extra={
                eta !== null && eta > 3 ? (
                  <span className="mt-0.5 block truncate text-[11px] text-emerald-700">≈ {duracao(eta)} restantes</span>
                ) : null
              }
            >
              {duracao(segundos)}
            </Ladrilho>
          </dl>

          <AnimatePresence mode="wait" initial={false}>
            {rodando ? <Atividade key="atividade" estado={estado} total={total} /> : <Desfecho key="desfecho" {...props} />}
          </AnimatePresence>
        </div>
      </section>

      {cargas && cargas.length > 0 && <ListaCargas cargas={cargas} />}

      <LogTecnico logs={estado.logs} abertoPadrao={estado.status === "erro"} rodando={rodando} />
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function PainelExecucao(props: Props) {
  const { estado, previa, ehMac } = props;
  const ocioso = estado.status === "ocioso" || !estado.params;

  return (
    <AnimatePresence mode="wait" initial={false}>
      {ocioso ? (
        <motion.div
          key="inicial"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12, scale: 0.98 }}
          transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
        >
          <EstadoInicial fundo={previa.fundo} dataInicial={previa.dataInicial} dataFim={previa.dataFim} datas={previa.datas} ehMac={ehMac} />
        </motion.div>
      ) : (
        <motion.div
          key={`execucao-${estado.inicio}`}
          initial={{ opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -12, scale: 0.98 }}
          transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}
        >
          <VisaoExecucao {...props} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
