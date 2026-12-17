import { createHash, createHmac, scryptSync, timingSafeEqual } from "node:crypto";

/**
 * Login do app = o mesmo usuário e senha do dnways (DNWAYS_USER / DNWAYS_PASS),
 * as variáveis que o robô já usa. Não há uma senha separada para o app.
 *
 * A sessão fica num cookie assinado (HMAC-SHA256), sem banco. A chave sai da
 * DNWAYS_PASS (ou de SESSION_SECRET, se existir): trocar a senha derruba todas
 * as sessões abertas.
 */

export const COOKIE_SESSAO = "dnways_sessao";
export const DURACAO_LEMBRAR = 30 * 24 * 60 * 60; // 30 dias, em segundos
export const DURACAO_SESSAO = 12 * 60 * 60; // 12 h quando não marca "continuar conectado"

export function usuarioDoApp() {
  return (process.env.DNWAYS_USER || "").trim();
}

function senhaDoApp() {
  return process.env.DNWAYS_PASS || "";
}

/** Sem as credenciais do dnways o login fica desligado (só faz sentido no computador local). */
export function loginAtivo() {
  return Boolean(usuarioDoApp() && senhaDoApp());
}

let chaveEmCache: { origem: string; chave: Buffer } | null = null;

function chave(): Buffer {
  const origem = process.env.SESSION_SECRET || senhaDoApp();
  if (!origem) throw new Error("DNWAYS_PASS não configurada.");
  if (chaveEmCache?.origem !== origem) {
    // scrypt deixa caro adivinhar a senha a partir de um cookie vazado.
    chaveEmCache = { origem, chave: scryptSync(origem, "dnways-anexos:sessao", 32) };
  }
  return chaveEmCache.chave;
}

function assinar(dados: string) {
  return createHmac("sha256", chave()).update(dados).digest("base64url");
}

/** Comparação em tempo constante (os resumos têm sempre o mesmo tamanho). */
function iguais(a: string, b: string) {
  const resumo = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(resumo(a), resumo(b));
}

export function conferirCredenciais(usuario: string, senha: string) {
  const senhaCerta = senhaDoApp();
  const usuarioOk = usuarioDoApp() !== "" && iguais(usuario.trim().toLowerCase(), usuarioDoApp().toLowerCase());
  const senhaOk = senhaCerta !== "" && iguais(senha, senhaCerta);
  return usuarioOk && senhaOk;
}

export function criarToken(usuario: string, segundos: number) {
  const dados = Buffer.from(
    JSON.stringify({ u: usuario, exp: Math.floor(Date.now() / 1000) + segundos }),
  ).toString("base64url");
  return `${dados}.${assinar(dados)}`;
}

export function tokenValido(token: string | undefined): boolean {
  if (!token || !loginAtivo()) return false;
  const [dados, assinatura, ...resto] = token.split(".");
  if (!dados || !assinatura || resto.length) return false;
  if (!iguais(assinatura, assinar(dados))) return false;
  try {
    const { exp } = JSON.parse(Buffer.from(dados, "base64url").toString("utf8")) as { exp?: number };
    return typeof exp === "number" && exp > Date.now() / 1000;
  } catch {
    return false;
  }
}

/** Aceita só caminhos internos ("/..."), para o ?de= não virar redirecionamento para fora. */
export function destinoSeguro(valor: unknown) {
  const s = typeof valor === "string" ? valor : "";
  if (!s.startsWith("/") || s.startsWith("//") || s.startsWith("/\\") || s.startsWith("/login")) return "/";
  return s;
}
