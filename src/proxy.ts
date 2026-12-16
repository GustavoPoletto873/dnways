import { NextResponse, type NextRequest } from "next/server";

/**
 * Protege o app inteiro com usuário/senha (HTTP Basic).
 * Defina APP_USER e APP_PASSWORD nas variáveis de ambiente da Vercel.
 * Na Vercel, sem APP_PASSWORD o app fica bloqueado: ele dispara downloads
 * com a conta do dnways e não pode ficar aberto para quem tiver o link.
 */
export function proxy(request: NextRequest) {
  const senha = process.env.APP_PASSWORD;
  const usuario = process.env.APP_USER || "denver";

  if (!senha) {
    if (process.env.VERCEL) {
      return new NextResponse("Configure APP_PASSWORD nas variáveis de ambiente do projeto.", { status: 503 });
    }
    return NextResponse.next(); // desenvolvimento local
  }

  const auth = request.headers.get("authorization") || "";
  if (auth.startsWith("Basic ")) {
    const [u, ...resto] = atob(auth.slice(6)).split(":");
    if (iguais(u, usuario) && iguais(resto.join(":"), senha)) return NextResponse.next();
  }
  return new NextResponse("Acesso restrito.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Anexos dnways", charset="UTF-8"' },
  });
}

function iguais(a: string, b: string) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
