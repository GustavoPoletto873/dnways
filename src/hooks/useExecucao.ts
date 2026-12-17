"use client";

import { useCallback, useReducer, useRef } from "react";
import type { CargaInfo, Fase, MensagemStream, StatusCarga } from "@/lib/protocolo";
import { nomeArquivoSeguro } from "@/lib/formatos";
import { irParaLogin } from "@/lib/sessao-cliente";

export type ParametrosExecucao = {
  carteiraId: string;
  carteiraNome: string;
  dataInicial: string;
  dataFim: string;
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
};

type Acao =
  | { t: "iniciar"; params: ParametrosExecucao }
  | { t: "msg"; m: MensagemStream }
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

function reducer(s: Execucao, a: Acao): Execucao {
  switch (a.t) {
    case "iniciar":
      return { ...INICIAL, status: "rodando", params: a.params, inicio: Date.now(), fase: "login" };
    case "msg": {
      const m = a.m;
      switch (m.tipo) {
        case "fase":
          return { ...s, fase: m.fase };
        case "log":
          return comLog(s, m.mensagem, m.nivel ?? "info");
        case "cargas":
          return {
            ...s,
            cargas: m.lista.map((c) => ({ ...c, status: "pendente", anexos: 0, arquivos: [] })),
          };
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
          return { ...s, resumo: { cargas: m.cargas, processadas: m.processadas, arquivos: m.arquivos, segundos: m.segundos } };
        case "erro":
          return { ...comLog(s, m.mensagem, "erro"), erro: m.mensagem };
        default:
          return s;
      }
    }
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
      return { ...s, status: s.erro ? "erro" : "pronto", fimEm: Date.now(), recebendo: null };
    case "falha":
      return { ...comLog(s, a.mensagem, "erro"), status: "erro", erro: a.mensagem, fimEm: Date.now(), recebendo: null };
    case "cancelado":
      return {
        ...comLog(s, "Cancelado.", "aviso"),
        status: "cancelado",
        fimEm: Date.now(),
        recebendo: null,
        cargas:
          s.cargas?.map((c) =>
            c.status === "pendente" || c.status === "baixando" ? { ...c, status: "nao-processada" } : c,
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

export type ResultadoExecucao = {
  status: StatusExecucao;
  resumo: Resumo | null;
  arquivos: number;
  bytes: number;
  zip: { blob: Blob; nome: string } | null;
  erro: string | null;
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

    const partes = new Map<string, Uint8Array<ArrayBuffer>[]>();
    const meta = new Map<string, { indice: number; nome: string }>();
    const prontos: ArquivoPronto[] = [];
    let resumo: Resumo | null = null;
    let erro: string | null = null;
    let bytes = 0;

    try {
      const r = await fetch("/api/baixar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          carteiraId: params.carteiraId,
          dataInicial: params.dataInicial,
          dataFim: params.dataFim,
        }),
        signal: controller.signal,
      });
      if (r.status === 401) {
        irParaLogin();
        throw new Error("Sua sessão expirou. Abrindo a tela de login…");
      }
      if (!r.ok || !r.body) {
        const j = await r.json().catch(() => ({}));
        throw new Error(j.erro || `O servidor respondeu ${r.status}.`);
      }

      const reader = r.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      const tratar = (m: MensagemStream) => {
        switch (m.tipo) {
          case "ping":
            return;
          case "arquivo-inicio":
            partes.set(m.caminho, []);
            meta.set(m.caminho, { indice: m.indice, nome: m.nome });
            dispatch({ t: "msg", m });
            return;
          case "arquivo-parte": {
            const bloco = decodificarBase64(m.base64);
            partes.get(m.caminho)?.push(bloco);
            dispatch({ t: "parte", bytes: bloco.length });
            return;
          }
          case "arquivo-fim": {
            const blob = new Blob(partes.get(m.caminho) ?? []);
            const info = meta.get(m.caminho)!;
            partes.delete(m.caminho);
            const url = URL.createObjectURL(blob);
            urlsRef.current.push(url);
            const arquivo = { indice: info.indice, caminho: m.caminho, nome: info.nome, tamanho: blob.size, blob, url };
            prontos.push(arquivo);
            bytes += blob.size;
            dispatch({ t: "arquivo", arquivo });
            return;
          }
          case "fim":
            resumo = { cargas: m.cargas, processadas: m.processadas, arquivos: m.arquivos, segundos: m.segundos };
            break;
          case "erro":
            erro = m.mensagem;
            break;
        }
        dispatch({ t: "msg", m });
      };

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

      if (!resumo && !erro) {
        erro = "A conexão com o servidor caiu antes do fim. Os arquivos recebidos até aqui estão disponíveis.";
        dispatch({ t: "msg", m: { tipo: "erro", mensagem: erro } });
      }

      let zip: ResultadoExecucao["zip"] = null;
      if (prontos.length > 0) {
        dispatch({ t: "zipando" });
        const { default: JSZip } = await import("jszip");
        const z = new JSZip();
        for (const a of prontos) z.file(a.caminho, a.blob);
        const blob = await z.generateAsync({ type: "blob", compression: "DEFLATE", compressionOptions: { level: 5 } });
        const periodo =
          params.dataInicial === params.dataFim ? params.dataInicial : `${params.dataInicial} a ${params.dataFim}`;
        zip = { blob, nome: nomeArquivoSeguro(`Anexos - ${params.carteiraNome} - ${periodo}.zip`) };
        dispatch({ t: "zip", ...zip });
      }
      dispatch({ t: "concluir" });
      return { status: erro ? "erro" : "pronto", resumo, arquivos: prontos.length, bytes, zip, erro };
    } catch (e) {
      if (controller.signal.aborted) {
        dispatch({ t: "cancelado" });
        return { status: "cancelado", resumo, arquivos: prontos.length, bytes, zip: null, erro: null };
      }
      const mensagem =
        e instanceof TypeError
          ? "Não consegui falar com o servidor. Confira a internet e tente de novo."
          : e instanceof Error
            ? e.message
            : String(e);
      dispatch({ t: "falha", mensagem });
      return { status: "erro", resumo, arquivos: prontos.length, bytes, zip: null, erro: mensagem };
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
