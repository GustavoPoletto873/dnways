import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_SESSAO, loginAtivo, tokenValido } from "@/lib/sessao";

/**
 * Exige login no app inteiro (tela /login + cookie de sessão assinado).
 * O login é o mesmo do dnways (DNWAYS_USER / DNWAYS_PASS).
 * Na Vercel, sem essas variáveis o app fica bloqueado: ele dispara downloads
 * com a conta do dnways e não pode ficar aberto para quem tiver o link.
 */
const PUBLICAS = new Set(["/login", "/api/sair"]);

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (!loginAtivo()) {
    if (process.env.VERCEL) {
      return new NextResponse("Configure DNWAYS_USER e DNWAYS_PASS nas variáveis de ambiente do projeto.", { status: 503 });
    }
    // Desenvolvimento local sem senha: app aberto, sem tela de login.
    return pathname === "/login" ? NextResponse.redirect(new URL("/", request.url)) : NextResponse.next();
  }

  const logado = tokenValido(request.cookies.get(COOKIE_SESSAO)?.value);

  if (PUBLICAS.has(pathname)) {
    // Quem já está logado e abre /login vai direto para o app.
    if (logado && pathname === "/login" && request.method === "GET") {
      return NextResponse.redirect(new URL("/", request.url));
    }
    return NextResponse.next();
  }

  if (logado) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ erro: "Sua sessão expirou. Entre de novo para continuar." }, { status: 401 });
  }

  const login = new URL("/login", request.url);
  if (pathname !== "/") login.searchParams.set("de", pathname + search);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
