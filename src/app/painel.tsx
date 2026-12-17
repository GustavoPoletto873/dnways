"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { ArrowRight, Bell, Check, Download, LoaderCircle, Sparkles } from "lucide-react";
import { FundoCombobox, type Carteira } from "@/components/FundoCombobox";
import { SeletorData, type ModoData } from "@/components/SeletorData";
import { PainelExecucao } from "@/components/PainelExecucao";
import { Historico, quandoTexto, type ItemHistorico } from "@/components/Historico";
import { CampoAmostra, type AmostraCarregada } from "@/components/CampoAmostra";
import { Cabecalho } from "@/components/Cabecalho";
import { Interruptor } from "@/components/ui/Interruptor";
import { ProvedorAvisos, useAvisos } from "@/components/ui/Avisos";
import { useArmazenado } from "@/hooks/useArmazenado";
import { progressoAmostra, useExecucao, type ParametrosExecucao } from "@/hooks/useExecucao";
import { carteiraDaAmostra } from "@/lib/amostra";
import { abreviarFundo, baixarBlob, hojeISO, nomeDiaSemana, periodoTexto, tamanho } from "@/lib/formatos";
import { indoParaLogin, irParaLogin } from "@/lib/sessao-cliente";

type Preferencias = { autoBaixar: boolean; notificar: boolean };
type CacheCarteiras = { quando: number; lista: Carteira[] } | null;

const TITULO = "Anexos das cessões";

export function Painel() {
  return (
    <MotionConfig reducedMotion="user">
      <ProvedorAvisos>
        <PainelInterno />
      </ProvedorAvisos>
    </MotionConfig>
  );
}

/* ---------- passo numerado do formulário, com a linha que se preenche ---------- */

function Passo({
  n,
  feito,
  atual,
  rodando,
  ultimo,
  children,
}: {
  n: number;
  feito: boolean;
  atual: boolean;
  rodando?: boolean;
  ultimo?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-[28px_minmax(0,1fr)] gap-x-3">
      <div className="flex flex-col items-center">
        <span className="relative grid size-7 shrink-0 place-items-center">
          {atual && !feito && (
            <span aria-hidden className="absolute -inset-1 animate-pulse rounded-full bg-emerald-400/20" />
          )}
          <AnimatePresence mode="popLayout" initial={false}>
            {rodando ? (
              <motion.span
                key="r"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0 }}
                className="grid size-7 place-items-center rounded-full bg-emerald-500 text-white shadow-md shadow-emerald-500/30"
              >
                <LoaderCircle className="size-4 animate-spin" aria-hidden />
              </motion.span>
            ) : feito ? (
              <motion.span
                key="f"
                initial={{ scale: 0, rotate: -45 }}
                animate={{ scale: 1, rotate: 0 }}
                exit={{ scale: 0 }}
                transition={{ type: "spring", stiffness: 600, damping: 18 }}
                className="grid size-7 place-items-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-500/30"
              >
                <Check className="size-4" strokeWidth={3} aria-hidden />
              </motion.span>
            ) : (
              <motion.span
                key="n"
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.6, opacity: 0 }}
                className={`relative grid size-7 place-items-center rounded-full bg-white text-xs font-semibold ring-1 transition-colors ${
                  atual ? "text-emerald-700 ring-2 ring-emerald-500" : "text-zinc-400 ring-zinc-200"
                }`}
              >
                {n}
              </motion.span>
            )}
          </AnimatePresence>
        </span>
        {!ultimo && (
          <span aria-hidden className="my-1.5 w-0.5 flex-1 overflow-hidden rounded-full bg-zinc-200/80">
            <motion.span
              className="block size-full origin-top bg-gradient-to-b from-emerald-500 to-teal-500"
              initial={false}
              animate={{ scaleY: feito ? 1 : 0 }}
              transition={{ type: "spring", stiffness: 120, damping: 22 }}
            />
          </span>
        )}
      </div>
      <div className={`min-w-0 pt-0.5 ${ultimo ? "" : "pb-6"}`}>{children}</div>
    </div>
  );
}

/* ---------- botão principal ---------- */

