"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, Download, LoaderCircle, Search } from "lucide-react";
import { FundoCombobox, type Carteira } from "@/components/FundoCombobox";
import { SeletorData, type ModoData } from "@/components/SeletorData";
import { PainelExecucao } from "@/components/PainelExecucao";
import { Historico, type ItemHistorico } from "@/components/Historico";
import { useArmazenado } from "@/hooks/useArmazenado";
import { useExecucao, type ParametrosExecucao } from "@/hooks/useExecucao";
import { abreviarFundo, baixarBlob, hojeISO, nomeDiaSemana, periodoTexto, tamanho } from "@/lib/formatos";
import { indoParaLogin, irParaLogin } from "@/lib/sessao-cliente";

type Preferencias = { autoBaixar: boolean; notificar: boolean };
type CacheCarteiras = { quando: number; lista: Carteira[] } | null;

const TITULO = "Anexos das cessões";

export function Painel() {
  const { estado, iniciar, cancelar, limpar } = useExecucao();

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

  const fundoRef = useRef<HTMLInputElement>(null);
  const resultadoRef = useRef<HTMLDivElement>(null);

  const carteiras = cache?.lista ?? (atualizando || !erroCarteiras ? null : []);
  const carteira = carteiras?.find((c) => c.id === carteiraId) ?? null;
  const rodando = estado.status === "rodando" || estado.status === "zipando";

  /* ---------- lista de fundos: mostra o cache na hora, atualiza em segundo plano ---------- */
  const atualizarCarteiras = useCallback(
    async (forcar = false) => {
      setAtualizando(true);
      setErroCarteiras(null);
      try {
        const r = await fetch(`/api/carteiras${forcar ? "?atualizar=1" : ""}`, { cache: "no-store" });
        if (r.status === 401) return irParaLogin();
        const j = await r.json();
        if (!r.ok) throw new Error(j.erro || "Falha ao carregar os fundos.");
        setCache({ quando: Date.now(), lista: j.carteiras });
      } catch (e) {
        setErroCarteiras(e instanceof Error ? e.message : "Falha ao carregar os fundos.");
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
    if (rodando) document.title = total ? `(${feitas}/${total}) Baixando · ${TITULO}` : `Consultando... · ${TITULO}`;
    else if (estado.status === "pronto" && document.hidden) document.title = `✓ Pronto · ${TITULO}`;
    else if (estado.status === "erro" && document.hidden) document.title = `⚠ Erro · ${TITULO}`;
    else document.title = TITULO;
  }, [estado.cargas, estado.status, rodando]);

  useEffect(() => {
    const voltar = () => {
      if (!document.hidden && !rodando) document.title = TITULO;
    };
    document.addEventListener("visibilitychange", voltar);
    return () => document.removeEventListener("visibilitychange", voltar);
  }, [rodando]);

  /* ---------- executar ---------- */
  const podeRodar = !!carteira && !!dataInicial && !!dataFim && dataFim >= dataInicial && !rodando;
  const motivo = !carteira ? "Escolha um fundo" : !dataInicial ? "Escolha a data" : dataFim < dataInicial ? "A data final é anterior à inicial" : null;

  const executar = useCallback(
    async (override?: Partial<ParametrosExecucao>) => {
      const params: ParametrosExecucao = {
        carteiraId: override?.carteiraId ?? carteiraId,
        carteiraNome: override?.carteiraNome ?? carteira?.nome ?? "",
        dataInicial: override?.dataInicial ?? dataInicial,
        dataFim: override?.dataFim ?? dataFim,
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
        const n = new Notification(`${abreviarFundo(params.carteiraNome)} · ${periodoTexto(params.dataInicial, params.dataFim)}`, {
          body: corpo,
          tag: "dnways-anexos",
        });
        n.onclick = () => {
          window.focus();
          n.close();
        };
      }
    },
    [carteiraId, carteira, dataInicial, dataFim, rodando, iniciar, prefs, setHistorico, setRecentes],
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
    mudarDatas(i.dataInicial, i.dataFim);
    setModo(i.dataInicial === i.dataFim ? "dia" : "periodo");
  }

  function repetirHistorico(i: ItemHistorico) {
    usarHistorico(i);
    void executar({ carteiraId: i.carteiraId, carteiraNome: i.carteiraNome, dataInicial: i.dataInicial, dataFim: i.dataFim });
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
  }

  const ehMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[400px_minmax(0,1fr)]">
      <div className="flex flex-col gap-4 lg:sticky lg:top-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void executar();
          }}
          className="flex flex-col gap-5 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm"
          aria-label="Nova consulta"
        >
          <FundoCombobox
            inputRef={fundoRef}
            carteiras={carteiras}
            atualizando={atualizando}
            erro={erroCarteiras && cache ? `Não consegui atualizar a lista (${erroCarteiras}). Mostrando a última salva.` : erroCarteiras}
            valor={carteiraId}
            onChange={setCarteiraId}
            favoritos={favoritos}
            onFavorito={(id) => setFavoritos((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]))}
            recentes={recentes}
            onAtualizar={() => atualizarCarteiras(true)}
            desabilitado={rodando}
          />

          <SeletorData
            hoje={hoje}
            modo={modo}
            onModo={setModo}
            dataInicial={dataInicial}
            dataFim={dataFim}
            onChange={mudarDatas}
            desabilitado={rodando}
          />

          <div className="flex flex-col gap-2 border-t border-zinc-100 pt-4">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm text-zinc-700">
              <input
                type="checkbox"
                checked={prefs.autoBaixar}
                onChange={(e) => setPrefs((p) => ({ ...p, autoBaixar: e.target.checked }))}
                className="size-4 rounded border-zinc-300 accent-emerald-600"
              />
              <Download className="size-4 text-zinc-400" aria-hidden />
              Baixar o .zip automaticamente ao terminar
            </label>
            <label className="flex cursor-pointer items-center gap-2.5 text-sm text-zinc-700">
              <input
                type="checkbox"
                checked={prefs.notificar}
                onChange={(e) => void alternarNotificacao(e.target.checked)}
                className="size-4 rounded border-zinc-300 accent-emerald-600"
              />
              <Bell className="size-4 text-zinc-400" aria-hidden />
              Avisar quando terminar (se eu sair da aba)
            </label>
            {avisoNotificacao && <p className="pl-6 text-xs text-amber-700">{avisoNotificacao}</p>}
          </div>

          <div>
            <button
              type="submit"
              disabled={!podeRodar}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500 disabled:shadow-none"
            >
              {rodando ? (
                <>
                  <LoaderCircle className="size-4 animate-spin" aria-hidden />
                  Executando...
                </>
              ) : (
                <>
                  <Search className="size-4" aria-hidden />
                  Buscar anexos
                </>
              )}
            </button>
            <p className="mt-2 text-center text-xs text-zinc-500">
              {rodando ? (
                "Pode trocar de aba; o progresso aparece no título."
              ) : motivo ? (
                motivo
              ) : (
                <>
                  {abreviarFundo(carteira!.nome)} ·{" "}
                  {dataInicial === dataFim ? (
                    <>
                      {nomeDiaSemana(dataInicial).split("-")[0]}, {periodoTexto(dataInicial, dataFim)}
                    </>
                  ) : (
                    periodoTexto(dataInicial, dataFim)
                  )}
                  <span className="ml-1.5 hidden text-zinc-400 sm:inline">
                    <kbd className="rounded border border-zinc-200 bg-zinc-50 px-1 font-sans">{ehMac ? "⌘" : "Ctrl"}</kbd>
                    +<kbd className="rounded border border-zinc-200 bg-zinc-50 px-1 font-sans">Enter</kbd>
                  </span>
                </>
              )}
            </p>
          </div>
        </form>

        <Historico
          itens={historico}
          agora={agora}
          desabilitado={rodando}
          onUsar={usarHistorico}
          onRepetir={repetirHistorico}
          onLimpar={() => setHistorico([])}
        />
      </div>

      <div ref={resultadoRef} className="min-w-0 scroll-mt-4">
        <PainelExecucao
          estado={estado}
          agora={agora}
          autoBaixou={autoBaixou}
          onCancelar={cancelar}
          onBaixarZip={() => estado.zip && baixarBlob(estado.zip.blob, estado.zip.nome)}
          onNova={novaConsulta}
          onRepetir={() => estado.params && void executar(estado.params)}
          onSugestao={sugestao}
        />
      </div>
    </div>
  );
}
