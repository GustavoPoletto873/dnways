import { abreviarFundo } from "@/lib/formatos";

const IGNORAR = new Set([
  "FIDC", "FUNDO", "FUNDOS", "FIC", "DE", "DA", "DO", "DOS", "DAS", "EM", "E", "NP", "RESP", "LTDA", "LIMITADA", "ILIMITADA", "RESPONSABILIDADE",
  "INVESTIMENTO", "INVESTIMENTOS", "DIREITOS", "CREDITORIOS", "MULTISSETORIAL", "SEGMENTO", "SA", "S.A.", "-",
]);

function semAcento(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "");
}

export function iniciais(nome: string) {
  const palavras = semAcento(abreviarFundo(nome))
    .toUpperCase()
    .split(/[\s.\-/]+/)
    .filter((p) => p && !IGNORAR.has(p) && /[A-Z0-9]/.test(p));
  if (palavras.length === 0) return "?";
  if (palavras.length === 1) return palavras[0].slice(0, 2);
  return palavras[0][0] + palavras[1][0];
}

/** Cor estável por fundo: o mesmo nome sempre ganha o mesmo tom. */
export function tomDoFundo(nome: string) {
  let h = 0;
  for (let i = 0; i < nome.length; i++) h = (h * 31 + nome.charCodeAt(i)) >>> 0;
  return h % 360;
}

const TAMANHOS = {
  sm: "size-7 rounded-lg text-[10px]",
  md: "size-9 rounded-xl text-xs",
  lg: "size-12 rounded-2xl text-sm",
} as const;

export function AvatarFundo({ nome, tamanho = "md", className = "" }: { nome: string; tamanho?: keyof typeof TAMANHOS; className?: string }) {
  const tom = tomDoFundo(nome);
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center font-semibold tracking-tight ring-1 ring-inset ${TAMANHOS[tamanho]} ${className}`}
      style={{
        background: `linear-gradient(135deg, oklch(0.96 0.05 ${tom}), oklch(0.9 0.08 ${tom}))`,
        color: `oklch(0.4 0.13 ${tom})`,
        // anel interno no mesmo tom
        ["--tw-ring-color" as string]: `oklch(0.82 0.08 ${tom} / 0.6)`,
      }}
    >
      {iniciais(nome)}
    </span>
  );
}
