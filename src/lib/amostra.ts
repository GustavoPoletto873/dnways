/**
 * Lê a planilha da amostra (.xlsx) no navegador e tira as datas da coluna
 * DATA_AQUISICAO (e o NOME_FUNDO, quando existe). A planilha não sai do
 * computador: só as datas vão para o robô.
 *
 * Um .xlsx é um .zip de XMLs. Para não trazer uma biblioteca de Excel inteira,
 * lemos só o que importa com o JSZip, que o app já usa para montar o .zip.
 * Sem imports com "@/" para dar para testar com o node direto.
 */

export class ErroAmostra extends Error {}

export type DataAmostra = { data: string; titulos: number };

export type LeituraAmostra = {
  aba: string;
  linhaCabecalho: number;
  /** Linhas com algum dado abaixo do cabeçalho. */
  titulos: number;
  /** Datas distintas (yyyy-mm-dd), em ordem, com quantos títulos cada uma tem. */
  datas: DataAmostra[];
  /** Linhas com valor na coluna que não é data (até 5 exemplos). */
  invalidas: { linha: number; valor: string }[];
  totalInvalidas: number;
  /** Linhas com dados, mas sem DATA_AQUISICAO. */
  semData: number;
  /** Valores distintos de NOME_FUNDO, do mais frequente para o menos. */
  fundos: string[];
};

const COLUNAS_DATA = new Set(["DATA_AQUISICAO", "DATA_DE_AQUISICAO", "DT_AQUISICAO"]);
const COLUNAS_FUNDO = new Set(["NOME_FUNDO", "FUNDO"]);
const LINHAS_PROCURA_CABECALHO = 30;

/* ---------- XML mínimo ---------- */

const ENTIDADES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

function decodificar(s: string) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] !== "#") return ENTIDADES[e] ?? m;
    const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return Number.isFinite(n) ? String.fromCodePoint(n) : m;
  });
}

/** Tira prefixos de namespace das tags (<x:row> → <row>), que alguns geradores usam. */
function semPrefixo(xml: string) {
  return xml.replace(/<(\/?)[A-Za-z_][\w.-]*:/g, "<$1");
}

