"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, LoaderCircle, RefreshCw, Search, SearchX, Star, X } from "lucide-react";
import { abreviarFundo, normalizar } from "@/lib/formatos";
import { AvatarFundo } from "@/components/ui/AvatarFundo";

export type Carteira = { id: string; nome: string };

type Props = {
  carteiras: Carteira[] | null;
  atualizando: boolean;
  erro: string | null;
  valor: string;
  onChange: (id: string) => void;
  favoritos: string[];
  onFavorito: (id: string) => void;
  recentes: string[];
  onAtualizar: () => void;
  desabilitado?: boolean;
  inputRef?: React.RefObject<HTMLInputElement | null>;
};

type Item = { carteira: Carteira; secao: string };

function Destaque({ texto, busca }: { texto: string; busca: string }) {
  if (!busca) return <>{texto}</>;
  const i = normalizar(texto).indexOf(normalizar(busca));
  if (i < 0) return <>{texto}</>;
  return (
    <>
      {texto.slice(0, i)}
      <mark className="rounded-[3px] bg-emerald-200/70 px-px text-emerald-950">{texto.slice(i, i + busca.length)}</mark>
      {texto.slice(i + busca.length)}
    </>
  );
}

function Estrela({ ativa }: { ativa: boolean }) {
  return (
    <span className="relative grid place-items-center">
      <AnimatePresence>
        {ativa && (
          <motion.span
            key="anel"
            aria-hidden
            className="absolute size-6 rounded-full border-2 border-amber-300"
            initial={{ scale: 0.3, opacity: 1 }}
            animate={{ scale: 1.6, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
          />
        )}
      </AnimatePresence>
      <motion.span
        key={ativa ? "on" : "off"}
        initial={{ scale: ativa ? 0.3 : 1, rotate: ativa ? -45 : 0 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 500, damping: 14 }}
        className="grid"
      >
        <Star className="size-4" fill={ativa ? "currentColor" : "none"} aria-hidden />
      </motion.span>
    </span>
  );
}

export function FundoCombobox({
  carteiras,
  atualizando,
  erro,
  valor,
  onChange,
  favoritos,
  onFavorito,
  recentes,
  onAtualizar,
  desabilitado,
  inputRef: inputRefExterno,
}: Props) {
  const id = useId();
  const listaId = `${id}-lista`;
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState("");
  const [ativo, setAtivo] = useState(0);
  const inputInterno = useRef<HTMLInputElement>(null);
  const inputRef = inputRefExterno ?? inputInterno;
  const listaRef = useRef<HTMLUListElement>(null);

  const selecionada = carteiras?.find((c) => c.id === valor) ?? null;
  const carregando = carteiras === null;

  const itens: Item[] = useMemo(() => {
    if (!carteiras) return [];
    const q = normalizar(busca.trim());
    if (q) {
      const achados = carteiras.filter(
        (c) => normalizar(c.nome).includes(q) || normalizar(abreviarFundo(c.nome)).includes(q),
      );
      const secao = `${achados.length} resultado${achados.length === 1 ? "" : "s"}`;
      return achados.map((carteira) => ({ carteira, secao }));
    }
    const porId = new Map(carteiras.map((c) => [c.id, c]));
    const fav = favoritos.map((f) => porId.get(f)).filter((c): c is Carteira => !!c);
    const rec = recentes
      .filter((r) => !favoritos.includes(r))
      .map((r) => porId.get(r))
      .filter((c): c is Carteira => !!c)
      .slice(0, 4);
    const usados = new Set([...fav, ...rec].map((c) => c.id));
    return [
      ...fav.map((carteira) => ({ carteira, secao: "Favoritos" })),
      ...rec.map((carteira) => ({ carteira, secao: "Usados recentemente" })),
      ...carteiras.filter((c) => !usados.has(c.id)).map((carteira) => ({ carteira, secao: "Todos os fundos" })),
    ];
  }, [carteiras, busca, favoritos, recentes]);

  useEffect(() => {
    if (!aberto) return;
    listaRef.current?.querySelector(`[data-indice="${ativo}"]`)?.scrollIntoView({ block: "nearest" });
  }, [ativo, aberto]);

  function abrir() {
    if (desabilitado || carregando) return;
    setBusca("");
    const i = itens.findIndex((it) => it.carteira.id === valor);
    setAtivo(i >= 0 ? i : 0);
    setAberto(true);
  }

  function escolher(c: Carteira) {
    onChange(c.id);
    setAberto(false);
    setBusca("");
  }

  function teclas(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!aberto && (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter")) {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) return; // atalho de executar
      e.preventDefault();
      abrir();
      return;
    }
    if (!aberto) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setAtivo((a) => Math.min(a + 1, itens.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setAtivo((a) => Math.max(a - 1, 0));
    } else if (e.key === "Home") {
      e.preventDefault();
      setAtivo(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setAtivo(itens.length - 1);
    } else if (e.key === "Enter") {
      if (e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      const it = itens[ativo];
      if (it) escolher(it.carteira);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setAberto(false);
      setBusca("");
    } else if (e.key === "Tab") {
      setAberto(false);
      setBusca("");
    }
  }

  const textoExibido = aberto ? busca : selecionada ? abreviarFundo(selecionada.nome) : "";
  const mostrarAvatar = selecionada && !aberto;

  return (
    <div className="relative">
      <div className="mb-2 flex items-center justify-between">
        <label htmlFor={id} className="text-sm font-medium text-zinc-800">
          Fundo
        </label>
        <button
          type="button"
          onClick={onAtualizar}
          disabled={atualizando || desabilitado}
          className="group inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-50"
          title="Buscar a lista de fundos de novo no dnways"
        >
          <RefreshCw
            className={`size-3 transition-transform duration-500 ${atualizando ? "animate-spin" : "group-hover:rotate-180"}`}
            aria-hidden
          />
          {atualizando ? "Atualizando…" : "Atualizar lista"}
        </button>
      </div>

      <div
        className={`relative flex h-12 items-center gap-2.5 rounded-xl border bg-white pr-3 pl-2 transition-all duration-200 ${
          aberto
            ? "border-emerald-500 shadow-[0_0_0_4px_rgb(16_185_129/0.12)]"
            : "border-zinc-200 shadow-sm shadow-zinc-900/[0.03] hover:border-zinc-300 hover:shadow-md hover:shadow-zinc-900/5"
        } ${desabilitado ? "pointer-events-none opacity-60" : "cursor-text"}`}
        onClick={() => {
          if (!aberto) {
            abrir();
            inputRef.current?.focus();
          }
        }}
      >
        <span className="grid size-8 shrink-0 place-items-center">
          <AnimatePresence mode="popLayout" initial={false}>
            {carregando ? (
              <motion.span key="c" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <LoaderCircle className="size-4 animate-spin text-zinc-400" aria-hidden />
              </motion.span>
            ) : mostrarAvatar ? (
              <motion.span
                key={`a-${selecionada.id}`}
                initial={{ opacity: 0, scale: 0.5, rotate: -20 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, scale: 0.5 }}
                transition={{ type: "spring", stiffness: 500, damping: 22 }}
              >
                <AvatarFundo nome={selecionada.nome} tamanho="sm" />
              </motion.span>
            ) : (
              <motion.span
                key="s"
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.6 }}
              >
                <Search className="size-4 text-zinc-400" aria-hidden />
              </motion.span>
            )}
          </AnimatePresence>
        </span>
        {carregando ? (
          <span className="h-3 flex-1 animate-varrer rounded-full bg-[linear-gradient(90deg,var(--color-zinc-100),var(--color-zinc-200),var(--color-zinc-100))] bg-[length:200%_100%]" />
        ) : null}
        <input
          ref={inputRef}
          id={id}
          role="combobox"
          aria-expanded={aberto}
          aria-controls={listaId}
          aria-autocomplete="list"
          aria-activedescendant={aberto && itens[ativo] ? `${id}-op-${ativo}` : undefined}
          autoComplete="off"
          spellCheck={false}
          disabled={desabilitado || carregando}
          placeholder={carregando ? "" : "Buscar fundo pelo nome"}
          value={textoExibido}
          title={selecionada?.nome}
          onBlur={() => {
            setAberto(false);
            setBusca("");
          }}
          onChange={(e) => {
            setBusca(e.target.value);
            setAtivo(0);
            if (!aberto) setAberto(true);
          }}
          onKeyDown={teclas}
          className={`h-full min-w-0 bg-transparent text-sm font-medium text-zinc-900 outline-none placeholder:font-normal placeholder:text-zinc-400 disabled:cursor-not-allowed ${
            carregando ? "w-0" : "flex-1"
          }`}
        />
        <AnimatePresence>
          {selecionada && !aberto && !desabilitado && (
            <motion.button
              type="button"
              aria-label="Limpar fundo"
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.6 }}
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.stopPropagation();
                onChange("");
                inputRef.current?.focus();
              }}
              className="rounded-md p-1 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700"
            >
              <X className="size-3.5" aria-hidden />
            </motion.button>
          )}
        </AnimatePresence>
        <motion.span animate={{ rotate: aberto ? 180 : 0 }} transition={{ type: "spring", stiffness: 400, damping: 25 }}>
          <ChevronDown className="size-4 shrink-0 text-zinc-400" aria-hidden />
        </motion.span>
      </div>

      <AnimatePresence>
        {erro && (
          <motion.p
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-1.5 text-xs text-rose-600"
          >
            {erro}
          </motion.p>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {aberto && (
          <motion.ul
            ref={listaRef}
            id={listaId}
            role="listbox"
            aria-label="Fundos"
            layoutScroll
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98, transition: { duration: 0.12 } }}
            transition={{ type: "spring", stiffness: 520, damping: 34 }}
            style={{ transformOrigin: "top center" }}
            className="rolagem-fina absolute z-30 mt-2 max-h-80 w-full overflow-auto rounded-2xl border border-zinc-200/80 bg-white/95 p-1.5 shadow-2xl shadow-zinc-900/15 backdrop-blur-xl"
          >
            {itens.length === 0 && (
              <li className="flex flex-col items-center gap-2 px-3 py-8 text-center text-sm text-zinc-500">
                <SearchX className="size-6 text-zinc-300" aria-hidden />
                Nenhum fundo com “{busca}”.
              </li>
            )}
            {itens.map((it, i) => {
              const novaSecao = i === 0 || itens[i - 1].secao !== it.secao;
              const fav = favoritos.includes(it.carteira.id);
              const curto = abreviarFundo(it.carteira.nome);
              const escolhido = it.carteira.id === valor;
              return (
                <li key={`${it.secao}-${it.carteira.id}`} role="presentation">
                  {novaSecao && (
                    <div className="sticky -top-1.5 z-10 -mx-1.5 bg-white/90 px-3.5 pt-2.5 pb-1 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase backdrop-blur">
                      {it.secao}
                    </div>
                  )}
                  <div
                    id={`${id}-op-${i}`}
                    data-indice={i}
                    role="option"
                    aria-selected={escolhido}
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setAtivo(i)}
                    onClick={() => escolher(it.carteira)}
                    className="group/op relative flex cursor-pointer items-center gap-2.5 rounded-xl px-2 py-2 text-sm"
                  >
                    {i === ativo && (
                      <motion.span
                        layoutId={`${id}-ativo`}
                        aria-hidden
                        className="absolute inset-0 rounded-xl bg-zinc-100"
                        transition={{ type: "spring", stiffness: 700, damping: 45 }}
                      />
                    )}
                    <AvatarFundo nome={it.carteira.nome} tamanho="sm" className="relative" />
                    <span className="relative min-w-0 flex-1">
                      <span className={`block truncate ${escolhido ? "font-semibold text-emerald-800" : "text-zinc-800"}`}>
                        <Destaque texto={curto} busca={busca.trim()} />
                      </span>
                      {curto !== it.carteira.nome && (
                        <span className="block truncate text-xs text-zinc-400">{it.carteira.nome}</span>
                      )}
                    </span>
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label={fav ? "Remover dos favoritos" : "Adicionar aos favoritos"}
                      title={fav ? "Remover dos favoritos" : "Fixar no topo"}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={(e) => {
                        e.stopPropagation();
                        onFavorito(it.carteira.id);
                      }}
                      className={`relative rounded-lg p-1.5 transition ${
                        fav
                          ? "text-amber-500 hover:bg-amber-50"
                          : `text-zinc-300 hover:bg-white hover:text-amber-500 ${i === ativo ? "opacity-100" : "opacity-0 group-hover/op:opacity-100"}`
                      }`}
                    >
                      <Estrela ativa={fav} />
                    </button>
                  </div>
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
