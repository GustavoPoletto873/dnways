"use client";

import { useId, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CalendarRange, ChevronLeft, ChevronRight, TriangleAlert } from "lucide-react";
import {
  br,
  brCurto,
  diaDaSemana,
  diaUtilAnterior,
  fimDeSemana,
  fimDoMes,
  inicioDoMes,
  maiuscula,
  nomeDiaSemana,
  somarDias,
} from "@/lib/formatos";

export type ModoData = "dia" | "periodo" | "amostra";

type Props = {
  hoje: string;
  modo: ModoData;
  onModo: (m: ModoData) => void;
  dataInicial: string;
  dataFim: string;
  onChange: (ini: string, fim: string) => void;
  desabilitado?: boolean;
  /** Conteúdo do modo "Amostra" (a planilha com as datas de aquisição). */
  amostra?: React.ReactNode;
};

const MODOS: { modo: ModoData; rotulo: string }[] = [
  { modo: "dia", rotulo: "Dia" },
  { modo: "periodo", rotulo: "Período" },
  { modo: "amostra", rotulo: "Amostra" },
];

const SEMANA = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"];

const campo =
  "h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 shadow-sm shadow-zinc-900/[0.03] outline-none transition hover:border-zinc-300 focus:border-emerald-500 focus:shadow-[0_0_0_4px_rgb(16_185_129/0.12)] disabled:opacity-60";

function inicioDaSemana(iso: string) {
  return somarDias(iso, -((diaDaSemana(iso) + 6) % 7)); // segunda-feira
}

function diasEntre(ini: string, fim: string) {
  const lista: string[] = [];
  for (let d = ini; d <= fim && lista.length < 400; d = somarDias(d, 1)) lista.push(d);
  return lista;
}

/* ---------- faixa da semana (modo "Um dia") ---------- */

function FaixaSemana({
  hoje,
  data,
  onEscolher,
  desabilitado,
}: {
  hoje: string;
  data: string;
  onEscolher: (d: string) => void;
  desabilitado?: boolean;
}) {
  const id = useId();
  const inicio = inicioDaSemana(data);
  const [semanaAnterior, setSemanaAnterior] = useState(inicio);
  const [direcao, setDirecao] = useState(1);
  if (inicio !== semanaAnterior) {
    // Ajuste de estado durante o render (padrão do React): a semana trocou, guarda o sentido.
    setDirecao(inicio > semanaAnterior ? 1 : -1);
    setSemanaAnterior(inicio);
  }
  const dias = Array.from({ length: 7 }, (_, i) => somarDias(inicio, i));

  return (
    <div className="flex items-center gap-1 rounded-2xl border border-zinc-200 bg-white p-1 shadow-sm shadow-zinc-900/[0.03]">
      <motion.button
        type="button"
        whileTap={{ scale: 0.85 }}
        onClick={() => onEscolher(somarDias(data, -1))}
        disabled={desabilitado}
        aria-label="Dia anterior"
        title="Dia anterior"
        className="grid h-12 w-7 shrink-0 place-items-center rounded-xl text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-800 disabled:opacity-40"
      >
        <ChevronLeft className="size-4" aria-hidden />
      </motion.button>

      <div className="relative min-w-0 flex-1 overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false} custom={direcao}>
          <motion.div
            key={inicio}
            custom={direcao}
            variants={{
              entrar: (d: number) => ({ x: d * 40, opacity: 0 }),
              centro: { x: 0, opacity: 1 },
              sair: (d: number) => ({ x: d * -40, opacity: 0 }),
            }}
            initial="entrar"
            animate="centro"
            exit="sair"
            transition={{ type: "spring", stiffness: 420, damping: 36 }}
            className="grid grid-cols-7 gap-0.5"
          >
            {dias.map((d, i) => {
              const escolhido = d === data;
              const futuro = d > hoje;
              const fds = i >= 5;
              return (
                <button
                  key={d}
                  type="button"
                  disabled={futuro || desabilitado}
                  onClick={() => onEscolher(d)}
                  aria-pressed={escolhido}
                  aria-label={`${maiuscula(nomeDiaSemana(d))}, ${br(d)}`}
                  className={`relative flex h-12 flex-col items-center justify-center rounded-xl text-center transition-colors disabled:cursor-not-allowed ${
                    escolhido ? "text-white" : futuro ? "text-zinc-300" : fds ? "text-zinc-400 hover:bg-zinc-50" : "text-zinc-700 hover:bg-zinc-50"
                  }`}
                >
                  {escolhido && (
                    <motion.span
                      layoutId={`${id}-dia`}
                      aria-hidden
                      className={`absolute inset-0 rounded-xl shadow-md ${
                        fds ? "bg-gradient-to-b from-amber-400 to-amber-500 shadow-amber-500/30" : "bg-gradient-to-b from-emerald-500 to-teal-600 shadow-emerald-600/30"
                      }`}
                      transition={{ type: "spring", stiffness: 500, damping: 34 }}
                    />
                  )}
                  <span className={`relative text-[10px] font-medium uppercase ${escolhido ? "text-white/80" : ""}`}>{SEMANA[i]}</span>
                  <span className="relative text-sm leading-tight font-semibold tabular-nums">{d.slice(8)}</span>
                  {d === hoje && (
                    <span aria-hidden className={`absolute bottom-1 size-1 rounded-full ${escolhido ? "bg-white" : "bg-emerald-500"}`} />
                  )}
                </button>
              );
            })}
          </motion.div>
        </AnimatePresence>
      </div>

      <motion.button
        type="button"
        whileTap={{ scale: 0.85 }}
        onClick={() => onEscolher(somarDias(data, 1))}
        disabled={desabilitado || data >= hoje}
        aria-label="Próximo dia"
        title="Próximo dia"
        className="grid h-12 w-7 shrink-0 place-items-center rounded-xl text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-800 disabled:opacity-30"
      >
        <ChevronRight className="size-4" aria-hidden />
      </motion.button>
    </div>
  );
}

