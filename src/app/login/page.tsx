import type { Metadata } from "next";
import { FileDown } from "lucide-react";
import { FormLogin } from "./form-login";

export const metadata: Metadata = {
  title: "Entrar · Anexos das cessões",
};

export default function Login() {
  return (
    <main className="relative flex min-h-full flex-1 flex-col items-center justify-center overflow-hidden px-4 py-12">
      {/* brilho suave atrás do cartão */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[28rem] bg-[radial-gradient(ellipse_at_top,var(--color-emerald-100),transparent_65%)]"
      />

      <div className="w-full max-w-sm">
        <div className="mb-7 flex flex-col items-center text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-emerald-600 text-white shadow-lg shadow-emerald-600/20">
            <FileDown className="size-6" aria-hidden />
          </span>
          <h1 className="mt-4 text-xl font-semibold tracking-tight text-zinc-900">Anexos das cessões</h1>
          <p className="mt-1 text-sm text-zinc-500">Entre com o mesmo usuário e senha do dnways.</p>
        </div>

        <FormLogin />

        <p className="mt-6 text-center text-xs leading-relaxed text-zinc-500">
          Acesso restrito à conta do dnways usada pelo robô. Se você não tem a senha, peça a quem cuida do app.
        </p>
      </div>
    </main>
  );
}
