"use client";

import { useCallback, useReducer, useRef } from "react";
import type { CargaInfo, Fase, MensagemStream, StatusCarga } from "@/lib/protocolo";
import { br, nomeArquivoSeguro } from "@/lib/formatos";
import { irParaLogin } from "@/lib/sessao-cliente";

export type ParametrosExecucao = {
  carteiraId: string;
  carteiraNome: string;
  dataInicial: string;
  dataFim: string;
  /** Amostra: uma consulta para cada data de aquisição (coluna DATA_AQUISICAO da planilha). */
  datas?: string[];
  /** Nome do arquivo da amostra, para o histórico. */
  amostra?: string;
};

export type ArquivoPronto = {
  indice: number;
  caminho: string;
  nome: string;
  tamanho: number;
  url: string;
  blob: Blob;
};

export type StatusCargaTela = "pendente" | "baixando" | StatusCarga;

export type CargaEstado = CargaInfo & {
  status: StatusCargaTela;
  anexos: number;
  erro?: string;
  arquivos: ArquivoPronto[];
  inicio?: number;
  fim?: number;
  /** Data de aquisição da consulta que trouxe a carga (só na amostra). */
  data?: string;
};

export type StatusConsulta = "pendente" | "rodando" | "ok" | "vazia" | "erro" | "cancelada";

/** Uma data da amostra: uma ida ao dnways. */
export type ConsultaData = {
  data: string;
  status: StatusConsulta;
  cargas: number;
  arquivos: number;
  erro?: string;
  inicio?: number;
  fim?: number;
};

export type LinhaLog = { hora: string; mensagem: string; nivel: "info" | "aviso" | "erro" };

export type StatusExecucao = "ocioso" | "rodando" | "zipando" | "pronto" | "erro" | "cancelado";

export type Resumo = { cargas: number; processadas: number; arquivos: number; segundos: number };

export type Execucao = {
  status: StatusExecucao;
  params: ParametrosExecucao | null;
  fase: Fase | null;
  inicio: number | null;
  fimEm: number | null;
  cargas: CargaEstado[] | null;
  logs: LinhaLog[];
  resumo: Resumo | null;
  erro: string | null;
  zip: { blob: Blob; nome: string } | null;
  bytes: number;
  arquivos: number;
  /** Arquivo sendo transferido do servidor agora. */
  recebendo: { nome: string; recebidos: number; tamanho: number } | null;
  /** Só na amostra: uma entrada por data, na ordem em que são consultadas. */
  consultas: ConsultaData[] | null;
  consultaAtual: number | null;
};

const INICIAL: Execucao = {
  status: "ocioso",
  params: null,
  fase: null,
  inicio: null,
  fimEm: null,
  cargas: null,
  logs: [],
  resumo: null,
  erro: null,
  zip: null,
  bytes: 0,
  arquivos: 0,
  recebendo: null,
  consultas: null,
  consultaAtual: null,
};

type Acao =
  | { t: "iniciar"; params: ParametrosExecucao }
  | { t: "msg"; m: MensagemStream }
  | { t: "cargas"; lista: CargaInfo[]; data?: string }
  | { t: "log"; mensagem: string; nivel: LinhaLog["nivel"] }
  | { t: "consulta-inicio"; i: number }
  | { t: "consulta-fim"; i: number; consulta: ConsultaData }
  | { t: "parte"; bytes: number }
  | { t: "arquivo"; arquivo: ArquivoPronto }
  | { t: "zipando" }
  | { t: "zip"; blob: Blob; nome: string }
  | { t: "concluir" }
  | { t: "falha"; mensagem: string }
  | { t: "cancelado" }
  | { t: "limpar" };

function hora() {
  return new Date().toLocaleTimeString("pt-BR");
}

function comLog(s: Execucao, mensagem: string, nivel: LinhaLog["nivel"] = "info"): Execucao {
  return { ...s, logs: [...s.logs, { hora: hora(), mensagem, nivel }] };
}