/* ---------- régua do período ---------- */

function ReguaPeriodo({ ini, fim }: { ini: string; fim: string }) {
  const dias = diasEntre(ini, fim);
  const uteis = dias.filter((d) => !fimDeSemana(d)).length;
  const mostrar = dias.length <= 62;

  return (
    <div className="mt-2.5">
      {mostrar && (
        <div className="flex h-7 items-end gap-[2px]" aria-hidden>
          {dias.map((d, i) => {
            const fds = fimDeSemana(d);
            return (
              <motion.span
                key={d}
                title={`${maiuscula(nomeDiaSemana(d))}, ${br(d)}`}
                initial={{ scaleY: 0, opacity: 0 }}
                animate={{ scaleY: 1, opacity: 1 }}
                transition={{ delay: Math.min(i, 40) * 0.012, type: "spring", stiffness: 500, damping: 30 }}
                style={{ originY: 1 }}
                className={`min-w-[3px] flex-1 rounded-[3px] ${
                  fds ? "h-3 bg-zinc-200" : "h-7 bg-gradient-to-t from-emerald-500 to-teal-400"
                }`}
              />
            );
          })}
        </div>
      )}
      <div className="mt-1.5 flex items-center justify-between text-[11px] text-zinc-500 tabular-nums">
        <span>{brCurto(ini)}</span>
        <span className="font-medium text-zinc-700">
          {dias.length} dia{dias.length === 1 ? "" : "s"} · {uteis} úte{uteis === 1 ? "il" : "is"}
        </span>
        <span>{brCurto(fim)}</span>
      </div>
    </div>
  );
}

/* ---------- componente ---------- */

