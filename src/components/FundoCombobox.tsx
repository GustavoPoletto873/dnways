"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ChevronDown, LoaderCircle, RefreshCw, Search, Star, X } from "lucide-react";
import { abreviarFundo, normalizar } from "@/lib/formatos";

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
      <mark className="rounded-sm bg-emerald-100 text-emerald-900">{texto.slice(i, i + busca.length)}</mark>
      {texto.slice(i + busca.length)}
    </>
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
      return carteiras
        .filter((c) => normalizar(c.nome).includes(q) || normalizar(abreviarFundo(c.nome)).includes(q))
        .map((carteira) => ({ carteira, secao: "Resultados" }));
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

  return (
    <div className="relative">
      <div className="mb-1.5 flex items-center justify-between">
        <label htmlFor={id} className="text-sm font-medium text-zinc-800">
          Fundo
        </label>
        <button
          type="button"
          onClick={onAtualizar}
          disabled={atualizando || desabilitado}
          className="inline-flex items-center gap-1 rounded text-xs text-zinc-500 hover:text-zinc-900 disabled:opacity-50"
          title="Buscar a lista de fundos de novo no dnways"
        >
          <RefreshCw className={`size-3 ${atualizando ? "animate-spin" : ""}`} aria-hidden />
          {atualizando ? "Atualizando..." : "Atualizar lista"}
        </button>
      </div>

      <div
        className={`group flex h-11 items-center gap-2 rounded-lg border bg-white px-3 transition ${
          aberto ? "border-emerald-600 ring-4 ring-emerald-600/10" : "border-zinc-300 hover:border-zinc-400"
        } ${desabilitado ? "bg-zinc-50 opacity-70" : ""}`}
        onClick={() => {
          if (!aberto) {
            abrir();
            inputRef.current?.focus();
          }
        }}
      >
        {carregando ? (
          <LoaderCircle className="size-4 shrink-0 animate-spin text-zinc-400" aria-hidden />
        ) : (
          <Search className="size-4 shrink-0 text-zinc-400" aria-hidden />
        )}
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
          placeholder={carregando ? "Carregando fundos do dnways..." : "Buscar fundo pelo nome"}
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
          className="h-full min-w-0 flex-1 bg-transparent text-sm text-zinc-900 outline-none placeholder:text-zinc-400 disabled:cursor-not-allowed"
        />
        {selecionada && !aberto && !desabilitado && (
          <button
            type="button"
            aria-label="Limpar fundo"
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.stopPropagation();
              onChange("");
              inputRef.current?.focus();
            }}
            className="rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
          >
            <X className="size-4" aria-hidden />
          </button>
        )}
        <ChevronDown
          className={`size-4 shrink-0 text-zinc-400 transition ${aberto ? "rotate-180" : ""}`}
          aria-hidden
        />
      </div>

      {erro && <p className="mt-1.5 text-xs text-red-600">{erro}</p>}

      {aberto && (
        <ul
          ref={listaRef}
          id={listaId}
          role="listbox"
          aria-label="Fundos"
          className="absolute z-30 mt-1.5 max-h-80 w-full overflow-auto rounded-lg border border-zinc-200 bg-white py-1 shadow-xl shadow-zinc-900/10"
        >
          {itens.length === 0 && (
            <li className="px-3 py-6 text-center text-sm text-zinc-500">
              Nenhum fundo com “{busca}”.
            </li>
          )}
          {itens.map((it, i) => {
            const novaSecao = i === 0 || itens[i - 1].secao !== it.secao;
            const fav = favoritos.includes(it.carteira.id);
            const curto = abreviarFundo(it.carteira.nome);
            return (
              <li key={`${it.secao}-${it.carteira.id}`} role="presentation">
                {novaSecao && (
                  <div className="px-3 pb-1 pt-2.5 text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                    {it.secao}
                  </div>
                )}
                <div
                  id={`${id}-op-${i}`}
                  data-indice={i}
                  role="option"
                  aria-selected={it.carteira.id === valor}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setAtivo(i)}
                  onClick={() => escolher(it.carteira)}
                  className={`group/op mx-1 flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-sm ${
                    i === ativo ? "bg-zinc-100" : ""
                  } ${it.carteira.id === valor ? "font-medium text-emerald-800" : "text-zinc-800"}`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">
                      <Destaque texto={curto} busca={busca.trim()} />
                    </span>
                    {curto !== it.carteira.nome && (
                      <span className="block truncate text-xs font-normal text-zinc-400">{it.carteira.nome}</span>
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
                    className={`rounded p-1 transition ${
                      fav ? "text-amber-500" : "text-zinc-300 opacity-0 hover:text-amber-500 group-hover/op:opacity-100"
                    } ${i === ativo ? "opacity-100" : ""}`}
                  >
                    <Star className="size-4" fill={fav ? "currentColor" : "none"} aria-hidden />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
