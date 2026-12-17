import { File, FileArchive, FileImage, FileSpreadsheet, FileText } from "lucide-react";
import { extensao } from "@/lib/formatos";

const TIPOS: { exts: string[]; Icone: typeof File; cor: string; fundo: string }[] = [
  { exts: ["pdf"], Icone: FileText, cor: "text-rose-500", fundo: "bg-rose-50" },
  { exts: ["xlsx", "xls", "csv", "xlsm"], Icone: FileSpreadsheet, cor: "text-emerald-600", fundo: "bg-emerald-50" },
  { exts: ["zip", "rar", "7z"], Icone: FileArchive, cor: "text-amber-600", fundo: "bg-amber-50" },
  { exts: ["png", "jpg", "jpeg", "gif", "webp"], Icone: FileImage, cor: "text-sky-600", fundo: "bg-sky-50" },
  { exts: ["rem", "ret", "txt"], Icone: FileText, cor: "text-zinc-500", fundo: "bg-zinc-100" },
];

export function IconeArquivo({ nome, comFundo = false }: { nome: string; comFundo?: boolean }) {
  const ext = extensao(nome);
  const t = TIPOS.find((x) => x.exts.includes(ext)) ?? { Icone: File, cor: "text-zinc-400", fundo: "bg-zinc-100" };
  const icone = <t.Icone className={`size-4 shrink-0 ${t.cor}`} aria-hidden />;
  if (!comFundo) return icone;
  return <span className={`grid size-7 shrink-0 place-items-center rounded-lg ${t.fundo}`}>{icone}</span>;
}