export function SeletorData({ hoje, modo, onModo, dataInicial, dataFim, onChange, desabilitado, amostra }: Props) {
  const id = useId();

  if (!hoje || !dataInicial) {
    return (
      <div className="space-y-2" aria-hidden>
        <div className="h-5 w-36 rounded bg-zinc-100" />
        <div className="h-14 animate-varrer rounded-2xl bg-[linear-gradient(90deg,var(--color-zinc-100),var(--color-zinc-200),var(--color-zinc-100))] bg-[length:200%_100%]" />
      </div>
    );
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

  const atalhos = modo === "dia" ? atalhosDia : modo === "periodo" ? atalhosPeriodo : [];
  const semana = modo === "dia" && fimDeSemana(dataInicial);
  const nDias = diasEntre(dataInicial, dataFim).length;

  return (
    <fieldset disabled={desabilitado} className="min-w-0">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
        <legend className="text-sm font-medium text-zinc-800">Data de aquisição</legend>
        <div role="radiogroup" aria-label="Tipo de data" className="flex rounded-lg bg-zinc-100 p-0.5 text-xs">
          {MODOS.map(({ modo: m, rotulo }) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={modo === m}
              onClick={() => {
                onModo(m);
                if (m === "dia") onChange(dataInicial, dataInicial);
              }}
              className="relative rounded-md px-2.5 py-1 font-medium"
            >
              {modo === m && (
                <motion.span
                  layoutId={`${id}-modo`}
                  aria-hidden
                  className="absolute inset-0 rounded-md bg-white shadow-sm shadow-zinc-900/10"
                  transition={{ type: "spring", stiffness: 500, damping: 36 }}
                />
              )}
              <span className={`relative transition-colors ${modo === m ? "text-zinc-900" : "text-zinc-500 hover:text-zinc-800"}`}>
                {rotulo}
              </span>
            </button>
          ))}
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={modo}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.16 }}
        >
          {modo === "amostra" ? (
            amostra
          ) : modo === "dia" ? (
            <div className="space-y-2">
              <FaixaSemana hoje={hoje} data={dataInicial} onEscolher={(d) => onChange(d, d)} desabilitado={desabilitado} />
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
            <div>
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5">
                <input
                  type="date"
                  aria-label="Data inicial"
                  value={dataInicial}
                  max={dataFim || hoje}
                  onChange={(e) =>
                    e.target.value && onChange(e.target.value, dataFim < e.target.value ? e.target.value : dataFim)
                  }
                  className={campo}
                />
                <CalendarRange className="size-4 text-zinc-300" aria-hidden />
                <input
                  type="date"
                  aria-label="Data fim"
                  value={dataFim}
                  min={dataInicial}
                  max={hoje}
                  onChange={(e) => e.target.value && onChange(dataInicial, e.target.value)}
                  className={campo}
                />
              </div>
              <ReguaPeriodo ini={dataInicial} fim={dataFim} />
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      <div className={atalhos.length ? "mt-2.5 flex flex-wrap gap-1.5" : "hidden"}>
        {atalhos.map((a) => {
          const ativo = a.ini === dataInicial && a.fim === dataFim;
          return (
            <motion.button
              key={a.rotulo}
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={() => onChange(a.ini, a.fim)}
              aria-pressed={ativo}
              className={`relative rounded-full px-3 py-1 text-xs transition-colors ${
                ativo ? "font-medium text-emerald-800" : "text-zinc-600 ring-1 ring-zinc-200 ring-inset hover:bg-zinc-50 hover:ring-zinc-300"
              }`}
            >
              {ativo && (
                <motion.span
                  layoutId={`${id}-atalho`}
                  aria-hidden
                  className="absolute inset-0 rounded-full bg-emerald-50 ring-1 ring-emerald-300 ring-inset"
                  transition={{ type: "spring", stiffness: 500, damping: 36 }}
                />
              )}
              <span className="relative">{a.rotulo}</span>
            </motion.button>
          );
        })}
      </div>

      <AnimatePresence initial={false}>
        {(semana || (modo === "periodo" && nDias > 31)) && (
          <motion.p
            initial={{ opacity: 0, height: 0, marginTop: 0 }}
            animate={{ opacity: 1, height: "auto", marginTop: 10 }}
            exit={{ opacity: 0, height: 0, marginTop: 0 }}
            className="flex items-start gap-1.5 overflow-hidden rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800"
          >
            <TriangleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
            {semana
              ? `${maiuscula(nomeDiaSemana(dataInicial))} é fim de semana. Normalmente não há cessões.`
              : "Períodos longos podem passar do tempo limite do servidor."}
          </motion.p>
        )}
      </AnimatePresence>
    </fieldset>
  );
}
