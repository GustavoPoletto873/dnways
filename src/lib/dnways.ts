import "server-only";
import type { Browser, Page } from "playwright-core";
import type { CargaInfo, EventoAutomacao } from "./protocolo";

/**
 * Automação do REC | Planner (rec.dnways.com).
 *
 * Fluxo: login → Lançamento > Importação e Monitor de Cessões → aba "Cargas"
 * → filtra carteira / tipo "Todos" / datas → Consultar → para cada carga:
 * menu ⋮ → Anexos → baixa todos os arquivos da coluna "Ações".
 *
 * A grade de cargas tem ações destrutivas (Excluir, Aprovar, Reprovar...).
 * Aqui só clicamos em: Consultar, ⋮, Anexos, Download e Fechar. Todos os
 * seletores abaixo são exatos para não atingir outros botões por engano.
 */

const BASE_URL = (process.env.DNWAYS_URL || "https://rec.dnways.com/Planner").replace(/\/+$/, "");
const CARGA_URL = `${BASE_URL}/Importacao/Carga`;

const SEL = {
  login: "#Login",
  senha: "#Senha",
  entrar: 'button[type="submit"]',
  abaCargas: 'a.nav-link[href="#tab-3"]',
  carteira: "#idCarteiraConsultaImportacao",
  tipoArquivo: "#tipoArquivoImportacao",
  dataInicial: "#dataInicialImportacao",
  dataFim: "#dataFimImportacao",
  consultar: '#tab-3 button[onclick="consultaImportacoes()"]',
  grid: "#conteudoGridImportados",
  linha: "#conteudoGridImportados tr.gc-linha",
  kebab: "button.gc-kebab",
  // Menu flutuante criado no <body>. O "(" evita pegar "Reembolsos"
  // (abrirModalDocumentosUploadReembolso).
  menuAnexos: '.gc-menu button.gc-mi[onclick^="abrirModalDocumentosUpload("]',
  modal: "#myModalSmall",
  tabelaAnexos: "#myModalSmall #tblUploadDocumentos",
  botaoDownload: '#myModalSmall #tblUploadDocumentos button[onclick^="downloadArquivoImportado("]',
  fecharModal: '#myModalSmall .modal-footer button[data-dismiss="modal"]',
} as const;

export type Carteira = { id: string; nome: string };

export type ArquivoBaixado = {
  /** Carga de origem (posição na grade, a partir de 1). */
  indice: number;
  /** Caminho dentro do ZIP (pasta da carga + nome do arquivo). */
  caminho: string;
  nome: string;
  dados: Buffer;
};

export class ErroAutomacao extends Error {}

function credenciais() {
  const usuario = process.env.DNWAYS_USER;
  const senha = process.env.DNWAYS_PASS;
  if (!usuario || !senha) {
    throw new ErroAutomacao(
      "Credenciais do dnways não configuradas. Defina DNWAYS_USER e DNWAYS_PASS nas variáveis de ambiente.",
    );
  }
  return { usuario, senha };
}

export async function abrirNavegador(): Promise<Browser> {
  const { chromium } = await import("playwright-core");
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    const serverless = (await import("@sparticuz/chromium")).default;
    return chromium.launch({
      args: serverless.args,
      executablePath: await serverless.executablePath(),
      headless: true,
    });
  }
  // Local: usa o Chromium instalado por `npx playwright install chromium`.
  return chromium.launch({ headless: process.env.HEADLESS !== "false" });
}

