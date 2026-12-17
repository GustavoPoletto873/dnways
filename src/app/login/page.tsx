import type { Metadata } from "next";
import { FileDown } from "lucide-react";
import { FundoAurora } from "@/components/ui/FundoAurora";
import { FormLogin } from "./form-login";

export const metadata: Metadata = {
  title: "Entrar · Anexos das cessões",
};

export default function Login() {
  return (
    <main className="relative flex min-h-full flex-1 flex-col items-center justify-center px-4 py-12">
      <FundoAurora />

      <div className="w-full max-w-sm">
        <div className="mb-7 flex flex-col items-center text-center">
          <span className="animate-surgir relative grid size-14 place-items-center overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-xl shadow-emerald-600/30">
            <span aria-hidden className="absolute inset-x-0 top-0 h-1/2 bg-white/15" />
            <FileDown className="relative size-7" aria-hidden />
          </span>
          <h1 className="animate-surgir mt-5 text-2xl font-semibold tracking-tight text-zinc-900 [animation-delay:60ms]">
            Anexos das cessões
          </h1>
          <p className="animate-surgir mt-1 text-sm text-zinc-500 [animation-delay:120ms]">
            Entre com o mesmo usuário e senha do dnways.
          </p>
        </div>

        <div className="animate-surgir [animation-delay:180ms]">
          <FormLogin />
        </div>

        <p className="animate-surgir mt-6 text-center text-xs leading-relaxed text-zinc-500 [animation-delay:260ms]">
          Acesso restrito à conta do dnways usada pelo robô. Se você não tem a senha, peça a quem cuida do app.
        </p>
      </div>
    </main>
  );
}
