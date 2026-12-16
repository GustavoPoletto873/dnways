/**
 * Mensagens trocadas entre /api/baixar e a tela, uma por linha (NDJSON).
 * Os arquivos vão em pedaços base64 para a resposta poder ser transmitida
 * em streaming, sem o limite de 4,5 MB de uma resposta comum na Vercel.
 */

export type Fase = "login" | "abrindo" | "consultando" | "baixando";

export type CargaInfo = {
  /** Posição na grade, começando em 1. */
  indice: number;
  idHeader: string;
  arquivoCarga: string;
  dataGravacao: string;
  /** Ex.: "CNAB 444 - Remessa". */
  layout: string;
  /** Ex.: "300.114,02". */
  nominal: string;
  /** false quando o menu ⋮ não tem a opção "Anexos" (ex.: arquivos de Baixa). */
  temAnexos: boolean;
};

export type StatusCarga = "ok" | "vazia" | "sem-opcao" | "falhou" | "nao-processada";

export type EventoAutomacao =
  | { tipo: "fase"; fase: Fase }
  | { tipo: "log"; mensagem: string; nivel?: "info" | "aviso" }
  | { tipo: "cargas"; carteira: string; lista: CargaInfo[] }
  | { tipo: "carga-inicio"; indice: number }
  | { tipo: "carga-fim"; indice: number; status: StatusCarga; anexos: number; erro?: string };

export type MensagemStream =
  | EventoAutomacao
  | { tipo: "arquivo-inicio"; indice: number; caminho: string; nome: string; tamanho: number }
  | { tipo: "arquivo-parte"; caminho: string; base64: string }
  | { tipo: "arquivo-fim"; caminho: string }
  | { tipo: "fim"; cargas: number; processadas: number; arquivos: number; segundos: number }
  | { tipo: "erro"; mensagem: string }
  | { tipo: "ping" };

export const TAMANHO_PARTE = 512 * 1024; // bytes por pedaço antes do base64
