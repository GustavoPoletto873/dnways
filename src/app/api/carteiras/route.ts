import { metric } from "@vercel/functions";
import { listarCarteiras, ErroAutomacao, type Carteira } from "@/lib/dnways";

export const maxDuration = 120;

// A lista muda pouco: guarda por 1 h enquanto a instância estiver viva.
let cache: { quando: number; carteiras: Carteira[] } | null = null;
const UMA_HORA = 60 * 60 * 1000;

export async function GET(request: Request) {
  const atualizar = new URL(request.url).searchParams.has("atualizar");
  if (!atualizar && cache && Date.now() - cache.quando < UMA_HORA) {
    return Response.json({ carteiras: cache.carteiras });
  }
  const inicio = performance.now();
  try {
    const carteiras = await listarCarteiras();
    cache = { quando: Date.now(), carteiras };
    metric("dnways.carteiras.duracao_ms", performance.now() - inicio, { resultado: "sucesso" });
    return Response.json({ carteiras });
  } catch (err) {
    metric("dnways.carteiras.duracao_ms", performance.now() - inicio, { resultado: "erro" });
    console.error("[carteiras]", err);
    const erro =
      err instanceof ErroAutomacao ? err.message : "Não foi possível carregar a lista de fundos do dnways.";
    return Response.json({ erro }, { status: 502 });
  }
}
