import { NextResponse } from "next/server";
import { COOKIE_SESSAO } from "@/lib/sessao";

/** Encerra a sessão. É um POST de formulário comum, então o navegador troca de página inteira. */
export async function POST(request: Request) {
  const resposta = NextResponse.redirect(new URL("/login?saiu=1", request.url), 303);
  resposta.cookies.delete(COOKIE_SESSAO);
  return resposta;
}
