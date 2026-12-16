"use client";

import { CalendarDays, TriangleAlert } from "lucide-react";
import {
  br,
  diaUtilAnterior,
  fimDeSemana,
  fimDoMes,
  inicioDoMes,
  maiuscula,
  nomeDiaSemana,
  somarDias,
} from "@/lib/formatos";

export type ModoData = "dia" | "periodo";

type Props = {
  hoje: string;
  modo: ModoData;
  onModo: (m: ModoData) => void;
  dataInicial: string;
  dataFim: string;
  onChange: (ini: string, fim: string) => void;
  desabilitado?: boolean;
};

const campo =
  "h-11 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900 outline-none transition hover:border-zinc-400 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10 disabled:bg-zinc-50 disabled:opacity-70";

export function SeletorData({ hoje, modo, onModo, dataInicial, dataFim, onChange, desabilitado }: Props) {
  if (!hoje) {
    return <div className="h-[132px] animate-pulse rounded-lg bg-zinc-100" aria-hidden />;
  }

  const atalhosDia = [
    { rotulo: "Hoje", ini: hoje, fim: hoje },
    { rotulo: "Ontem", ini: somarDias(hoje, -1), fim: somarDias(hoje, -1) },
    { rotulo: "Dia útil anterior", ini: diaUtilAnterior(hoje), fim: diaUtilAnterior(hoje) },
  ].filter((a, i, arr) => arr.findIndex((b) => b.ini === a.ini) === i);

  const mesPassado = somarDias(inicioDoMes(hoje), -1);
  const atalhosPeriodo = [
    { rotulo: "Últimos 7 dias", ini: somarDias(hoje, -6), fim: hoje },
    { rotulo: "Este mês", ini: inicioDoMes(hoje), fim: hoje },
    { rotulo: "Mês passado", ini: inicioDoMes(mesPassado), fim: fimDoMes(mesPassado) },
  ];

  const atalhos = modo === "dia" ? atalhosDia : atalhosPeriodo;
  const semana = modo === "dia" && dataInicial && fimDeSemana(dataInicial);
  const dias =
    dataInicial && dataFim
      ? Math.round((new Date(`${dataFim}T12:00`).getTime() - new Date(`${dataInicial}T12:00`).getTime()) / 864e5) + 1
      : 0;

  return (
    <fieldset disabled={desabilitado} className="min-w-0">
      <div className="mb-1.5 flex items-center justify-between">
        <legend className="text-sm font-medium text-zinc-800">Data de aquisição</legend>
        <div role="radiogroup" aria-label="Tipo de data" className="flex rounded-md bg-zinc-100 p-0.5 text-xs">
          {(["dia", "periodo"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={modo === m}
              onClick={() => {
                onModo(m);
                if (m === "dia") onChange(dataInicial, dataInicial);
              }}
              className={`rounded px-2.5 py-1 font-medium transition ${
                modo === m ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500 hover:text-zinc-800"
              }`}
            >
              {m === "dia" ? "Um dia" : "Período"}
            </button>
          ))}
        </div>
      </div>

      {modo === "dia" ? (
        <div className="relative">
          <input
            type="date"
            aria-label="Data de aquisição"
            value={dataInicial}
            max={hoje}
            onChange={(e) => e.target.value && onChange(e.target.value, e.target.value)}
            className={campo}
          />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="sr-only">De</span>
            <input
              type="date"
              aria-label="Data inicial"
              value={dataInicial}
              max={dataFim || hoje}
              onChange={(e) => e.target.value && onChange(e.target.value, dataFim < e.target.value ? e.target.value : dataFim)}
              className={campo}
            />
          </label>
          <label className="block">
            <span className="sr-only">Até</span>
            <input
              type="date"
              aria-label="Data fim"
              value={dataFim}
              min={dataInicial}
              max={hoje}
              onChange={(e) => e.target.value && onChange(dataInicial, e.target.value)}
              className={campo}
            />
          </label>
        </div>
      )}

      <div className="mt-2 flex flex-wrap gap-1.5">
        {atalhos.map((a) => {
          const ativo = a.ini === dataInicial && a.fim === dataFim;
          return (
            <button
              key={a.rotulo}
              type="button"
              onClick={() => onChange(a.ini, a.fim)}
              aria-pressed={ativo}
              className={`rounded-full border px-2.5 py-1 text-xs transition ${
                ativo
                  ? "border-emerald-600 bg-emerald-50 font-medium text-emerald-800"
                  : "border-zinc-200 text-zinc-600 hover:border-zinc-300 hover:bg-zinc-50"
              }`}
            >
              {a.rotulo}
            </button>
          );
        })}
      </div>

      <p className={`mt-2 flex items-center gap-1.5 text-xs ${semana ? "text-amber-700" : "text-zinc-500"}`}>
        {semana ? (
          <TriangleAlert className="size-3.5 shrink-0" aria-hidden />
        ) : (
          <CalendarDays className="size-3.5 shrink-0" aria-hidden />
        )}
        {modo === "dia" && dataInicial && (
          <span>
            {maiuscula(nomeDiaSemana(dataInicial))}, {br(dataInicial)}
            {semana && " · fim de semana, normalmente não há cessões"}
          </span>
        )}
        {modo === "periodo" && dataInicial && dataFim && (
          <span>
            {dias} dia{dias > 1 ? "s" : ""}
            {dias > 31 && " · períodos longos podem passar do tempo limite"}
          </span>
        )}
      </p>
    </fieldset>
  );
}