function BotaoBuscar({ podeRodar, rodando, pct, rotulo }: { podeRodar: boolean; rodando: boolean; pct: number | null; rotulo: string }) {
  const chave = rodando ? `r-${rotulo}` : podeRodar ? "ok" : "off";
  return (
    <motion.button
      type="submit"
      disabled={!podeRodar}
      whileHover={podeRodar ? { y: -1 } : undefined}
      whileTap={podeRodar ? { scale: 0.98, y: 0 } : undefined}
      transition={{ type: "spring", stiffness: 500, damping: 30 }}
      className={`group relative flex h-13 w-full items-center justify-center overflow-hidden rounded-2xl text-[15px] font-semibold transition-[background-color,box-shadow,color] duration-300 focus-visible:ring-4 focus-visible:ring-emerald-500/30 focus-visible:outline-none ${
        rodando
          ? "cursor-progress bg-emerald-800 text-white shadow-lg shadow-emerald-900/20"
          : podeRodar
            ? "bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-500 text-white shadow-lg shadow-emerald-600/30 hover:shadow-xl hover:shadow-emerald-600/40"
            : "cursor-not-allowed bg-zinc-100 text-zinc-400"
      }`}
    >
      {/* preenchimento listrado com o progresso */}
      <AnimatePresence>
        {rodando && (
          <motion.span
            aria-hidden
            className="listras animate-listras absolute inset-y-0 left-0 bg-gradient-to-r from-emerald-600 to-teal-500"
            initial={{ width: "0%" }}
            animate={{ width: `${pct === null ? 100 : Math.max(pct, 4)}%`, opacity: pct === null ? 0.55 : 1 }}
            exit={{ opacity: 0 }}
            transition={{ type: "spring", stiffness: 60, damping: 20 }}
          />
        )}
      </AnimatePresence>
      {/* brilho que atravessa no hover */}
      {podeRodar && (
        <span
          aria-hidden
          className="absolute inset-y-0 left-0 w-1/4 -translate-x-full bg-gradient-to-r from-transparent via-white/45 to-transparent group-hover:animate-brilho"
        />
      )}
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={chave}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.2 }}
          className="relative flex items-center gap-2"
        >
          {rodando ? (
            <>
              <LoaderCircle className="size-4 animate-spin" aria-hidden />
              {rotulo}
            </>
          ) : (
            <>
              <Sparkles className={`size-4 transition-transform duration-300 ${podeRodar ? "group-hover:rotate-12 group-hover:scale-110" : ""}`} aria-hidden />
              Buscar anexos
              {podeRodar && <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />}
            </>
          )}
        </motion.span>
      </AnimatePresence>
    </motion.button>
  );
}

/* ---------- painel ---------- */