function atributo(attrs: string, nome: string): string | null {
  const m = new RegExp(`(?:^|\\s)${nome}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(attrs);
  return m ? decodificar(m[1] ?? m[2] ?? "") : null;
}

/** Junta os <t> de um <si>/<is> (texto com formatação vem em vários pedaços), sem a parte fonética. */
function juntarTextos(xml: string) {
  let s = "";
  for (const m of xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, "").matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)) {
    s += decodificar(m[1]);
  }
  return s;
}

function indiceColuna(ref: string) {
  let n = 0;
  for (const ch of ref) {
    const c = ch.charCodeAt(0);
    if (c < 65 || c > 90) break;
    n = n * 26 + (c - 64);
  }
  return n - 1;
}

type Celula = { n: number } | { s: string };

/** Linhas da aba como mapas coluna → valor (gerador: quem chama pode parar no meio). */
function* linhasDaAba(xml: string, compartilhadas: string[]): Generator<{ numero: number; celulas: Map<number, Celula> }> {
  let numero = 0;
  for (const mLinha of xml.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const r = atributo(mLinha[1], "r");
    numero = r ? parseInt(r, 10) : numero + 1;
    const celulas = new Map<number, Celula>();
    let coluna = -1;
    for (const mCel of (mLinha[2] ?? "").matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = atributo(mCel[1], "r");
      coluna = ref ? indiceColuna(ref) : coluna + 1;
      const corpo = mCel[2];
      if (!corpo) continue;
      const tipo = atributo(mCel[1], "t");
      const v = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(corpo)?.[1];
      let valor: Celula | null = null;
      if (tipo === "s") {
        const s = v !== undefined ? compartilhadas[parseInt(v, 10)] : undefined;
        if (s !== undefined) valor = { s };
      } else if (tipo === "inlineStr") {
        valor = { s: juntarTextos(corpo) };
      } else if (tipo === "str" || tipo === "d" || tipo === "e" || tipo === "b") {
        if (v !== undefined) valor = { s: decodificar(v) };
      } else if (v !== undefined && v.trim() !== "") {
        const n = Number(v);
        valor = Number.isFinite(n) ? { n } : { s: decodificar(v) };
      }
      if (valor && ("n" in valor || valor.s.trim() !== "")) celulas.set(coluna, valor);
    }
    yield { numero, celulas };
  }
}

/* ---------- datas ---------- */

function normalizarCabecalho(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toUpperCase()
    .replace(/[\s.\-/]+/g, "_");
}

function iso(ano: number, mes: number, dia: number): string | null {
  if (ano < 1950 || ano > 2100 || mes < 1 || mes > 12 || dia < 1) return null;
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  if (d.getUTCMonth() !== mes - 1) return null; // 31/02 etc.
  return d.toISOString().slice(0, 10);
}

function serialParaISO(n: number, data1904: boolean): string | null {
  // Datas do Excel são dias desde 30/12/1899 (ou 01/01/1904); a fração é a hora.
  if (n < 18000 || n > 75000) return null; // fora de ~1950–2100: não é data
  const base = data1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30);
  return new Date(base + Math.floor(n + 1e-7) * 86_400_000).toISOString().slice(0, 10);
}

function textoParaISO(s: string, data1904: boolean): string | null {
  const t = s.trim();
  let m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\b/.exec(t);
  if (m) return iso(+m[3], +m[2], +m[1]);
  m = /^(\d{4})-(\d{1,2})-(\d{1,2})\b/.exec(t);
  if (m) return iso(+m[1], +m[2], +m[3]);
  if (/^\d+(\.\d+)?$/.test(t)) return serialParaISO(Number(t), data1904);
  return null;
}

/* ---------- leitura ---------- */

export async function lerAmostra(dados: ArrayBuffer | Uint8Array): Promise<LeituraAmostra> {
  const { default: JSZip } = await import("jszip");
  let zip: InstanceType<typeof JSZip>;
  try {
    zip = await JSZip.loadAsync(dados);
  } catch {
    throw new ErroAmostra(
      "Não consegui abrir o arquivo. Envie a planilha da amostra em Excel (.xlsx); se ela estiver em .xls, salve como .xlsx antes.",
    );
  }
  const ler = async (caminho: string) => {
    const f = zip.file(caminho);
    return f ? semPrefixo(await f.async("string")) : null;
  };

  const workbook = await ler("xl/workbook.xml");
  if (!workbook) throw new ErroAmostra("Esse arquivo não parece uma planilha do Excel (.xlsx).");
  const data1904 = /<workbookPr\b[^>]*\bdate1904\s*=\s*["'](?:1|true)["']/i.test(workbook);

  // Abas na ordem do arquivo → caminho do XML de cada uma.
  const rels = (await ler("xl/_rels/workbook.xml.rels")) ?? "";
  const alvos = new Map<string, string>();
  for (const m of rels.matchAll(/<Relationship\b([^>]*?)\/?>/g)) {
    const id = atributo(m[1], "Id");
    const alvo = atributo(m[1], "Target");
    if (id && alvo) alvos.set(id, alvo.startsWith("/") ? alvo.slice(1) : `xl/${alvo.replace(/^\.\//, "")}`);
  }
  const abas: { nome: string; caminho: string }[] = [];
  for (const m of workbook.matchAll(/<sheet\b([^>]*?)\/?>/g)) {
    const rid = /\s(?:[\w.-]+:)?id\s*=\s*"([^"]*)"/.exec(m[1])?.[1];
    const caminho = rid ? alvos.get(rid) : undefined;
    if (caminho && zip.file(caminho)) abas.push({ nome: atributo(m[1], "name") ?? "", caminho });
  }
  if (abas.length === 0) {
    zip.forEach((caminho) => {
      if (/^xl\/worksheets\/[^/]+\.xml$/.test(caminho)) abas.push({ nome: caminho.split("/").pop()!, caminho });
    });
  }

  const ss = await ler("xl/sharedStrings.xml");
  const compartilhadas = ss
    ? Array.from(ss.matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g), (m) => (m[1] ? juntarTextos(m[1]) : ""))
    : [];

  // A primeira aba com a coluna e com datas é a amostra; abas com a coluna vazia ficam para a mensagem de erro.
  let erroAba: string | null = null;
  for (const aba of abas) {
    const xml = await ler(aba.caminho);
    if (!xml) continue;

    let cabecalho: { linha: number; data: number; fundo: number | null } | null = null;
    const contagem = new Map<string, number>();
    const fundos = new Map<string, number>();
    const invalidas: { linha: number; valor: string }[] = [];
    let totalInvalidas = 0;
    let titulos = 0;
    let semData = 0;

    for (const { numero, celulas } of linhasDaAba(xml, compartilhadas)) {
      if (!cabecalho) {
        if (numero > LINHAS_PROCURA_CABECALHO) break;
        let data = -1;
        let fundo: number | null = null;
        for (const [col, v] of celulas) {
          if (!("s" in v)) continue;
          const nome = normalizarCabecalho(v.s);
          if (data < 0 && COLUNAS_DATA.has(nome)) data = col;
          if (fundo === null && COLUNAS_FUNDO.has(nome)) fundo = col;
        }
        if (data >= 0) cabecalho = { linha: numero, data, fundo };
        continue;
      }
      if (celulas.size === 0) continue;
      titulos++;
      const v = celulas.get(cabecalho.data);
      if (cabecalho.fundo !== null) {
        const f = celulas.get(cabecalho.fundo);
        const nome = f && "s" in f ? f.s.trim().replace(/\s+/g, " ") : "";
        if (/[A-Za-z]/.test(nome)) fundos.set(nome, (fundos.get(nome) ?? 0) + 1); // ignora "-" e afins
      }
      if (!v) {
        semData++;
        continue;
      }
      const data = "n" in v ? serialParaISO(v.n, data1904) : textoParaISO(v.s, data1904);
      if (!data) {
        totalInvalidas++;
        if (invalidas.length < 5) invalidas.push({ linha: numero, valor: "n" in v ? String(v.n) : v.s.trim() });
        continue;
      }
      contagem.set(data, (contagem.get(data) ?? 0) + 1);
    }

    if (!cabecalho) continue;
    if (contagem.size === 0) {
      erroAba ??= totalInvalidas
        ? `A coluna DATA_AQUISICAO da aba "${aba.nome}" não tem datas que eu reconheça (ex.: "${invalidas[0].valor}" na linha ${invalidas[0].linha}).`
        : `A coluna DATA_AQUISICAO da aba "${aba.nome}" está vazia: a amostra não tem títulos.`;
      continue;
    }
    return {
      aba: aba.nome,
      linhaCabecalho: cabecalho.linha,
      titulos,
      datas: [...contagem].map(([data, n]) => ({ data, titulos: n })).sort((a, b) => a.data.localeCompare(b.data)),
      invalidas,
      totalInvalidas,
      semData,
      // o mais frequente primeiro
      fundos: [...fundos].sort((a, b) => b[1] - a[1]).map(([nome]) => nome),
    };
  }

  throw new ErroAmostra(
    erroAba ?? "Não achei a coluna DATA_AQUISICAO em nenhuma aba. Confira se é a planilha da amostra.",
  );
}

