"use client";

import { useMemo, useState } from "react";
import {
  Ban,
  Check,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  CircleX,
  Clock,
  Download,
  File,
  FileArchive,
  FileImage,
  FileSpreadsheet,
  FileText,
  Folder,
  LoaderCircle,
  Paperclip,
  RotateCcw,
  Search,
  TriangleAlert,
  X,
} from "lucide-react";
import type { CargaEstado, Execucao, StatusCargaTela } from "@/hooks/useExecucao";
import type { Fase } from "@/lib/protocolo";
import { abreviarFundo, br, brCurto, diaUtilAnterior, duracao, extensao, fimDoMes, inicioDoMes, periodoTexto, tamanho } from "@/lib/formatos";

type Props = {
  estado: Execucao;
  agora: number;
  autoBaixou: boolean;
  onCancelar: () => void;
  onBaixarZip: () => void;
  onNova: () => void;
  onRepetir: () => void;
  onSugestao: (ini: string, fim: string) => void;
};

/* ------------------------------------------------------------------ */

const ETAPAS: { fase: Fase | "zip"; rotulo: string }[] = [
  { fase: "login", rotulo: "Entrar no dnways" },
  { fase: "abrindo", rotulo: "Abrir Cargas" },
  { fase: "consultando", rotulo: "Consultar" },
  { fase: "baixando", rotulo: "Baixar anexos" },
  { fase: "zip", rotulo: "Montar .zip" },
];