function PainelInterno() {
  const { estado, iniciar, cancelar, limpar } = useExecucao();
  const avisar = useAvisos();

  // Preferências e memória do navegador
  const [cache, setCache] = useArmazenado<CacheCarteiras>("dnways:carteiras", null);
  const [carteiraId, setCarteiraId] = useArmazenado("dnways:fundo", "");
  const [modo, setModo] = useArmazenado<ModoData>("dnways:modo", "dia");
  const [favoritos, setFavoritos] = useArmazenado<string[]>("dnways:favoritos", []);
  const [recentes, setRecentes] = useArmazenado<string[]>("dnways:recentes", []);
  const [historico, setHistorico] = useArmazenado<ItemHistorico[]>("dnways:historico", []);
  const [prefs, setPrefs] = useArmazenado<Preferencias>("dnways:prefs", { autoBaixar: true, notificar: false });

  const [hoje, setHoje] = useState("");
  const [dataInicial, setDataInicial] = useState("");
  const [dataFim, setDataFim] = useState("");
  const [atualizando, setAtualizando] = useState(false);
  const [erroCarteiras, setErroCarteiras] = useState<string | null>(null);
  const [agora, setAgora] = useState(0); // definido no navegador, depois de montar
  const [autoBaixou, setAutoBaixou] = useState(false);
  const [avisoNotificacao, setAvisoNotificacao] = useState<string | null>(null);
  const [ehMac, setEhMac] = useState(false);
  // A planilha não é guardada: ao recarregar a página, carrega de novo.
  const [amostra, setAmostra] = useState<AmostraCarregada | null>(null);

  const fundoRef = useRef<HTMLInputElement>(null);
  const resultadoRef = useRef<HTMLDivElement>(null);

  const carteiras = useMemo(
    () => cache?.lista ?? (atualizando || !erroCarteiras ? null : []),
    [cache, atualizando, erroCarteiras],
  );
  const carteira = carteiras?.find((c) => c.id === carteiraId) ?? null;
  const rodando = estado.status === "rodando" || estado.status === "zipando";
  const modoAmostra = modo === "amostra";
  const datasAmostra = useMemo(() => [...(amostra?.selecionadas ?? [])].sort(), [amostra]);
  const fundoAmostra = amostra?.fundo;
  const sugerida = useMemo(
    () => (fundoAmostra && carteiras?.length ? carteiraDaAmostra(fundoAmostra, carteiras) : null),
    [fundoAmostra, carteiras],
  );

  /* ---------- lista de fundos: mostra o cache na hora, atualiza em segundo plano ---------- */
  const atualizarCarteiras = useCallback(
    async (forcar = false): Promise<number | null> => {
      setAtualizando(true);
      setErroCarteiras(null);
      try {
        const r = await fetch(`/api/carteiras${forcar ? "?atualizar=1" : ""}`, { cache: "no-store" });
        if (r.status === 401) {
          irParaLogin();
          return null;
        }
        const j = await r.json();
        if (!r.ok) throw new Error(j.erro || "Falha ao carregar os fundos.");
        setCache({ quando: Date.now(), lista: j.carteiras });
        return j.carteiras.length as number;
      } catch (e) {
        setErroCarteiras(e instanceof Error ? e.message : "Falha ao carregar os fundos.");
        return null;
      } finally {
        setAtualizando(false);
      }
    },
    [setCache],
  );

  useEffect(() => {
    const h = hojeISO();
    /* eslint-disable react-hooks/set-state-in-effect */
    setHoje(h);
    setDataInicial((d) => d || h);
    setDataFim((d) => d || h);
    setEhMac(/Mac|iPhone|iPad/.test(navigator.platform));
    /* eslint-enable react-hooks/set-state-in-effect */
    void atualizarCarteiras();
  }, [atualizarCarteiras]);

  /* ---------- relógio: 1 s rodando, 30 s parado (tempos relativos) ---------- */
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAgora(Date.now());
    const id = setInterval(() => setAgora(Date.now()), rodando ? 1000 : 30_000);
    return () => clearInterval(id);
  }, [rodando]);

  /* ---------- não deixar fechar a aba no meio ---------- */
  useEffect(() => {
    if (!rodando) return;
    const aviso = (e: BeforeUnloadEvent) => {
      if (!indoParaLogin()) e.preventDefault();
    };
    window.addEventListener("beforeunload", aviso);
    return () => window.removeEventListener("beforeunload", aviso);
  }, [rodando]);

  /* ---------- título da aba mostra o progresso ---------- */
  useEffect(() => {
    const total = estado.cargas?.length ?? 0;
    const feitas = estado.cargas?.filter((c) => !["pendente", "baixando"].includes(c.status)).length ?? 0;
    const n = estado.consultas?.length ?? 0;
    if (rodando && n) document.title = `(${(estado.consultaAtual ?? n - 1) + 1}/${n} datas) Baixando · ${TITULO}`;
    else if (rodando) document.title = total ? `(${feitas}/${total}) Baixando · ${TITULO}` : `Consultando... · ${TITULO}`;
    else if (estado.status === "pronto" && document.hidden) document.title = `✓ Pronto · ${TITULO}`;
    else if (estado.status === "erro" && document.hidden) document.title = `⚠ Erro · ${TITULO}`;
    else document.title = TITULO;
  }, [estado.cargas, estado.status, estado.consultas, estado.consultaAtual, rodando]);

  useEffect(() => {
    const voltar = () => {
      if (!document.hidden && !rodando) document.title = TITULO;
    };
    document.addEventListener("visibilitychange", voltar);
    return () => document.removeEventListener("visibilitychange", voltar);
  }, [rodando]);

  /* ---------- executar ---------- */
  const datasOk = modoAmostra ? datasAmostra.length > 0 : !!dataInicial && !!dataFim && dataFim >= dataInicial;
  const podeRodar = !!carteira && datasOk && !rodando;
  const motivo = !carteira
    ? "Escolha um fundo para começar"
    : modoAmostra
      ? !amostra
        ? "Carregue a planilha da amostra"
        : datasAmostra.length === 0
          ? "Marque pelo menos uma data"
          : null
      : !dataInicial
        ? "Escolha a data"
        : dataFim < dataInicial
          ? "A data final é anterior à inicial"
          : null;

  const executar = useCallback(
    async (override?: Partial<ParametrosExecucao>) => {
      // Sem override vale o formulário; com override (histórico, repetir, sugestão) vale o que veio nele.
      const datas = override ? override.datas : modoAmostra ? datasAmostra : undefined;
      const params: ParametrosExecucao = {
        carteiraId: override?.carteiraId ?? carteiraId,
        carteiraNome: override?.carteiraNome ?? carteira?.nome ?? "",
        dataInicial: datas?.length ? datas[0] : (override?.dataInicial ?? dataInicial),
        dataFim: datas?.length ? datas[datas.length - 1] : (override?.dataFim ?? dataFim),
        ...(datas?.length ? { datas, amostra: override?.amostra ?? amostra?.arquivo } : {}),
      };
      if (!params.carteiraId || !params.dataInicial || !params.dataFim || rodando) return;

      setAutoBaixou(false);
      setRecentes((r) => [params.carteiraId, ...r.filter((x) => x !== params.carteiraId)].slice(0, 8));
      if (window.matchMedia("(max-width: 1023px)").matches) {
        setTimeout(() => resultadoRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
      }

      const r = await iniciar(params);
      if (indoParaLogin()) return; // sessão expirou: a página já está indo para o login

      setHistorico((h) =>
        [
          {
            id: `${Date.now()}`,
            ...params,
            quando: Date.now(),
            status: r.status === "pronto" ? "pronto" : r.status === "cancelado" ? "cancelado" : "erro",
            cargas: r.resumo?.cargas ?? 0,
            arquivos: r.arquivos,
            bytes: r.bytes,
          } satisfies ItemHistorico,
          ...h,
        ].slice(0, 8),
      );

      if (r.zip && r.status === "pronto" && prefs.autoBaixar) {
        baixarBlob(r.zip.blob, r.zip.nome);
        setAutoBaixou(true);
        avisar(`O .zip foi baixado (${tamanho(r.zip.blob.size)})`, "sucesso");
      }

      if (prefs.notificar && document.hidden && "Notification" in window && Notification.permission === "granted") {
        const corpo =
          r.status === "cancelado"
            ? "Execução cancelada."
            : r.status === "erro"
              ? r.erro || "Terminou com erro."
              : r.arquivos
                ? `${r.arquivos} arquivo(s), ${tamanho(r.bytes)}${prefs.autoBaixar ? " · .zip baixado" : ""}`
                : "Nenhum anexo encontrado.";
        const n = new Notification(`${abreviarFundo(params.carteiraNome)} · ${quandoTexto(params)}`, {
          body: corpo,
          tag: "dnways-anexos",
        });
        n.onclick = () => {
          window.focus();
          n.close();
        };
      }
    },
    [carteiraId, carteira, dataInicial, dataFim, modoAmostra, datasAmostra, amostra, rodando, iniciar, prefs, setHistorico, setRecentes, avisar],
  );

  /* ---------- Ctrl/⌘ + Enter executa de qualquer lugar ---------- */
  useEffect(() => {
    const atalho = (e: KeyboardEvent) => {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && podeRodar) {
        e.preventDefault();
        void executar();
      }
    };
    window.addEventListener("keydown", atalho);
    return () => window.removeEventListener("keydown", atalho);
  }, [executar, podeRodar]);

  function mudarDatas(ini: string, fim: string) {
    setDataInicial(ini);
    setDataFim(fim);
  }

  function novaConsulta() {
    limpar();
    setAutoBaixou(false);
    setTimeout(() => fundoRef.current?.focus(), 0);
  }

  function sugestao(ini: string, fim: string) {
    mudarDatas(ini, fim);
    if (ini !== fim) setModo("periodo");
    void executar({ dataInicial: ini, dataFim: fim, carteiraId: estado.params?.carteiraId, carteiraNome: estado.params?.carteiraNome });
  }

  function usarHistorico(i: ItemHistorico) {
    setCarteiraId(i.carteiraId);
    if (i.datas?.length) {
      // Do histórico vêm só as datas (a planilha não fica guardada).
      setModo("amostra");
      setAmostra({ arquivo: i.amostra ?? "Amostra", datas: i.datas.map((data) => ({ data })), selecionadas: i.datas });
      return;
    }
    mudarDatas(i.dataInicial, i.dataFim);
    setModo(i.dataInicial === i.dataFim ? "dia" : "periodo");
  }

  function repetirHistorico(i: ItemHistorico) {
    usarHistorico(i);
    void executar({
      carteiraId: i.carteiraId,
      carteiraNome: i.carteiraNome,
      dataInicial: i.dataInicial,
      dataFim: i.dataFim,
      datas: i.datas,
      amostra: i.amostra,
    });
  }

  /** Planilha nova: se o NOME_FUNDO bate com uma carteira do dnways, já escolhe o fundo. */
  function carregarAmostra(a: AmostraCarregada | null) {
    const nova = !!a && a.arquivo !== amostra?.arquivo;
    setAmostra(a);
    if (!nova || !a.fundo || !carteiras?.length) return;
    const c = carteiraDaAmostra(a.fundo, carteiras);
    if (c && c.id !== carteiraId) {
      setCarteiraId(c.id);
      avisar(`Fundo escolhido pela amostra: ${abreviarFundo(c.nome)}`, "info");
    }
  }

  function alternarFavorito(id: string) {
    const era = favoritos.includes(id);
    setFavoritos((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));
    avisar(era ? "Removido dos favoritos" : "Fixado nos favoritos", "favorito");
  }

  async function alternarNotificacao(ligar: boolean) {
    setAvisoNotificacao(null);
    if (!ligar) return setPrefs((p) => ({ ...p, notificar: false }));
    if (!("Notification" in window)) return setAvisoNotificacao("Este navegador não mostra notificações.");
    const permissao = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
    if (permissao !== "granted") {
      setAvisoNotificacao("O navegador bloqueou as notificações deste site. Libere nas configurações do site.");
      return setPrefs((p) => ({ ...p, notificar: false }));
    }
    setPrefs((p) => ({ ...p, notificar: true }));
    avisar("Vou avisar quando terminar", "info");
  }

  /* ---------- números para o botão e os passos ---------- */
  const total = estado.cargas?.length ?? 0;
  const feitas = estado.cargas?.filter((c) => !["pendente", "baixando"].includes(c.status)).length ?? 0;
  const nDatas = estado.consultas?.length ?? 0;
  const pct =
    estado.status === "zipando" ? 100 : nDatas ? progressoAmostra(estado) * 100 : total ? (feitas / total) * 100 : null;
  const rotuloRodando =
    estado.status === "zipando"
      ? "Montando o .zip…"
      : nDatas
        ? `Data ${(estado.consultaAtual ?? 0) + 1} de ${nDatas}…`
        : total
          ? `Baixando ${feitas} de ${total}…`
          : "Consultando o dnways…";
  const passoAtual = !carteira ? 1 : !datasOk ? 2 : 3;

  const resumo = rodando
    ? "Pode trocar de aba: o progresso aparece no título."
    : motivo ??
      (modoAmostra
        ? `Busca ${datasAmostra.length === 1 ? "na data" : `nas ${datasAmostra.length} datas`} da amostra`
        : dataInicial === dataFim
          ? `Aquisição em ${nomeDiaSemana(dataInicial).split("-")[0]}, ${periodoTexto(dataInicial, dataFim)}`
          : `Aquisição de ${periodoTexto(dataInicial, dataFim)}`);

  return (
    <>
      <Cabecalho estado={estado} />
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="grid items-start gap-6 lg:grid-cols-[420px_minmax(0,1fr)]">
          <motion.div
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ type: "spring", stiffness: 220, damping: 26 }}
            className="flex flex-col gap-4 lg:sticky lg:top-[84px]"
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void executar();
              }}
              className="rounded-3xl border border-zinc-200/80 bg-white/80 p-5 shadow-[0_1px_2px_rgb(0_0_0/0.03),0_12px_32px_-16px_rgb(0_0_0/0.12)] backdrop-blur-xl sm:p-6"
              aria-label="Nova consulta"
            >
              <div className="mb-5">
                <h2 className="text-base font-semibold tracking-tight text-zinc-900">Nova consulta</h2>
                <p className="text-xs text-zinc-500">Três passos e o robô faz o resto.</p>
              </div>

              <Passo n={1} feito={!!carteira} atual={passoAtual === 1}>
                <FundoCombobox
                  inputRef={fundoRef}
                  carteiras={carteiras}
                  atualizando={atualizando}
                  erro={erroCarteiras && cache ? `Não consegui atualizar a lista (${erroCarteiras}). Mostrando a última salva.` : erroCarteiras}
                  valor={carteiraId}
                  onChange={setCarteiraId}
                  favoritos={favoritos}
                  onFavorito={alternarFavorito}
                  recentes={recentes}
                  onAtualizar={async () => {
                    const n = await atualizarCarteiras(true);
                    if (n !== null) avisar(`Lista atualizada · ${n} fundos`, "sucesso");
                  }}
                  desabilitado={rodando}
                />
              </Passo>

              <Passo n={2} feito={!!carteira && datasOk} atual={passoAtual === 2}>
                <SeletorData
                  hoje={hoje}
                  modo={modo}
                  onModo={setModo}
                  dataInicial={dataInicial}
                  dataFim={dataFim}
                  onChange={mudarDatas}
                  desabilitado={rodando}
                  amostra={
                    <CampoAmostra
                      amostra={amostra}
                      onAmostra={carregarAmostra}
                      sugerida={sugerida ? { nome: sugerida.nome, escolhida: sugerida.id === carteiraId } : null}
                      onUsarSugerida={() => sugerida && setCarteiraId(sugerida.id)}
                      desabilitado={rodando}
                    />
                  }
                />
              </Passo>

              <Passo n={3} feito={estado.status === "pronto"} atual={passoAtual === 3} rodando={rodando} ultimo>
                <p className="mb-2 text-sm font-medium text-zinc-800">Buscar</p>
                <div className="-mx-2 mb-3 space-y-0.5">
                  <Interruptor
                    ligado={prefs.autoBaixar}
                    onChange={(v) => setPrefs((p) => ({ ...p, autoBaixar: v }))}
                    rotulo="Baixar o .zip ao terminar"
                    icone={<Download className="size-4" aria-hidden />}
                  />
                  <Interruptor
                    ligado={prefs.notificar}
                    onChange={(v) => void alternarNotificacao(v)}
                    rotulo="Avisar quando terminar"
                    descricao="Se você estiver em outra aba"
                    icone={<Bell className="size-4" aria-hidden />}
                  />
                </div>
                <AnimatePresence>
                  {avisoNotificacao && (
                    <motion.p
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="mb-2 text-xs text-amber-700"
                    >
                      {avisoNotificacao}
                    </motion.p>
                  )}
                </AnimatePresence>

                <BotaoBuscar podeRodar={podeRodar} rodando={rodando} pct={pct} rotulo={rotuloRodando} />

                <div className="mt-2.5 flex min-h-4 items-center justify-center gap-2 text-center text-xs text-zinc-500">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span
                      key={resumo}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.15 }}
                      className="truncate"
                    >
                      {resumo}
                    </motion.span>
                  </AnimatePresence>
                  {!rodando && !motivo && (
                    <span className="hidden shrink-0 items-center gap-0.5 text-zinc-400 sm:flex">
                      <kbd className="rounded-md border border-zinc-200 bg-white px-1 font-sans text-[10px] shadow-sm">{ehMac ? "⌘" : "Ctrl"}</kbd>
                      <kbd className="rounded-md border border-zinc-200 bg-white px-1 font-sans text-[10px] shadow-sm">Enter</kbd>
                    </span>
                  )}
                </div>
              </Passo>
            </form>

            <Historico
              itens={historico}
              agora={agora}
              desabilitado={rodando}
              onUsar={usarHistorico}
              onRepetir={repetirHistorico}
              onLimpar={() => setHistorico([])}
            />
          </motion.div>

          <motion.div
            ref={resultadoRef}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 220, damping: 26, delay: 0.08 }}
            className="min-w-0 scroll-mt-24"
          >
            <PainelExecucao
              estado={estado}
              agora={agora}
              autoBaixou={autoBaixou}
              previa={{ fundo: carteira?.nome ?? null, dataInicial, dataFim, datas: modoAmostra ? datasAmostra : undefined }}
              ehMac={ehMac}
              onCancelar={cancelar}
              onBaixarZip={() => estado.zip && baixarBlob(estado.zip.blob, estado.zip.nome)}
              onNova={novaConsulta}
              onRepetir={() => estado.params && void executar(estado.params)}
              onRepetirDatas={(datas) => estado.params && void executar({ ...estado.params, datas })}
              onSugestao={sugestao}
            />
          </motion.div>
        </div>
      </div>
    </>
  );
}