function atualizarCarga(s: Execucao, indice: number, f: (c: CargaEstado) => CargaEstado): Execucao {
  if (!s.cargas) return s;
  return { ...s, cargas: s.cargas.map((c) => (c.indice === indice ? f(c) : c)) };
}

function somarResumo(a: Resumo | null, b: Resumo): Resumo {
  if (!a) return b;
  return {
    cargas: a.cargas + b.cargas,
    processadas: a.processadas + b.processadas,
    arquivos: a.arquivos + b.arquivos,
    segundos: a.segundos + b.segundos,
  };
}

function reducer(s: Execucao, a: Acao): Execucao {
  switch (a.t) {
    case "iniciar":
      return {
        ...INICIAL,
        status: "rodando",
        params: a.params,
        inicio: Date.now(),
        fase: "login",
        consultas: a.params.datas?.length
          ? a.params.datas.map((data) => ({ data, status: "pendente", cargas: 0, arquivos: 0 }))
          : null,
      };
    case "msg": {
      const m = a.m;
      switch (m.tipo) {
        case "fase":
          return { ...s, fase: m.fase };
        case "log":
          return comLog(s, m.mensagem, m.nivel ?? "info");
        case "carga-inicio":
          return atualizarCarga(s, m.indice, (c) => ({ ...c, status: "baixando", inicio: Date.now() }));
        case "carga-fim":
          return atualizarCarga(s, m.indice, (c) => ({
            ...c,
            status: m.status,
            anexos: m.anexos,
            erro: m.erro,
            fim: Date.now(),
          }));
        case "arquivo-inicio":
          return { ...s, recebendo: { nome: m.nome, recebidos: 0, tamanho: m.tamanho } };
        case "fim":
          return {
            ...s,
            resumo: somarResumo(s.resumo, {
              cargas: m.cargas,
              processadas: m.processadas,
              arquivos: m.arquivos,
              segundos: m.segundos,
            }),
          };
        case "erro":
          return { ...comLog(s, m.mensagem, "erro"), erro: m.mensagem };
        default:
          return s;
      }
    }
    case "cargas":
      // Na amostra cada data traz a sua lista: elas se somam.
      return {
        ...s,
        cargas: [
          ...(s.cargas ?? []),
          ...a.lista.map((c) => ({ ...c, status: "pendente" as const, anexos: 0, arquivos: [], data: a.data })),
        ],
      };
    case "log":
      return comLog(s, a.mensagem, a.nivel);
    case "consulta-inicio": {
      if (!s.consultas) return s;
      const consultas = s.consultas.map((c, j) =>
        j === a.i ? { ...c, status: "rodando" as const, inicio: Date.now() } : c,
      );
      return comLog(
        { ...s, consultas, consultaAtual: a.i, fase: "login", recebendo: null },
        `Data ${a.i + 1} de ${consultas.length}: ${br(consultas[a.i].data)}`,
      );
    }
    case "consulta-fim":
      if (!s.consultas) return s;
      return {
        ...s,
        consultas: s.consultas.map((c, j) => (j === a.i ? { ...c, ...a.consulta, fim: Date.now() } : c)),
      };
    case "parte":
      return s.recebendo ? { ...s, recebendo: { ...s.recebendo, recebidos: s.recebendo.recebidos + a.bytes } } : s;
    case "arquivo": {
      const n = atualizarCarga(s, a.arquivo.indice, (c) => ({ ...c, arquivos: [...c.arquivos, a.arquivo] }));
      return { ...n, recebendo: null, bytes: s.bytes + a.arquivo.tamanho, arquivos: s.arquivos + 1 };
    }
    case "zipando":
      return { ...s, status: "zipando" };
    case "zip":
      return { ...s, zip: { blob: a.blob, nome: a.nome } };
    case "concluir":
      return { ...s, status: s.erro ? "erro" : "pronto", fimEm: Date.now(), recebendo: null, consultaAtual: null };
    case "falha":
      return {
        ...comLog(s, a.mensagem, "erro"),
        status: "erro",
        erro: a.mensagem,
        fimEm: Date.now(),
        recebendo: null,
        consultaAtual: null,
      };
    case "cancelado":
      return {
        ...comLog(s, "Cancelado.", "aviso"),
        status: "cancelado",
        fimEm: Date.now(),
        recebendo: null,
        consultaAtual: null,
        cargas:
          s.cargas?.map((c) =>
            c.status === "pendente" || c.status === "baixando" ? { ...c, status: "nao-processada" } : c,
          ) ?? null,
        consultas:
          s.consultas?.map((c) =>
            c.status === "pendente" || c.status === "rodando" ? { ...c, status: "cancelada" } : c,
          ) ?? null,
      };
    case "limpar":
      return INICIAL;
  }
}

