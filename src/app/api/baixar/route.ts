import { getDeadline, metric } from "@vercel/functions";
import { baixarAnexos, ErroAutomacao } from "@/lib/dnways";
import { TAMANHO_PARTE, type MensagemStream } from "@/lib/protocolo";

// 300 s é o máximo no plano Hobby. No Pro dá para subir até 800.
export const maxDuration = 300;

const DATA = /^\d{4}-\d{2}-\d{2}$/;

export async function POST(request: Request) {
  let corpo: { carteiraId?: unknown; dataInicial?: unknown; dataFim?: unknown };
  try {
    corpo = await request.json();
  } catch {
    return Response.json({ erro: "Requisição inválida." }, { status: 400 });
  }
  const carteiraId = String(corpo.carteiraId ?? "");
  const dataInicial = String(corpo.dataInicial ?? "");
  const dataFim = String(corpo.dataFim ?? dataInicial);

  if (!/^\d+$/.test(carteiraId)) {
    return Response.json({ erro: "Escolha um fundo." }, { status: 400 });
  }
  if (!DATA.test(dataInicial) || !DATA.test(dataFim)) {
    return Response.json({ erro: "Informe a data de aquisição." }, { status: 400 });
  }
  if (dataFim < dataInicial) {
    return Response.json({ erro: "A data fim não pode ser anterior à data inicial." }, { status: 400 });
  }

  const inicio = performance.now();
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let aberto = true;
      const enviar = (m: MensagemStream) => {
        if (!aberto) return;
        try {
          controller.enqueue(encoder.encode(JSON.stringify(m) + "\n"));
        } catch {
          aberto = false;
        }
      };
      // Mantém a conexão viva durante passos demorados.
      const ping = setInterval(() => enviar({ tipo: "ping" }), 10_000);

      // Para se o usuário cancelou (fechou a conexão) ou com folga antes do
      // tempo máximo da função.
      const deveParar = () => {
        if (request.signal.aborted || !aberto) return true;
        const limite = getDeadline();
        return limite ? limite.getTime() - Date.now() < 45_000 : false;
      };

      let resultado = "sucesso";
      try {
        const r = await baixarAnexos(
          { carteiraId, dataInicial, dataFim },
          (e) => enviar(e),
          ({ indice, caminho, nome, dados }) => {
            enviar({ tipo: "arquivo-inicio", indice, caminho, nome, tamanho: dados.length });
            for (let i = 0; i < dados.length; i += TAMANHO_PARTE) {
              enviar({
                tipo: "arquivo-parte",
                caminho,
                base64: dados.subarray(i, i + TAMANHO_PARTE).toString("base64"),
              });
            }
            enviar({ tipo: "arquivo-fim", caminho });
          },
          deveParar,
        );
        if (r.processadas < r.cargas) resultado = "parcial";
        metric("dnways.anexos.arquivos", r.arquivos, { resultado });
        enviar({ tipo: "fim", ...r, segundos: Math.round((performance.now() - inicio) / 1000) });
      } catch (err) {
        resultado = "erro";
        console.error("[baixar]", err);
        const mensagem =
          err instanceof ErroAutomacao
            ? err.message
            : "A automação falhou no meio do caminho. Tente de novo; se continuar, a tela do dnways pode ter mudado.";
        enviar({ tipo: "erro", mensagem });
      } finally {
        clearInterval(ping);
        metric("dnways.anexos.execucoes", 1, { resultado });
        metric("dnways.anexos.duracao_ms", performance.now() - inicio, { resultado });
        if (aberto) controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Accel-Buffering": "no",
    },
  });
}
