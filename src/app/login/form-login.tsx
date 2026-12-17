"use client";

import { useActionState, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { AlertCircle, ArrowRight, Eye, EyeOff, Info, Loader2, Lock, User } from "lucide-react";
import { entrar, type EstadoLogin } from "./acoes";

const INICIAL: EstadoLogin = { erro: null, tentativa: 0 };
const CHAVE_USUARIO = "dnways:usuario";

export function FormLogin() {
  const [estado, acao, enviando] = useActionState(entrar, INICIAL);
  const [usuario, setUsuario] = useState("");
  const [lembrar, setLembrar] = useState(true);
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [destino, setDestino] = useState("/");
  const [aviso, setAviso] = useState<string | null>(null);

  const cartaoRef = useRef<HTMLDivElement>(null);
  const usuarioRef = useRef<HTMLInputElement>(null);
  const senhaRef = useRef<HTMLInputElement>(null);

  // Lê a URL e o último usuário só no navegador; já deixa o cursor no campo certo.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const salvo = localStorage.getItem(CHAVE_USUARIO) ?? "";
    /* eslint-disable react-hooks/set-state-in-effect */
    setDestino(q.get("de") || "/");
    if (q.has("expirou")) setAviso("Sua sessão expirou. Entre de novo para continuar.");
    else if (q.has("saiu")) setAviso("Você saiu. Até a próxima!");
    if (salvo) setUsuario(salvo);
    /* eslint-enable react-hooks/set-state-in-effect */
    (salvo ? senhaRef : usuarioRef).current?.focus();
  }, []);

  // Errou: balança o cartão e volta o cursor para a senha (que o formulário limpou).
  useEffect(() => {
    if (!estado.erro) return;
    senhaRef.current?.focus();
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      cartaoRef.current?.animate(
        [0, -8, 7, -5, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })),
        { duration: 380, easing: "ease-in-out" },
      );
    }
  }, [estado]);

  const verCapsLock = (e: KeyboardEvent<HTMLInputElement>) => setCapsLock(e.getModifierState("CapsLock"));

  return (
    <div
      ref={cartaoRef}
      className="rounded-3xl border border-zinc-200/80 bg-white/80 p-6 shadow-[0_1px_2px_rgb(0_0_0/0.03),0_16px_40px_-20px_rgb(0_0_0/0.18)] backdrop-blur-xl sm:p-7"
    >
      <form
        action={acao}
        noValidate
        onSubmit={() => {
          if (usuario.trim()) localStorage.setItem(CHAVE_USUARIO, usuario.trim());
        }}
        className="space-y-5"
      >
        <input type="hidden" name="de" value={destino} />

        {estado.erro ? (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
            {estado.erro}
          </p>
        ) : aviso ? (
          <p
            role="status"
            className="flex items-start gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-700"
          >
            <Info className="mt-0.5 size-4 shrink-0 text-zinc-500" aria-hidden />
            {aviso}
          </p>
        ) : null}

        <div className="space-y-1.5">
          <label htmlFor="usuario" className="block text-sm font-medium text-zinc-800">
            Usuário
          </label>
          <div className="relative">
            <User className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-400" aria-hidden />
            <input
              ref={usuarioRef}
              id="usuario"
              name="usuario"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              value={usuario}
              onChange={(e) => setUsuario(e.target.value)}
              aria-invalid={Boolean(estado.erro) || undefined}
              className="h-12 w-full rounded-xl border border-zinc-200 bg-white pr-3 pl-9 text-[15px] text-zinc-900 shadow-sm shadow-zinc-900/[0.03] outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/15 aria-invalid:border-red-300"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="senha" className="block text-sm font-medium text-zinc-800">
            Senha
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-400" aria-hidden />
            <input
              ref={senhaRef}
              id="senha"
              name="senha"
              type={mostrarSenha ? "text" : "password"}
              autoComplete="current-password"
              onKeyDown={verCapsLock}
              onKeyUp={verCapsLock}
              onBlur={() => setCapsLock(false)}
              aria-invalid={Boolean(estado.erro) || undefined}
              aria-describedby={capsLock ? "aviso-caps" : undefined}
              className="h-12 w-full rounded-xl border border-zinc-200 bg-white pr-11 pl-9 text-[15px] text-zinc-900 shadow-sm shadow-zinc-900/[0.03] outline-none transition hover:border-zinc-300 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/15 aria-invalid:border-red-300"
            />
            <button
              type="button"
              onClick={() => {
                setMostrarSenha((v) => !v);
                senhaRef.current?.focus();
              }}
              aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
              aria-pressed={mostrarSenha}
              title={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
              className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 place-items-center rounded-md text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 focus-visible:ring-2 focus-visible:ring-emerald-500/40 focus-visible:outline-none"
            >
              {mostrarSenha ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
            </button>
          </div>
          {capsLock && (
            <p id="aviso-caps" className="flex items-center gap-1.5 text-xs text-amber-700">
              <AlertCircle className="size-3.5" aria-hidden />
              Caps Lock está ligado.
            </p>
          )}
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 select-none">
          <input
            type="checkbox"
            name="lembrar"
            checked={lembrar}
            onChange={(e) => setLembrar(e.target.checked)}
            className="mt-0.5 size-4 rounded border-zinc-300 accent-emerald-600"
          />
          <span className="text-sm leading-snug text-zinc-700">
            Continuar conectado neste computador
            <span className="block text-xs text-zinc-500">Por 30 dias. Desmarque em computador compartilhado.</span>
          </span>
        </label>

        <button
          type="submit"
          disabled={enviando}
          className="group relative inline-flex h-12 w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-500 text-[15px] font-semibold text-white shadow-lg shadow-emerald-600/30 transition hover:shadow-xl hover:shadow-emerald-600/40 focus-visible:ring-4 focus-visible:ring-emerald-500/30 focus-visible:outline-none active:scale-[0.98] disabled:cursor-wait disabled:opacity-90"
        >
          <span
            aria-hidden
            className="absolute inset-y-0 left-0 w-1/4 -translate-x-full bg-gradient-to-r from-transparent via-white/45 to-transparent group-hover:animate-brilho"
          />
          {enviando ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden />
              Entrando…
            </>
          ) : (
            <>
              Entrar
              <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
            </>
          )}
        </button>
      </form>
    </div>
  );
}