/* ---------- qual carteira do dnways é o fundo da amostra ---------- */

// Palavras que quase todo nome de fundo tem: não ajudam a diferenciar.
const GENERICAS = new Set(
  (
    "FUNDO FUNDOS DE DO DA DOS DAS EM E INVESTIMENTO INVESTIMENTOS INVENTIMENTO DIREITOS DIREITO CREDITORIOS CREDITORIO " +
    "FIDC FIC FICFIDC FIAGRO RESP RESPONSABILIDADE LIMITADA LTDA ILIMITADA NP NAO PADRONIZADO PADRONIZADOS CLASSE " +
    "UNICA MULTISSETORIAL MULT MULTI LP SUB SUBORDINADA SENIOR MEZANINO CIA RL RI"
  ).split(" "),
);

function palavras(nome: string) {
  return new Set(
    nome
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, " ")
      .split(" ")
      .filter((p) => p && !GENERICAS.has(p)),
  );
}

/** Nome do fundo tirado do nome do arquivo ("Amostra_<CNPJ>_<NOME>_<AAAAMMDD>.xlsx"). */
export function fundoDoNomeArquivo(arquivo: string) {
  return arquivo
    .replace(/\.[^.]+$/, "")
    .replace(/^amostra/i, "")
    .replace(/\b\d{14}\b|\b\d{8}\b/g, " ")
    .replace(/[_]+/g, " ")
    .trim();
}

/**
 * Carteira cujo nome bate com o fundo da amostra. Só responde quando a
 * semelhança é alta e não há empate, para não escolher o fundo errado.
 */
export function carteiraDaAmostra<T extends { id: string; nome: string }>(fundo: string, carteiras: T[]): T | null {
  // "FIDC PLANNER 3658 - RAT FIDC RL": o começo é o código interno da Planner, não o nome do fundo.
  const alvo = palavras(fundo.replace(/^\s*(?:FIDC\s+)?PLANNER\s+\d+\s*-\s*/i, ""));
  if (alvo.size === 0) return null;
  const notas = carteiras
    .map((c) => {
      const p = palavras(c.nome);
      let comuns = 0;
      for (const x of p) if (alvo.has(x)) comuns++;
      const uniao = p.size + alvo.size - comuns;
      return { c, nota: uniao ? comuns / uniao : 0 };
    })
    .sort((a, b) => b.nota - a.nota);
  const [melhor, segundo] = notas;
  if (!melhor || melhor.nota < 0.5) return null;
  if (segundo && melhor.nota - segundo.nota < 0.2) return null;
  return melhor.c;
}