async function login(page: Page) {
  const { usuario, senha } = credenciais();
  await page.goto(BASE_URL, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await page.fill(SEL.login, usuario);
  await page.fill(SEL.senha, senha);
  await Promise.all([
    page.waitForURL((url) => !/\/Login/i.test(url.pathname) && url.pathname !== new URL(BASE_URL).pathname, {
      timeout: 30_000,
    }).catch(() => null),
    page.click(SEL.entrar),
  ]);
  await page.waitForLoadState("domcontentloaded");
  if (await page.locator(SEL.senha).isVisible().catch(() => false)) {
    const msg = (await page.locator(".validation-summary-errors, .alert-danger, .text-danger").allInnerTexts().catch(() => []))
      .join(" ")
      .trim();
    throw new ErroAutomacao(`Não foi possível entrar no dnways. ${msg || "Confira usuário e senha."}`);
  }
}

async function abrirAbaCargas(page: Page) {
  await page.goto(CARGA_URL, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await page.waitForSelector(SEL.abaCargas, { timeout: 60_000 });
  // Deixa terminar as requisições que a página dispara ao abrir.
  await page.waitForLoadState("networkidle", { timeout: 30_000 }).catch(() => null);
  await page.click(SEL.abaCargas);
  await page.waitForSelector(SEL.dataInicial, { state: "visible", timeout: 30_000 });
}

export async function listarCarteiras(): Promise<Carteira[]> {
  const browser = await abrirNavegador();
  try {
    const page = await browser.newPage();
    await login(page);
    await abrirAbaCargas(page);
    const opcoes = await page.$$eval(`${SEL.carteira} option`, (els) =>
      els.map((o) => ({ id: (o as HTMLOptionElement).value, nome: (o.textContent || "").trim() })),
    );
    return opcoes.filter((o) => o.id && o.id !== "0");
  } finally {
    await browser.close();
  }
}

/**
 * Depois da consulta a página insere a grade e logo em seguida a reorganiza
 * no navegador (as linhas somem e voltam). Espera até a quantidade de linhas
 * bater com o chip "Todas N" e ficar igual por ~1 s. Devolve N.
 */
async function esperarGradeEstavel(page: Page): Promise<number | null> {
  const limite = Date.now() + 60_000;
  let anterior = "";
  let iguais = 0;
  let esperado: number | null = null;
  while (Date.now() < limite) {
    const estado = await page.evaluate(
      ({ grid, linha }) => {
        const el = document.querySelector(grid);
        const b = el?.querySelector('.gc-filas .gc-chip[data-fila=""] b');
        const n = parseInt((b?.textContent || "").replace(/\D/g, ""), 10);
        return {
          esperado: Number.isFinite(n) ? n : null,
          linhas: document.querySelectorAll(linha).length,
          tamanho: el?.innerHTML.length ?? 0,
        };
      },
      { grid: SEL.grid, linha: SEL.linha },
    );
    esperado = estado.esperado;
    const chave = `${estado.linhas}:${estado.tamanho}`;
    iguais = chave === anterior ? iguais + 1 : 0;
    anterior = chave;
    const bate = esperado === null ? true : estado.linhas === esperado;
    if (bate && iguais >= 3) return esperado;
    await page.waitForTimeout(300);
  }
  return esperado;
}

function limparNome(nome: string) {
  return nome.replace(/[<>:"/\\|?*\u0000-\u001f]+/g, "_").replace(/\s+/g, " ").trim().slice(0, 120) || "arquivo";
}

/** Garante nomes únicos dentro do ZIP: "a.pdf", "a (2).pdf"... */
function nomeUnico(usados: Set<string>, caminho: string) {
  if (!usados.has(caminho.toLowerCase())) {
    usados.add(caminho.toLowerCase());
    return caminho;
  }
  const ponto = caminho.lastIndexOf(".");
  const barra = caminho.lastIndexOf("/");
  const [base, ext] = ponto > barra ? [caminho.slice(0, ponto), caminho.slice(ponto)] : [caminho, ""];
  for (let i = 2; ; i++) {
    const c = `${base} (${i})${ext}`;
    if (!usados.has(c.toLowerCase())) {
      usados.add(c.toLowerCase());
      return c;
    }
  }
}

export type ParametrosDownload = {
  carteiraId: string;
  dataInicial: string; // yyyy-mm-dd
  dataFim: string; // yyyy-mm-dd
};

export async function baixarAnexos(
  params: ParametrosDownload,
  emitir: (e: EventoAutomacao) => void,
  arquivo: (a: ArquivoBaixado) => void,
  deveParar: () => boolean = () => false,
): Promise<{ cargas: number; processadas: number; arquivos: number }> {
  const browser = await abrirNavegador();
  let totalArquivos = 0;
  try {
    const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1600, height: 1000 } });
    context.setDefaultTimeout(60_000);
    const page = await context.newPage();

    emitir({ tipo: "fase", fase: "login" });
    emitir({ tipo: "log", mensagem: "Entrando no dnways..." });
    await login(page);

    emitir({ tipo: "fase", fase: "abrindo" });
    emitir({ tipo: "log", mensagem: "Abrindo Importação e Monitor de Cessões › Cargas..." });
    await abrirAbaCargas(page);

    // Carteira (select2: altera o <select> escondido e dispara o change).
    const nomeCarteira = await page.evaluate(
      ({ sel, id }) => {
        const select = document.querySelector<HTMLSelectElement>(sel);
        const opt = select && Array.from(select.options).find((o) => o.value === id);
        if (!select || !opt) return null;
        // @ts-expect-error jQuery da página
        window.jQuery(select).val(id).trigger("change");
        return (opt.textContent || "").trim();
      },
      { sel: SEL.carteira, id: params.carteiraId },
    );
    if (!nomeCarteira) throw new ErroAutomacao(`Carteira ${params.carteiraId} não encontrada no dnways.`);

    await page.selectOption(SEL.tipoArquivo, "todos");
    await page.fill(SEL.dataInicial, params.dataInicial);
    await page.fill(SEL.dataFim, params.dataFim);

    emitir({ tipo: "fase", fase: "consultando" });
    emitir({
      tipo: "log",
      mensagem: `Consultando ${nomeCarteira} de ${br(params.dataInicial)} a ${br(params.dataFim)}...`,
    });
    // Marca a grade para saber quando o resultado novo for inserido. (O
    // "carregando" da página é um toggle compartilhado e não é confiável.)
    await page.evaluate((sel) => {
      const el = document.querySelector(sel);
      if (el) el.innerHTML = '<div id="__aguardando_consulta"></div>';
    }, SEL.grid);
    const resposta = page.waitForResponse((r) => r.url().includes("/Importacao/ConsultaGridImportados"), {
      timeout: 120_000,
    });
    await page.click(SEL.consultar);
    const r = await resposta;
    if (!r.ok()) throw new ErroAutomacao(`O dnways recusou a consulta (HTTP ${r.status()}).`);
    await r.finished();
    await page.waitForFunction(
      (sel) => {
        const el = document.querySelector(sel);
        return !!el && !el.querySelector("#__aguardando_consulta") && el.children.length > 0;
      },
      SEL.grid,
      { timeout: 60_000 },
    );
    const esperado = await esperarGradeEstavel(page);

    // A grade agrupa por carteira em acordeão; abre todos os grupos.
    await page.evaluate(() => {
      // @ts-expect-error jQuery da página
      const $ = window.jQuery;
      $("#conteudoGridImportados .panel-collapse").addClass("show in").css("height", "");
    });

    const linhas = page.locator(SEL.linha);
    const lista: CargaInfo[] = await page.$$eval(SEL.linha, (trs) =>
      trs.map((tr, i) => {
        const chk = tr.querySelector<HTMLInputElement>("input.checkLine");
        const tipo = (tr.querySelector(".gc-tipo")?.textContent || "").split("·")[0].trim();
        return {
          indice: i + 1,
          idHeader: chk?.id || "",
          arquivoCarga: chk?.dataset.nomeArquivo || "",
          dataGravacao: chk?.dataset.datagrava || "",
          layout: tipo,
          nominal: (tr.querySelector(".gc-valores .gc-val-num")?.textContent || "").trim(),
          temAnexos: !!tr.querySelector('.gc-acoes button[onclick^="abrirModalDocumentosUpload("]'),
        };
      }),
    );
    const total = lista.length;
    if (esperado !== null && total !== esperado) {
      emitir({
        tipo: "log",
        nivel: "aviso",
        mensagem: `O dnways informa ${esperado} carga(s), mas só ${total} apareceram na grade.`,
      });
    }
    emitir({ tipo: "cargas", carteira: nomeCarteira, lista });
    if (total === 0) {
      if (process.env.DEBUG_DNWAYS) {
        const texto = await page.locator(SEL.grid).innerText().catch(() => "");
        emitir({ tipo: "log", mensagem: `[debug] post=${r.request().postData()} grid=${texto.slice(0, 300)}` });
        await page.screenshot({ path: process.env.DEBUG_DNWAYS, fullPage: true }).catch(() => null);
      }
      emitir({ tipo: "log", mensagem: "Nenhuma carga encontrada para esse filtro." });
      return { cargas: 0, processadas: 0, arquivos: 0 };
    }
    const comAnexos = lista.filter((c) => c.temAnexos).length;
    emitir({
      tipo: "log",
      mensagem: `${total} carga(s) encontrada(s), ${comAnexos} com a opção Anexos.`,
    });
    emitir({ tipo: "fase", fase: "baixando" });

    const usados = new Set<string>();
    let processadas = 0;

    for (let i = 0; i < total; i++) {
      const carga = lista[i];
      if (deveParar()) {
        for (let k = i; k < total; k++) {
          emitir({ tipo: "carga-fim", indice: k + 1, status: "nao-processada", anexos: 0 });
        }
        emitir({
          tipo: "log",
          nivel: "aviso",
          mensagem: `Tempo limite do servidor chegando: parei em ${i} de ${total} cargas. Rode de novo com um período menor para pegar o restante.`,
        });
        break;
      }

      // Algumas cargas (ex.: arquivos de Baixa) não têm "Anexos" no menu.
      if (!carga.temAnexos) {
        emitir({ tipo: "carga-fim", indice: carga.indice, status: "sem-opcao", anexos: 0 });
        processadas++;
        continue;
      }

      emitir({ tipo: "carga-inicio", indice: carga.indice });
      const pasta = limparNome(
        `${carga.dataGravacao.split("/").reverse().join("-")} - Carga ${carga.idHeader}${
          carga.arquivoCarga ? ` - ${carga.arquivoCarga}` : ""
        }`,
      );
      const linha = linhas.nth(i);

      try {
        const baixados = await baixarAnexosDaLinha(page, linha, carga, (nome, dados) => {
          const caminho = nomeUnico(usados, `${pasta}/${limparNome(nome)}`);
          arquivo({ indice: carga.indice, caminho, nome: limparNome(nome), dados });
          totalArquivos++;
        }, emitir);
        emitir({
          tipo: "carga-fim",
          indice: carga.indice,
          status: baixados > 0 ? "ok" : "vazia",
          anexos: baixados,
        });
      } catch (err) {
        console.error(`[baixar] carga ${carga.idHeader}`, err);
        emitir({
          tipo: "carga-fim",
          indice: carga.indice,
          status: "falhou",
          anexos: 0,
          erro: "Não consegui abrir os anexos desta carga.",
        });
        emitir({ tipo: "log", nivel: "aviso", mensagem: `Carga ${carga.idHeader}: falhou, seguindo para a próxima.` });
        await recuperarTela(page);
      }
      processadas++;
    }

    return { cargas: total, processadas, arquivos: totalArquivos };
  } finally {
    await browser.close();
  }
}

/** ⋮ → Anexos → baixa cada arquivo da coluna Ações → Fechar. Devolve quantos baixou. */
async function baixarAnexosDaLinha(
  page: Page,
  linha: ReturnType<Page["locator"]>,
  carga: CargaInfo,
  salvar: (nome: string, dados: Buffer) => void,
  emitir: (e: EventoAutomacao) => void,
): Promise<number> {
  await page.evaluate(() => {
    const conteudo = document.querySelector("#modalAppSmall");
    if (conteudo) conteudo.innerHTML = ""; // evita ler o modal da carga anterior
  });
  await linha.locator(SEL.kebab).scrollIntoViewIfNeeded();
  await linha.locator(SEL.kebab).click();
  const itemAnexos = page.locator(SEL.menuAnexos).filter({ visible: true }).first();
  await itemAnexos.waitFor({ state: "visible", timeout: 15_000 });
  const modalCarregado = page.waitForResponse((res) => res.url().includes("/Importacao/ModalUploadRemessa"));
  await itemAnexos.click();
  const respModal = await modalCarregado;
  // Quantos downloads o servidor mandou: referência para esperar o modal.
  const qtd = ((await respModal.text()).match(/downloadArquivoImportado\(/g) || []).length;
  await page.locator(SEL.modal).waitFor({ state: "visible" });

  if (qtd > 0) {
    await page.locator(SEL.botaoDownload).first().waitFor({ state: "attached", timeout: 30_000 });
    await page.waitForTimeout(300);
    // Mostra todos os anexos numa página só (a tabela pagina de 15 em 15).
    await page.evaluate((sel) => {
      try {
        // @ts-expect-error FooTable da página
        const ft = window.FooTable?.get(sel);
        // @ts-expect-error FooTable da página
        const paging = ft?.use(window.FooTable.Paging);
        if (paging) paging.pageSize(100000);
      } catch {
        /* sem paginação */
      }
    }, SEL.tabelaAnexos);
    await page
      .waitForFunction(({ sel, n }) => document.querySelectorAll(sel).length >= n, { sel: SEL.botaoDownload, n: qtd }, {
        timeout: 15_000,
      })
      .catch(() => null);
  }

  const botoes = page.locator(SEL.botaoDownload);
  const visiveis = await botoes.count();
  if (visiveis < qtd) {
    emitir({
      tipo: "log",
      nivel: "aviso",
      mensagem: `Carga ${carga.idHeader}: ${qtd} anexos no servidor, ${visiveis} na tela.`,
    });
  }

  let baixados = 0;
  for (let j = 0; j < visiveis; j++) {
    const download = page.waitForEvent("download", { timeout: 120_000 });
    await botoes.nth(j).click();
    const dl = await download;
    const falha = await dl.failure();
    if (falha) {
      emitir({ tipo: "log", nivel: "aviso", mensagem: `Falha ao baixar ${dl.suggestedFilename()}: ${falha}` });
      continue;
    }
    const stream = await dl.createReadStream();
    const partes: Buffer[] = [];
    for await (const parte of stream) partes.push(Buffer.from(parte));
    salvar(dl.suggestedFilename(), Buffer.concat(partes));
    baixados++;
    await dl.delete().catch(() => null);
  }

  // Fecha o modal antes da próxima carga.
  await page.locator(SEL.fecharModal).click();
  await page.locator(SEL.modal).waitFor({ state: "hidden", timeout: 15_000 });
  await page.waitForTimeout(300);
  return baixados;
}

/** Depois de uma falha: fecha modal e menu abertos para seguir com a próxima carga. */
async function recuperarTela(page: Page) {
  await page.keyboard.press("Escape").catch(() => null);
  await page
    .evaluate(() => {
      // @ts-expect-error jQuery da página
      window.jQuery?.("#myModalSmall").modal("hide");
    })
    .catch(() => null);
  await page.locator(SEL.modal).waitFor({ state: "hidden", timeout: 5_000 }).catch(() => null);
  await page.mouse.click(5, 5).catch(() => null);
  await page.waitForTimeout(500);
}

function br(iso: string) {
  const [a, m, d] = iso.split("-");
  return `${d}/${m}/${a}`;
}
