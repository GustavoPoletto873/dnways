"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  COOKIE_SESSAO,
  DURACAO_LEMBRAR,
  DURACAO_SESSAO,
  conferirCredenciais,
  criarToken,
  destinoSeguro,
  loginAtivo,
  usuarioDoApp,
} from "@/lib/sessao";

export type EstadoLogin = { erro: string | null; tentativa: number };

export async function entrar(anterior: EstadoLogin, form: FormData): Promise<EstadoLogin> {
  const usuario = String(form.get("usuario") ?? "");
  const senha = String(form.get("senha") ?? "");
  const lembrar = form.get("lembrar") === "on";
  const destino = destinoSeguro(form.get("de"));

  if (!loginAtivo()) redirect(destino);

  if (!usuario.trim() || !senha) {
    return { erro: "Preencha o usuário e a senha.", tentativa: anterior.tentativa + 1 };
  }

  if (!conferirCredenciais(usuario, senha)) {
    // Atraso fixo: deixa lento quem tenta adivinhar a senha.
    await new Promise((r) => setTimeout(r, 800));
    return { erro: "Usuário ou senha incorretos. São os mesmos do dnways (REC | Planner).", tentativa: anterior.tentativa + 1 };
  }

  const segundos = lembrar ? DURACAO_LEMBRAR : DURACAO_SESSAO;
  (await cookies()).set(COOKIE_SESSAO, criarToken(usuarioDoApp(), segundos), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    // Sem "continuar conectado", o cookie some ao fechar o navegador (e vale no máximo 12 h).
    ...(lembrar ? { maxAge: segundos } : {}),
  });
  redirect(destino);
}
