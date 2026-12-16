"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * useState que persiste no localStorage. O valor salvo só é lido depois de
 * montar, para o HTML do servidor e o do navegador começarem iguais.
 */
export function useArmazenado<T>(chave: string, inicial: T) {
  const [valor, setValor] = useState<T>(inicial);
  const [carregado, setCarregado] = useState(false);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    try {
      const salvo = localStorage.getItem(chave);
      if (salvo !== null) setValor(JSON.parse(salvo) as T);
    } catch {
      /* valor corrompido: fica o inicial */
    }
    setCarregado(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [chave]);

  const atualizar = useCallback(
    (novo: T | ((atual: T) => T)) => {
      setValor((atual) => {
        const proximo = typeof novo === "function" ? (novo as (a: T) => T)(atual) : novo;
        try {
          localStorage.setItem(chave, JSON.stringify(proximo));
        } catch {
          /* armazenamento cheio ou bloqueado */
        }
        return proximo;
      });
    },
    [chave],
  );

  return [valor, atualizar, carregado] as const;
}