function decodificarBase64(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

class SessaoExpirada extends Error {}

function mensagemDeErro(e: unknown) {
  return e instanceof TypeError
    ? "Não consegui falar com o servidor. Confira a internet e tente de novo."
    : e instanceof Error
      ? e.message
      : String(e);
}

/** Planilha que vai dentro do .zip da amostra: o que foi encontrado em cada data. */
function csvResumo(consultas: ConsultaData[]) {
  const celula = (v: string | number) => {
    const s = String(v);
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const situacao = (c: ConsultaData) =>
    c.status === "ok"
      ? "Anexos baixados"
      : c.status === "vazia"
        ? c.cargas
          ? "Cargas sem anexos"
          : "Nenhuma carga no dnways"
        : c.status === "erro"
          ? `Falhou: ${c.erro ?? ""}`
          : "Não consultada";
  const linhas = [
    ["Data de aquisição", "Cargas encontradas", "Arquivos baixados", "Situação"],
    ...consultas.map((c) => [br(c.data), c.cargas, c.arquivos, situacao(c)]),
  ];
  // BOM para o Excel abrir com acentos; ";" é o separador do Excel em português.
  return "﻿" + linhas.map((l) => l.map(celula).join(";")).join("\r\n") + "\r\n";
}

/**
 * Progresso (0 a 1) de uma busca pela amostra: datas terminadas mais a fração
 * de cargas já baixadas da data atual.
 */
export function progressoAmostra(s: Execucao): number {
  if (!s.consultas?.length) return 0;
  if (s.status === "zipando" || s.status === "pronto") return 1;
  const n = s.consultas.length;
  const feitas = s.consultas.filter((c) => c.status !== "pendente" && c.status !== "rodando").length;
  const atual = s.consultaAtual !== null ? s.consultas[s.consultaAtual] : null;
  let fracao = 0;
  if (atual?.status === "rodando" && s.fase === "baixando") {
    const daData = (s.cargas ?? []).filter((c) => c.data === atual.data);
    if (daData.length) fracao = daData.filter((c) => c.status !== "pendente" && c.status !== "baixando").length / daData.length;
  }
  return Math.min(1, (feitas + fracao) / n);
}

export type ResultadoExecucao = {
  status: StatusExecucao;
  resumo: Resumo | null;
  arquivos: number;
  bytes: number;
  zip: { blob: Blob; nome: string } | null;
  erro: string | null;
  consultas: ConsultaData[] | null;
};

export function useExecucao() {
  const [estado, dispatch] = useReducer(reducer, INICIAL);
  const abortRef = useRef<AbortController | null>(null);
  const urlsRef = useRef<string[]>([]);

  const liberarUrls = () => {
    urlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    urlsRef.current = [];
  };

  const iniciar = useCallback(async (params: ParametrosExecucao): Promise<ResultadoExecucao> => {
    liberarUrls();
    dispatch({ t: "iniciar", params });
    const controller = new AbortController();
    abortRef.current = controller;

    // Amostra: uma consulta por data (cada uma com o seu tempo limite no servidor).
    const amostra = !!params.datas?.length;
    const periodos = amostra
      ? params.datas!.map((d) => ({ ini: d, fim: d }))
      : [{ ini: params.dataInicial, fim: params.dataFim }];
    const consultas: ConsultaData[] = periodos.map((p) => ({ data: p.ini, status: "pendente", cargas: 0, arquivos: 0 }));

    const prontos: ArquivoPronto[] = [];
    let resumo: Resumo | null = null;
    let erro: string | null = null;
    let bytes = 0;
    let deslocamento = 0; // as cargas de cada data continuam a numeração das anteriores

    /** Uma ida ao /api/baixar. Lança SessaoExpirada, AbortError ou erro de rede. */
    const consultar = async (
      p: { ini: string; fim: string },
      contagem: { cargas: number; arquivos: number },
    ): Promise<{ erro: string | null; resumo: Resumo | null }> => {
      const prefixo = amostra ? `Aquisição ${p.ini}/` : "";
      const base = deslocamento;
      const partes = new Map<string, Uint8Array<ArrayBuffer>[]>();
      const meta = new Map<string, { indice: number; nome: string }>();
      let erroAqui: string | null = null;
      let resumoAqui: Resumo | null = null;

      const r = await fetch("/api/baixar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ carteiraId: params.carteiraId, dataInicial: p.ini, dataFim: p.fim }),
        signal: controller.signal,
      });
      if (r.status === 401) {
        irParaLogin();
        throw new SessaoExpirada("Sua sessão expirou. Abrindo a tela de login…");
      }
      if (!r.ok || !r.body) {
        const j = await r.json().catch(() => ({}));
        throw new Error(j.erro || `O servidor respondeu ${r.status}.`);
      }

      const tratar = (m: MensagemStream) => {
        switch (m.tipo) {
          case "ping":
            return;
          case "cargas":
            contagem.cargas = m.lista.length;
            deslocamento += m.lista.length;
            dispatch({
              t: "cargas",
              lista: m.lista.map((c) => ({ ...c, indice: c.indice + base })),
              data: amostra ? p.ini : undefined,
            });
            return;
          case "carga-inicio":
          case "carga-fim":
            dispatch({ t: "msg", m: { ...m, indice: m.indice + base } });
            return;
          case "arquivo-inicio": {
            const caminho = prefixo + m.caminho;
            partes.set(caminho, []);
            meta.set(caminho, { indice: m.indice + base, nome: m.nome });
            dispatch({ t: "msg", m: { ...m, caminho, indice: m.indice + base } });
            return;
          }
          case "arquivo-parte": {
            const bloco = decodificarBase64(m.base64);
            partes.get(prefixo + m.caminho)?.push(bloco);
            dispatch({ t: "parte", bytes: bloco.length });
            return;
          }
          case "arquivo-fim": {
            const caminho = prefixo + m.caminho;
            const blob = new Blob(partes.get(caminho) ?? []);
            const info = meta.get(caminho)!;
            partes.delete(caminho);
            const url = URL.createObjectURL(blob);
            urlsRef.current.push(url);
            const arquivo = { indice: info.indice, caminho, nome: info.nome, tamanho: blob.size, blob, url };
            prontos.push(arquivo);
            bytes += blob.size;
            contagem.arquivos++;
            dispatch({ t: "arquivo", arquivo });
            return;
          }
          case "fim":
            resumoAqui = { cargas: m.cargas, processadas: m.processadas, arquivos: m.arquivos, segundos: m.segundos };
            dispatch({ t: "msg", m });
            return;
          case "erro":
            erroAqui = m.mensagem;
            // Na amostra o erro é só desta data: fica registrado nela e as outras seguem.
            if (!amostra) dispatch({ t: "msg", m });
            return;
          default:
            dispatch({ t: "msg", m });
        }
      };

      const reader = r.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let nl: number;
        while ((nl = buffer.indexOf("\n")) >= 0) {
          const linha = buffer.slice(0, nl).trim();
          buffer = buffer.slice(nl + 1);
          if (linha) tratar(JSON.parse(linha) as MensagemStream);
        }
      }
      if (buffer.trim()) tratar(JSON.parse(buffer) as MensagemStream);

      if (!resumoAqui && !erroAqui) {
        erroAqui = "A conexão com o servidor caiu antes do fim. Os arquivos recebidos até aqui estão disponíveis.";
        if (!amostra) dispatch({ t: "msg", m: { tipo: "erro", mensagem: erroAqui } });
      }
      return { erro: erroAqui, resumo: resumoAqui };
    };

    try {
      for (let i = 0; i < periodos.length; i++) {
        if (amostra) dispatch({ t: "consulta-inicio", i });
        const contagem = { cargas: 0, arquivos: 0 };
        let erroData: string | null;
        try {
          const r = await consultar(periodos[i], contagem);
          if (r.resumo) resumo = somarResumo(resumo, r.resumo);
          erroData = r.erro;
        } catch (e) {
          if (!amostra || controller.signal.aborted || e instanceof SessaoExpirada) throw e;
          erroData = mensagemDeErro(e);
        }
        if (!amostra) {
          erro = erroData;
          continue;
        }
        consultas[i] = {
          data: periodos[i].ini,
          status: erroData ? "erro" : contagem.arquivos > 0 ? "ok" : "vazia",
          cargas: contagem.cargas,
          arquivos: contagem.arquivos,
          erro: erroData ?? undefined,
        };
        dispatch({ t: "consulta-fim", i, consulta: consultas[i] });
        if (erroData) dispatch({ t: "log", mensagem: `${br(periodos[i].ini)}: ${erroData}`, nivel: "erro" });
      }

      if (amostra && consultas.every((c) => c.status === "erro")) {
        erro = `Nenhuma data deu certo. ${consultas[0].erro ?? ""}`.trim();
        dispatch({ t: "msg", m: { tipo: "erro", mensagem: erro } });
      }

      let zip: ResultadoExecucao["zip"] = null;
      if (prontos.length > 0) {
        dispatch({ t: "zipando" });
        const { default: JSZip } = await import("jszip");
        const z = new JSZip();
        for (const a of prontos) z.file(a.caminho, a.blob);
        if (amostra) z.file("Resumo da busca.csv", csvResumo(consultas));
        const blob = await z.generateAsync({ type: "blob", compression: "DEFLATE", compressionOptions: { level: 5 } });
        const quando = amostra
          ? `amostra ${periodos.length} data${periodos.length === 1 ? "" : "s"}`
          : params.dataInicial === params.dataFim
            ? params.dataInicial
            : `${params.dataInicial} a ${params.dataFim}`;
        zip = { blob, nome: nomeArquivoSeguro(`Anexos - ${params.carteiraNome} - ${quando}.zip`) };
        dispatch({ t: "zip", ...zip });
      }
      dispatch({ t: "concluir" });
      return {
        status: erro ? "erro" : "pronto",
        resumo,
        arquivos: prontos.length,
        bytes,
        zip,
        erro,
        consultas: amostra ? consultas : null,
      };
    } catch (e) {
      if (controller.signal.aborted) {
        dispatch({ t: "cancelado" });
        return { status: "cancelado", resumo, arquivos: prontos.length, bytes, zip: null, erro: null, consultas: null };
      }
      const mensagem = mensagemDeErro(e);
      dispatch({ t: "falha", mensagem });
      return { status: "erro", resumo, arquivos: prontos.length, bytes, zip: null, erro: mensagem, consultas: null };
    } finally {
      abortRef.current = null;
    }
  }, []);

  const cancelar = useCallback(() => abortRef.current?.abort(), []);
  const limpar = useCallback(() => {
    liberarUrls();
    dispatch({ t: "limpar" });
  }, []);

  return { estado, iniciar, cancelar, limpar };
}
