import { FileDown, LogOut } from "lucide-react";
import { Painel } from "./painel";

export default function Home() {
  return (
    <main className="min-h-full flex-1">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-4 sm:px-6">
          <span className="grid size-9 place-items-center rounded-lg bg-emerald-600 text-white">
            <FileDown className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h1 className="text-base font-semibold leading-tight text-zinc-900">Anexos das cessões</h1>
            <p className="truncate text-xs text-zinc-500">
              REC | Planner › Lançamento › Importação e Monitor de Cessões › Cargas
            </p>
          </div>
          {/* POST comum (não Server Action): troca a página inteira, então o aviso de
              "execução em andamento" do navegador ainda protege quem clicar sem querer. */}
          <form method="post" action="/api/sair" className="ml-auto shrink-0">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900 focus-visible:ring-2 focus-visible:ring-emerald-500/40 focus-visible:outline-none"
            >
              <LogOut className="size-4" aria-hidden />
              Sair
            </button>
          </form>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <Painel />
      </div>
    </main>
  );
}