function Etapas({ estado }: { estado: Execucao }) {
  const atual =
    estado.status === "zipando" || estado.status === "pronto"
      ? 4
      : Math.max(0, ETAPAS.findIndex((e) => e.fase === estado.fase));
  const terminou = estado.status === "pronto";
  const falhou = estado.status === "erro" || estado.status === "cancelado";
  const semZip = terminou && !estado.zip;

  return (
    <ol className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs" aria-label="Etapas">
      {ETAPAS.map((e, i) => {
        if (e.fase === "zip" && semZip) return null;
        const feito = terminou ? true : i < atual;
        const ativo = !terminou && !falhou && i === atual;
        const erro = falhou && i === atual;
        return (
          <li key={e.fase} className="flex shrink-0 items-center gap-1.5">
            {i > 0 && <span className={`h-px w-4 sm:w-6 ${feito || ativo ? "bg-emerald-300" : "bg-zinc-200"}`} />}
            <span
              aria-current={ativo ? "step" : undefined}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium ${
                erro
                  ? "bg-red-50 text-red-700"
                  : ativo
                    ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200"
                    : feito
                      ? "text-emerald-700"
                      : "text-zinc-400"
              }`}
            >
              {erro ? (
                <X className="size-3.5" aria-hidden />
              ) : ativo ? (
                <LoaderCircle className="size-3.5 animate-spin" aria-hidden />
              ) : feito ? (
                <Check className="size-3.5" aria-hidden />
              ) : (
                <span className="grid size-3.5 place-items-center rounded-full border border-current text-[9px]">
                  {i + 1}
                </span>
              )}
              {e.rotulo}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/* ------------------------------------------------------------------ */

function IconeArquivo({ nome }: { nome: string }) {
  const ext = extensao(nome);
  const cls = "size-4 shrink-0";
  if (ext === "pdf") return <FileText className={`${cls} text-red-500`} aria-hidden />;
  if (["xlsx", "xls", "csv", "xlsm"].includes(ext)) return <FileSpreadsheet className={`${cls} text-emerald-600`} aria-hidden />;
  if (["zip", "rar", "7z"].includes(ext)) return <FileArchive className={`${cls} text-amber-600`} aria-hidden />;
  if (["png", "jpg", "jpeg", "gif", "webp"].includes(ext)) return <FileImage className={`${cls} text-sky-600`} aria-hidden />;
  if (["rem", "ret", "txt"].includes(ext)) return <FileText className={`${cls} text-zinc-500`} aria-hidden />;
  return <File className={`${cls} text-zinc-400`} aria-hidden />;
}

const STATUS: Record<StatusCargaTela, { rotulo: (c: CargaEstado) => string; badge: string; icone: React.ReactNode }> = {
  pendente: {
    rotulo: () => "Na fila",
    badge: "bg-zinc-100 text-zinc-500",
    icone: <CircleDashed className="size-5 text-zinc-300" aria-hidden />,
  },
  baixando: {
    rotulo: (c) => (c.arquivos.length ? `Baixando · ${c.arquivos.length}` : "Abrindo anexos"),
    badge: "bg-emerald-50 text-emerald-700",
    icone: <LoaderCircle className="size-5 animate-spin text-emerald-600" aria-hidden />,
  },
  ok: {
    rotulo: (c) => `${c.anexos} anexo${c.anexos === 1 ? "" : "s"}`,
    badge: "bg-emerald-50 text-emerald-700",
    icone: <CircleCheck className="size-5 text-emerald-600" aria-hidden />,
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
    badge: "bg-red-50 text-red-700",
    icone: <CircleX className="size-5 text-red-500" aria-hidden />,
  },
  "nao-processada": {
    rotulo: () => "Não processada",
    badge: "bg-amber-50 text-amber-700",
    icone: <Clock className="size-5 text-amber-500" aria-hidden />,
  },
};

function CargaItem({ carga, abrirPadrao }: { carga: CargaEstado; abrirPadrao: boolean }) {
  const [abertoManual, setAbertoManual] = useState<boolean | null>(null);
  const aberto = abertoManual ?? (carga.status === "baixando" || abrirPadrao);
  const st = STATUS[carga.status];
  const temArquivos = carga.arquivos.length > 0;
  const meta = [
    `#${carga.idHeader}`,
    carga.layout,
    carga.dataGravacao && `gravada ${carga.dataGravacao}`,
    carga.nominal && `R$ ${carga.nominal}`,
  ].filter(Boolean);

  return (
    <li className={`${carga.status === "baixando" ? "bg-emerald-50/40" : ""}`}>
      <button
        type="button"
        onClick={() => temArquivos && setAbertoManual(!aberto)}
        aria-expanded={temArquivos ? aberto : undefined}
        className={`flex w-full items-center gap-3 px-4 py-3 text-left sm:px-5 ${temArquivos ? "hover:bg-zinc-50" : "cursor-default"}`}
      >
        <span className="shrink-0">{st.icone}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-zinc-900">
            {carga.arquivoCarga || `Carga ${carga.idHeader}`}
          </span>
          <span className="block truncate text-xs text-zinc-500">{meta.join(" · ")}</span>
          {carga.erro && <span className="mt-0.5 block text-xs text-red-600">{carga.erro}</span>}
        </span>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium tabular-nums ${st.badge}`}>
          {st.rotulo(carga)}
        </span>
        <ChevronRight
          className={`size-4 shrink-0 text-zinc-400 transition ${aberto ? "rotate-90" : ""} ${temArquivos ? "" : "invisible"}`}
          aria-hidden
        />
      </button>
      {aberto && temArquivos && (
        <ul className="mb-2 ml-12 mr-4 overflow-hidden rounded-lg border border-zinc-100 bg-white sm:mr-5">
          {carga.arquivos.map((a) => (
            <li key={a.caminho} className="flex items-center gap-2.5 border-b border-zinc-100 px-3 py-2 last:border-0">
              <IconeArquivo nome={a.nome} />
              <span className="min-w-0 flex-1 truncate text-sm text-zinc-800" title={a.nome}>
                {a.caminho.slice(a.caminho.lastIndexOf("/") + 1)}
              </span>
              <span className="shrink-0 text-xs tabular-nums text-zinc-400">{tamanho(a.tamanho)}</span>
              <a
                href={a.url}
                download={a.caminho.slice(a.caminho.lastIndexOf("/") + 1)}
                className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
                title="Baixar só este arquivo"
              >
                <Download className="size-3.5" aria-hidden />
                <span className="hidden sm:inline">Baixar</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

type Filtro = "todas" | "com" | "sem" | "falhas";

function ListaCargas({ cargas }: { cargas: CargaEstado[] }) {
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const contagem = useMemo(
    () => ({
      todas: cargas.length,
      com: cargas.filter((c) => c.arquivos.length > 0 || (c.temAnexos && ["pendente", "baixando"].includes(c.status))).length,
      sem: cargas.filter((c) => ["vazia", "sem-opcao"].includes(c.status) || !c.temAnexos).length,
      falhas: cargas.filter((c) => ["falhou", "nao-processada"].includes(c.status)).length,
    }),
    [cargas],
  );
  const visiveis = cargas.filter((c) => {
    if (filtro === "com") return c.arquivos.length > 0 || (c.temAnexos && ["pendente", "baixando"].includes(c.status));
    if (filtro === "sem") return ["vazia", "sem-opcao"].includes(c.status) || !c.temAnexos;
    if (filtro === "falhas") return ["falhou", "nao-processada"].includes(c.status);
    return true;
  });
  // Com poucas cargas com arquivos, já mostra os arquivos abertos.
  const poucas = cargas.filter((c) => c.arquivos.length > 0).length <= 3;
  const filtros: { id: Filtro; rotulo: string }[] = [
    { id: "todas", rotulo: "Todas" },
    { id: "com", rotulo: "Com anexos" },
    { id: "sem", rotulo: "Sem anexos" },
    ...(contagem.falhas ? [{ id: "falhas" as const, rotulo: "Falhas" }] : []),
  ];

  return (
    <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm" aria-label="Cargas">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 px-4 py-3 sm:px-5">
        <h2 className="text-sm font-semibold text-zinc-900">Cargas encontradas</h2>
        <div className="flex flex-wrap gap-1" role="tablist" aria-label="Filtrar cargas">
          {filtros.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filtro === f.id}
              onClick={() => setFiltro(f.id)}
              className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                filtro === f.id ? "bg-zinc-900 text-white" : "text-zinc-600 hover:bg-zinc-100"
              }`}
            >
              {f.rotulo} <span className="tabular-nums opacity-60">{contagem[f.id]}</span>
            </button>
          ))}
        </div>
      </div>
      {visiveis.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-zinc-500">Nenhuma carga neste filtro.</p>
      ) : (
        <ul className="max-h-[560px] divide-y divide-zinc-100 overflow-auto">
          {visiveis.map((c) => (
            <CargaItem key={c.indice} carga={c} abrirPadrao={poucas} />
          ))}
        </ul>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */

function Estatistica({ rotulo, valor, detalhe }: { rotulo: string; valor: string; detalhe?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-zinc-500">{rotulo}</dt>
      <dd className="mt-0.5 truncate text-lg font-semibold tabular-nums text-zinc-900">
        {valor}
        {detalhe && <span className="ml-1 text-xs font-normal text-zinc-400">{detalhe}</span>}
      </dd>
    </div>
  );
}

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

function Banner({
  tom,
  icone,
  titulo,
  children,
  acoes,
}: {
  tom: "sucesso" | "neutro" | "aviso" | "erro";
  icone: React.ReactNode;
  titulo: string;
  children?: React.ReactNode;
  acoes?: React.ReactNode;
}) {
  const cores = {
    sucesso: "border-emerald-200 bg-emerald-50",
    neutro: "border-zinc-200 bg-zinc-50",
    aviso: "border-amber-200 bg-amber-50",
    erro: "border-red-200 bg-red-50",
  }[tom];
  return (
    <div className={`rounded-lg border p-4 ${cores}`} role={tom === "erro" ? "alert" : "status"}>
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

const botaoPrimario =
  "inline-flex h-9 items-center gap-2 rounded-lg bg-emerald-600 px-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600";
const botaoSecundario =
  "inline-flex h-9 items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3.5 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50";

function Desfecho({ estado, autoBaixou, onBaixarZip, onNova, onRepetir, onSugestao }: Omit<Props, "agora" | "onCancelar">) {
  const { status, resumo, zip, params, erro } = estado;
  if (!params) return null;
  const nTotal = estado.cargas?.length ?? 0;
  const faltaram = resumo ? resumo.cargas - resumo.processadas : 0;
  const botaoZip = zip && (
    <button type="button" onClick={onBaixarZip} className={botaoPrimario}>
      <Download className="size-4" aria-hidden />
      Baixar .zip <span className="font-normal opacity-80">({tamanho(zip.blob.size)})</span>
    </button>
  );
  const nova = (
    <button type="button" onClick={onNova} className={botaoSecundario}>
      <Search className="size-4" aria-hidden />
      Nova consulta
    </button>
  );

  if (status === "cancelado") {
    return (
      <Banner tom="aviso" icone={<TriangleAlert className="size-5 text-amber-600" />} titulo="Execução cancelada">
        {estado.arquivos > 0 ? `${estado.arquivos} arquivo(s) chegaram antes do cancelamento.` : "Nenhum arquivo foi baixado."}
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={onRepetir} className={botaoPrimario}>
            <RotateCcw className="size-4" aria-hidden />
            Rodar de novo
          </button>
          {nova}
        </div>
      </Banner>
    );
  }

  if (status === "erro") {
    return (
      <Banner
        tom="erro"
        icone={<CircleAlert className="size-5 text-red-600" />}
        titulo="Não deu para terminar"
        acoes={
          <>
            <button type="button" onClick={onRepetir} className={botaoPrimario}>
              <RotateCcw className="size-4" aria-hidden />
              Tentar de novo
            </button>
            {botaoZip}
          </>
        }
      >
        {erro}
        {zip && ` O .zip tem os ${estado.arquivos} arquivo(s) que chegaram até a falha.`}
      </Banner>
    );
  }

  if (status !== "pronto") return null;

  if (nTotal === 0) {
    const dia = params.dataInicial === params.dataFim;
    const anterior = diaUtilAnterior(params.dataInicial);
    return (
      <Banner
        tom="neutro"
        icone={<Search className="size-5 text-zinc-400" />}
        titulo={`Nenhuma carga em ${periodoTexto(params.dataInicial, params.dataFim)}`}
        acoes={
          <>
            {dia && (
              <button type="button" onClick={() => onSugestao(anterior, anterior)} className={botaoSecundario}>
                Tentar {brCurto(anterior)} (dia útil anterior)
              </button>
            )}
            <button
              type="button"
              onClick={() => onSugestao(inicioDoMes(params.dataInicial), dia ? fimDoMes(params.dataInicial) : params.dataFim)}
              className={botaoSecundario}
            >
              Buscar no mês inteiro
            </button>
          </>
        }
      >
        O dnways não tem cargas de {abreviarFundo(params.carteiraNome)} nesse período (tipo de arquivo: Todos).
      </Banner>
    );
  }

  if (estado.arquivos === 0) {
    return (
      <Banner tom="neutro" icone={<Paperclip className="size-5 text-zinc-400" />} titulo="Nenhum anexo para baixar" acoes={nova}>
        {nTotal} carga(s) encontrada(s), mas nenhuma tem arquivos na coluna Ações.
      </Banner>
    );
  }

  const comArquivos = estado.cargas?.filter((c) => c.arquivos.length > 0).length ?? 0;
  return (
    <Banner
      tom={faltaram > 0 ? "aviso" : "sucesso"}
      icone={
        faltaram > 0 ? <TriangleAlert className="size-5 text-amber-600" /> : <CircleCheck className="size-5 text-emerald-600" />
      }
      titulo={`${estado.arquivos} arquivo${estado.arquivos === 1 ? " baixado" : "s baixados"}`}
      acoes={
        <>
          {botaoZip}
          {nova}
        </>
      }
    >
      {comArquivos === nTotal
        ? `De ${nTotal} carga${nTotal === 1 ? "" : "s"}`
        : `De ${comArquivos} das ${nTotal} cargas encontradas`}{" "}
      · {tamanho(estado.bytes)} · {resumo ? duracao(resumo.segundos) : ""}
      {autoBaixou && " · o .zip já foi baixado"}
      {faltaram > 0 && (
        <p className="mt-1 text-amber-800">
          Faltaram {faltaram} carga(s) por causa do tempo limite do servidor. Rode de novo com um período menor.
        </p>
      )}
    </Banner>
  );
}

/* ------------------------------------------------------------------ */

function EstadoInicial() {
  const passos = [
    { n: 1, titulo: "Escolha o fundo", texto: "Busque pelo nome. Marque ★ nos que você usa sempre." },
    { n: 2, titulo: "Escolha a data de aquisição", texto: "Vai em Data inicial e Data fim. Use “Período” para vários dias." },
    { n: 3, titulo: "Buscar anexos", texto: "O robô consulta as cargas e baixa tudo da coluna Ações de cada uma." },
  ];
  return (
    <div className="rounded-xl border border-dashed border-zinc-300 bg-white/60 p-6 sm:p-8">
      <h2 className="text-base font-semibold text-zinc-900">Como funciona</h2>
      <ol className="mt-4 grid gap-4 sm:grid-cols-3">
        {passos.map((p) => (
          <li key={p.n} className="flex gap-3 sm:flex-col sm:gap-2">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-emerald-600 text-sm font-semibold text-white">
              {p.n}
            </span>
            <div>
              <p className="text-sm font-medium text-zinc-900">{p.titulo}</p>
              <p className="mt-0.5 text-sm text-zinc-500">{p.texto}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-6 rounded-lg bg-zinc-50 p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">O que vem no .zip</p>
        <div className="mt-2 space-y-1 font-mono text-xs text-zinc-600">
          <p className="flex items-center gap-1.5">
            <FileArchive className="size-3.5 text-amber-600" aria-hidden /> Anexos - MJC FIDC - 2026-12-15.zip
          </p>
          <p className="flex items-center gap-1.5 pl-4">
            <Folder className="size-3.5 text-zinc-400" aria-hidden /> 2026-12-15 - Carga 2422 - CB151202.REM/
          </p>
          <p className="flex items-center gap-1.5 pl-8">
            <FileText className="size-3.5 text-red-500" aria-hidden /> Contrato de cessão.pdf
          </p>
          <p className="flex items-center gap-1.5 pl-8">
            <FileSpreadsheet className="size-3.5 text-emerald-600" aria-hidden /> Borderô.xlsx
          </p>
        </div>
        <p className="mt-3 text-xs text-zinc-500">Uma pasta por carga. Cada arquivo também pode ser baixado separado.</p>
      </div>
    </div>
  );
}

function LogTecnico({ estado, abertoPadrao }: { estado: Execucao; abertoPadrao: boolean }) {
  const [aberto, setAberto] = useState<boolean | null>(null);
  const mostrar = aberto ?? abertoPadrao;
  if (estado.logs.length === 0) return null;
  const avisos = estado.logs.filter((l) => l.nivel !== "info").length;
  return (
    <section className="rounded-xl border border-zinc-200 bg-white shadow-sm">
      <button
        type="button"
        onClick={() => setAberto(!mostrar)}
        aria-expanded={mostrar}
        className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-medium text-zinc-700 hover:bg-zinc-50 sm:px-5"
      >
        <ChevronRight className={`size-4 text-zinc-400 transition ${mostrar ? "rotate-90" : ""}`} aria-hidden />
        Log técnico
        <span className="text-xs font-normal text-zinc-400">{estado.logs.length} linhas</span>
        {avisos > 0 && (
          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
            {avisos} aviso{avisos > 1 ? "s" : ""}
          </span>
        )}
      </button>
      {mostrar && (
        <div className="max-h-64 overflow-auto border-t border-zinc-100 bg-zinc-950 px-4 py-3 font-mono text-xs leading-relaxed sm:px-5">
          {estado.logs.map((l, i) => (
            <div
              key={i}
              className={l.nivel === "erro" ? "text-red-400" : l.nivel === "aviso" ? "text-amber-300" : "text-zinc-300"}
            >
              <span className="select-none text-zinc-600">{l.hora} </span>
              {l.mensagem}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */

export function PainelExecucao(props: Props) {
  const { estado, agora, onCancelar } = props;
  if (estado.status === "ocioso" || !estado.params) return <EstadoInicial />;

  const rodando = estado.status === "rodando" || estado.status === "zipando";
  const cargas = estado.cargas;
  const total = cargas?.length ?? 0;
  const concluidas = cargas?.filter((c) => !["pendente", "baixando", "nao-processada"].includes(c.status)).length ?? 0;
  const segundos = Math.max(0, ((estado.fimEm ?? agora) - (estado.inicio ?? agora)) / 1000);
  const eta = rodando && estado.fase === "baixando" ? estimativa(cargas, agora) : null;
  const pct = total ? (concluidas / total) * 100 : 0;
  const recebendo = estado.recebendo;

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5" aria-live="polite">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-zinc-900" title={estado.params.carteiraNome}>
              {abreviarFundo(estado.params.carteiraNome)}
            </h2>
            <p className="text-sm text-zinc-500">
              Aquisição em {periodoTexto(estado.params.dataInicial, estado.params.dataFim)}
            </p>
          </div>
          {rodando && (
            <button
              type="button"
              onClick={onCancelar}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-zinc-300 px-3 text-sm text-zinc-700 hover:border-red-300 hover:bg-red-50 hover:text-red-700"
            >
              <X className="size-4" aria-hidden />
              Cancelar
            </button>
          )}
        </div>

        <div className="mt-4">
          <Etapas estado={estado} />
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-zinc-100 pt-4 sm:grid-cols-4">
          <Estatistica rotulo="Cargas" valor={cargas ? `${concluidas}/${total}` : "—"} />
          <Estatistica rotulo="Arquivos" valor={String(estado.arquivos)} />
          <Estatistica rotulo="Tamanho" valor={estado.bytes ? tamanho(estado.bytes) : "—"} />
          <Estatistica
            rotulo="Tempo"
            valor={duracao(segundos)}
            detalhe={eta !== null && eta > 3 ? `≈ ${duracao(eta)} restantes` : undefined}
          />
        </dl>

        {rodando && (
          <div className="mt-4">
            <div
              className="h-1.5 overflow-hidden rounded-full bg-zinc-100"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={cargas ? Math.round(pct) : undefined}
            >
              {cargas ? (
                <div className="h-full rounded-full bg-emerald-500 transition-all duration-500" style={{ width: `${Math.max(pct, 3)}%` }} />
              ) : (
                <div className="h-full w-1/3 animate-[deslizar_1.2s_ease-in-out_infinite] rounded-full bg-emerald-400" />
              )}
            </div>
            <p className="mt-2 truncate text-xs text-zinc-500">
              {estado.status === "zipando"
                ? "Montando o .zip no seu navegador..."
                : recebendo
                  ? `Recebendo ${recebendo.nome} (${Math.round((recebendo.recebidos / Math.max(recebendo.tamanho, 1)) * 100)}% de ${tamanho(recebendo.tamanho)})`
                  : estado.fase === "login"
                    ? "Abrindo o navegador e entrando no dnways..."
                    : estado.fase === "abrindo"
                      ? "Abrindo Importação e Monitor de Cessões › Cargas..."
                      : estado.fase === "consultando"
                        ? `Consultando cargas de ${br(estado.params.dataInicial)}${estado.params.dataFim !== estado.params.dataInicial ? ` a ${br(estado.params.dataFim)}` : ""}...`
                        : (() => {
                            const atual = cargas?.find((c) => c.status === "baixando");
                            return atual
                              ? `Carga ${atual.indice} de ${total}: ${atual.arquivoCarga || atual.idHeader}`
                              : "Baixando anexos...";
                          })()}
            </p>
          </div>
        )}

        {!rodando && (
          <div className="mt-4">
            <Desfecho {...props} />
          </div>
        )}
      </section>

      {cargas && cargas.length > 0 && <ListaCargas cargas={cargas} />}

      <LogTecnico estado={estado} abertoPadrao={estado.status === "erro"} />
    </div>
  );
}
