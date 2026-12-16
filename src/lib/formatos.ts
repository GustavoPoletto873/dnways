/** Utilitários de formatação usados pela tela (rodam no navegador). */

export function hojeISO(base = new Date()) {
  const d = new Date(base);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

export function somarDias(iso: string, dias: number) {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + dias);
  return hojeISO(d);
}

export function diaDaSemana(iso: string) {
  return new Date(`${iso}T12:00:00`).getDay(); // 0 = domingo
}

export function nomeDiaSemana(iso: string) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "long" });
}

/** "terça-feira" → "Terça-feira" */
export function maiuscula(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function fimDeSemana(iso: string) {
  const d = diaDaSemana(iso);
  return d === 0 || d === 6;
}

/** Dia útil anterior a `iso` (ignora só fins de semana, não feriados). */
export function diaUtilAnterior(iso: string) {
  let d = somarDias(iso, -1);
  while (fimDeSemana(d)) d = somarDias(d, -1);
  return d;
}

export function inicioDoMes(iso: string) {
  return `${iso.slice(0, 7)}-01`;
}

export function fimDoMes(iso: string) {
  const [a, m] = iso.split("-").map(Number);
  return hojeISO(new Date(a, m, 0, 12));
}

export function br(iso: string) {
  if (!iso) return "";
  const [a, m, d] = iso.split("-");
  return `${d}/${m}/${a}`;
}

export function brCurto(iso: string) {
  if (!iso) return "";
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
}

export function periodoTexto(ini: string, fim: string) {
  return ini === fim ? br(ini) : `${br(ini)} a ${br(fim)}`;
}

export function tamanho(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB`;
}

export function duracao(segundos: number) {
  const s = Math.max(0, Math.round(segundos));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return `${m}min ${String(s % 60).padStart(2, "0")}s`;
}

export function relativo(quando: number, agora = Date.now()) {
  const s = Math.round((agora - quando) / 1000);
  if (s < 45) return "agora";
  const min = Math.round(s / 60);
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  if (d === 1) return "ontem";
  if (d < 7) return `há ${d} dias`;
  return new Date(quando).toLocaleDateString("pt-BR");
}

/** Remove acentos e caixa para comparar textos ("accredito" acha "ACCRÉDITO"). */
export function normalizar(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

/** Encurta nomes longos de fundos para caberem na tela. */
export function abreviarFundo(nome: string) {
  return nome
    .replace(/FUNDO\s+DE\s+INVE[NS]TIMENTO\s+EM\s+DIREITOS\s+CREDIT[ÓO]RIOS/gi, "FIDC")
    .replace(/N[ÃA]O[\s-]+PADRONIZADOS/gi, "NP")
    .replace(/RESPONSABILIDADE\s+LIMITADA/gi, "Resp. Ltda")
    .replace(/RESPONSABILIDADE\s+ILIMITADA/gi, "Resp. Ilimitada")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function nomeArquivoSeguro(s: string) {
  return s.replace(/[<>:"/\\|?*]+/g, "_").replace(/\s+/g, " ").trim();
}

export function extensao(nome: string) {
  const i = nome.lastIndexOf(".");
  return i > 0 ? nome.slice(i + 1).toLowerCase() : "";
}

export function baixarBlob(blob: Blob, nome: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
