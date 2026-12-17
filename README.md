# Anexos das cessões (dnways)

App Next.js + Tailwind que entra no **REC | Planner** (rec.dnways.com) com Playwright e baixa os anexos das cargas de um fundo numa data de aquisição.

## O que o robô faz

1. Entra no dnways com o usuário configurado.
2. Abre **Lançamento › Importação e Monitor de Cessões › aba Cargas**.
3. Preenche **Carteiras** com o fundo escolhido, **Tipo de arquivo: Todos**, e **Data inicial / Data fim** com a data de aquisição.
4. Clica em **Consultar**.
5. Para cada linha da grade: **⋮ › Anexos** e baixa tudo da coluna **Ações**.
6. Devolve tudo num `.zip`, com uma pasta por carga (`2026-12-15 - Carga 2418 - CB1512245.REM/...`).

Cargas sem a opção "Anexos" no menu (por exemplo, arquivos de Baixa) são puladas e aparecem no log. O robô só clica em Consultar, ⋮, Anexos, Download e Fechar. Nunca clica em Excluir, Aprovar ou Reprovar.

## A tela

- **Fundo:** busca pelo nome, sem precisar de acento ("accredito" acha "ACCRÉDITO"). Dá para marcar ★ nos favoritos, e os usados recentemente aparecem no topo. A lista fica salva no navegador e atualiza sozinha em segundo plano.
- **Data de aquisição:** "Dia" (vai em Data inicial e Data fim) ou "Período", com atalhos (Hoje, Ontem, Dia útil anterior, Últimos 7 dias, Este mês, Mês passado). Avisa quando a data cai num fim de semana.
- **Amostra:** arraste a planilha da amostra (.xlsx). O app lê as datas distintas da coluna `DATA_AQUISICAO` (aceita data do Excel ou texto `dd/mm/aaaa`) e faz uma consulta para cada data, em sequência, juntando tudo num `.zip` só, com uma pasta por data (`Aquisição aaaa-mm-dd/`) e o `Resumo da busca.csv` (cargas e arquivos de cada data). Dá para tirar datas da busca com um clique. Se a coluna `NOME_FUNDO` bate com um fundo da lista do dnways, ele é escolhido sozinho; se não bate com o fundo escolhido, a tela avisa. A planilha é lida no navegador: só as datas vão para o servidor. Se uma data falhar, as outras seguem, e no fim há um botão para rodar de novo só as que falharam.
- **Execução ao vivo:** etapas (Entrar › Abrir Cargas › Consultar › Baixar anexos › Montar .zip), contadores, tempo restante estimado e cada carga com seu status (na fila, baixando, N anexos, sem anexos, sem opção Anexos, falhou). Os arquivos aparecem conforme chegam e cada um pode ser baixado separado.
- **Final:** baixa o `.zip` sozinho (opcional), avisa por notificação se você estiver em outra aba (opcional) e mostra o progresso no título da aba. Sem resultado, sugere o dia útil anterior ou o mês inteiro.
- **Consultas recentes:** um clique preenche o formulário, ↻ roda de novo.
- **Atalhos:** Ctrl/⌘ + Enter executa. Cancelar para o robô no servidor também.

## Rodar localmente

```bash
npm install
npx playwright install chromium
cp .env.example .env.local   # preencha DNWAYS_USER e DNWAYS_PASS
npm run dev
```

Abra http://localhost:3000 e entre com o mesmo usuário e senha do dnways (os do `.env.local`).

Para ver o navegador trabalhando: `HEADLESS=false npm run dev`.

## Publicar na Vercel

1. `vercel link`
2. Cadastre as variáveis (Production e Preview):
   ```bash
   vercel env add DNWAYS_USER
   vercel env add DNWAYS_PASS
   ```
3. `vercel deploy` (preview) ou `vercel deploy --prod`.

O login do app é o mesmo do dnways: quem entra usa `DNWAYS_USER` e `DNWAYS_PASS`. Na Vercel, sem essas variáveis o app responde 503, porque ele usa a conta do dnways e não pode ficar aberto para quem tiver o link.

Se a senha do dnways mudar, atualize a `DNWAYS_PASS` na Vercel e faça um novo deploy: o robô e o login passam a usar a senha nova, e quem estava logado precisa entrar de novo.

### Configuração

| Item | Onde | Por quê |
| --- | --- | --- |
| Região `gru1` (São Paulo) | `vercel.json` | Perto do dnways |
| `maxDuration = 300` | `src/app/api/baixar/route.ts` | Máximo do plano Hobby. No Pro dá para subir até 800 |
| `@sparticuz/chromium` nos traces | `next.config.ts` | O Chromium serverless fica em arquivos `.br` que o build não detecta sozinho |

O robô para sozinho cerca de 45 s antes do limite e avisa quantas cargas faltaram. Nesse caso, rode de novo com um período menor.

## Como funciona

- `src/app/painel.tsx` junta a tela; os componentes ficam em `src/components/` e o consumo do streaming em `src/hooks/useExecucao.ts`.
- `src/lib/dnways.ts` tem a automação, com todos os seletores da tela num lugar só (`SEL`). Se o dnways mudar a tela, é aqui que se ajusta.
- `POST /api/baixar` transmite o progresso e os arquivos em NDJSON (pedaços em base64). Uma resposta comum da Vercel é limitada a 4,5 MB, mas uma resposta transmitida não tem esse limite.
- `GET /api/carteiras` lê a lista de fundos do próprio dnways e guarda por 1 h.
- O `.zip` é montado no navegador (JSZip).
- Amostra: `src/lib/amostra.ts` lê o .xlsx com o próprio JSZip (sem biblioteca de Excel) e escolhe a carteira pelo nome do fundo. O hook chama `/api/baixar` uma vez por data, então cada data tem o seu tempo limite no servidor.
- Login: `src/proxy.ts` manda para `/login` quem não tem sessão (as rotas da API respondem 401). A tela fica em `src/app/login/`; ao entrar, o servidor grava um cookie `HttpOnly` assinado com uma chave tirada da `DNWAYS_PASS` (`src/lib/sessao.ts`). "Continuar conectado" vale 30 dias; sem essa opção, a sessão acaba ao fechar o navegador (no máximo 12 h). "Sair" chama `POST /api/sair`.

Diagnóstico: com `DEBUG_DNWAYS=/caminho/print.png`, quando a consulta volta vazia o robô salva uma captura de tela e mostra no log o que foi enviado.
