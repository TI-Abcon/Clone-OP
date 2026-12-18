# Gestão de Obras ABCON

Sistema de gestão de obras públicas da ABCON, feito para substituir o Obra Prima: planilha contratual,
compras amarradas ao saldo da composição, financeiro por empresa, aprovações, campo e medição.
React + Vite + Supabase + Vercel; única biblioteca de app: `@supabase/supabase-js`. CSS próprio em `src/index.css`.
Plano e especificação: `docs/PLANO-DO-PROJETO.md`, `docs/PRD-FRONTEND.md`, `docs/PRD-BACKEND.md` — eles mandam.

Perfis: Diretoria, Engenheiro, Assistente técnico, Comprador, Financeiro (+ Pendente). **Uma shell só**
(`src/pages/Shell.jsx`); o que muda por perfil (menu, tela inicial, Cadastros, barra do celular) vem de
`src/lib/perfis.js`. Navegação por estado (`goto(tela, params)`), sem URL.

## Onde o código novo vai

Uma pergunta decide: **"isto continuaria verdade se a tela fosse outra?"**

- **Sim → `src/lib/*.js`.** Regra pura: cálculo, recorte, decisão, formatação.
  Sem React, sem banco, sem `window`. Roda no Node sem bundler (import com
  `.js` explícito). É a única camada com teste.
- **Não → `src/screens/*.jsx`.** Estado de interface, layout, o que se toca.
  A tela **pede a decisão à lib**; não decide.
- `src/lib/dados.js` — **única porta do banco.** Nenhuma tela chama o Supabase direto.
  Sem `.env.local` roda em mock (`USAR_MOCK = !supabase`, é o que os testes usam); com ele, no banco.
  No banco, as leituras vêm de um cache (`garantir()`, 20 s) e toda gravação é escrita direto no banco
  por `inserir`/`alterar`/`apagar`, que **lançam erro** — e toda função exportada é embrulhada em
  `seguro(...)`, que transforma o erro em `falha(mensagem)` e zera o cache. Função nova exportada
  sem `seguro` = erro do banco estoura na tela.
  `alterar` que não acha linha lança 42501: a RLS escondeu a linha (update sem permissão volta vazio, não dá erro).
- `src/lib/supabase.js` — a conexão.

Três consequências práticas:

1. **`if` de negócio dentro de tela vai para `lib`**, mesmo com três linhas —
   se a linha decide *o que é verdade*, e não *o que aparece*. Regra que mora
   na tela passa por build e lint verdes e só quebra na mão de quem usa.
2. **Constante compartilhada tem um dono só.** Situações, perfis, regimes, tipos.
   Os textos são **idênticos** aos CHECK do banco (com acento e maiúscula) — divergiu,
   o salvamento falha calado.
3. **Arquivo grande não é problema; arquivo confuso é.** Não quebre por número
   de linhas — quebre quando o arquivo passar a ter *dois motivos para mudar*.

**Obra é a unidade principal, e são várias.** Toda tabela de obra tem `obra_id`; toda obra tem
`empresa_id` (ABCON ou consórcio). Engenheiro e Assistente técnico só veem obras em que estão em
`membros_obra` — a camada de dados filtra (`obrasVisiveis`), as telas não. A empresa escolhida no topo
vive no `SessaoContext` e o conteúdo remonta quando ela muda (`key={empresaId}`).

**Assistente técnico nunca vê valor em R$** — nem na tela, nem na resposta da camada de dados
(`semValores`), nem no Assistente virtual. Esconder só na tela não vale.

## Régua de verificação

```bash
npm run check
```

Build + lint + testes. **Fecha em zero** — não há linha de base herdada aqui.
Aviso novo é seu e é de agora; conserte no mesmo lote. No Windows, se o `npm`
reclamar de "execução de scripts desabilitada", use `npm.cmd` — não mexa na política do Windows.

Nada disso prova que a tela funciona. Verde com a tela em branco é rotina.

**Todo bug corrigido em `src/lib/` nasce com teste junto**, no mesmo lote.
Build e lint não pegam regra errada.

## Antes de subir pro GitHub

Diff que toca em `src/lib/supabase.js`, `src/lib/dados.js`, `src/lib/perfis.js`, políticas RLS,
migrations ou fluxo de dinheiro (compras, contas a pagar e receber, medições, aprovações) → rodar a
revisão de código (`/code-review` no Claude Code, `/review` no Codex) antes de subir. É por caminho,
não por julgamento: nesses arquivos o erro não aparece na tela. RLS frouxa vaza dado sem nenhum
sintoma; conta errada só aparece no fim do mês.

## Deploy

GitHub: `TI-Abcon/Clone-OP`, ramo `main`. No ar em https://clone-op.vercel.app (Vercel, time "Abcon",
projeto `clone-op`): todo push no `main` publica sozinho. As variáveis `VITE_SUPABASE_URL` e
`VITE_SUPABASE_PUBLISHABLE_KEY` ficam no painel da Vercel; o endereço do site também está em Supabase →
Authentication → URL Configuration (sem ele, o e-mail de confirmação manda para o lugar errado).
**E-mail do login ainda é o servidor grátis do Supabase** (só entrega ao time do projeto, 2 por hora):
cadastro de gente nova e "esqueci a senha" não chegam a quem é de fora. O e-mail da ABCON é Zoho
(`smtppro.zoho.com`, porta 465, caixa `abcon@abcon.eng.br`); a tentativa deu "535 Authentication
Failed" — falta uma senha de aplicativo do Zoho (accounts.zoho.com → Segurança). SMTP ligado com senha
errada é pior que desligado: nenhum e-mail sai e o cadastro falha.
O padrão: a pessoa diz "sobe pro GitHub", o agente roda `npm run check` e sobe com git (`git add`,
`git commit`, `git push`). A pessoa não digita comando. Nunca `push --force`.
O repositório é a pasta `app/`; os arquivos grandes de referência (bases PMSP em .zip, planilha CCSM,
aulas) ficam na pasta de cima e **não** vão para o GitHub.

## Armadilhas desta base

- **Tabela nova nasce fechada para o app.** Toda tabela precisa de `grant` escrito
  na migration, só para `authenticated` (e `service_role`). Erro "permission denied
  for table (42501)" é GRANT faltando, não RLS. Nunca `grant all`, nunca `to anon`
  sem querer leitura pública. O `tests/check-grants.mjs` confere.
- **Preço e valor de obra são lidos pelas visões `v_*`** (`v_obras`, `v_planilha_itens`…), que rodam
  como dono e apagam o R$ para quem não pode ver valores. O verificador do Supabase acusa
  "Security Definer View" nelas: **é de propósito**, não "conserte" trocando para invoker (o Assistente
  técnico deixaria de ver a planilha). Cada visão já confere `pode_ver_obra` por dentro.
  Os avisos "Signed-In Users Can Execute" das funções de regra (`pode_ver_obra`, `eh`…) também são de
  propósito: a RLS precisa delas.
- **O que gera dinheiro ou fecha aprovação é garantido pelo banco, não só por `dados.js`** (a API é
  pública: quem tem login chama o banco direto). Faturar boletim e aprovar medição de empreiteiro são
  funções do banco (`faturar_medicao`, `aprovar_medicao_contrato`: tudo ou nada, valor somado lá); a
  ordem/contrato/solicitação muda de situação por gatilho quando a última aprovação obrigatória sai;
  `criador_id` da aprovação é preenchido pelo banco. Fluxo novo de dinheiro em vários passos → função
  do banco, não sequência de `inserir`. `supabase/testes-regras-dinheiro.sql` testa essas travas.
- **Migration nova:** aplicar no editor SQL do painel do Supabase, depois **regenerar
  `tests/_schema-snapshot.json`** (consulta em `information_schema.columns` agrupada por tabela) —
  sem isso o `mock-e-banco` e o `check-schema` conferem contra um banco que não existe mais.
  `supabase/testes-rls.sql` reroda os testes de quem vê o quê (sempre desfaz no fim).
- **Dados de exemplo:** `node scripts/gerar-seed.mjs` gera `supabase/seed.sql` a partir do mock; as contas
  de teste e a senha delas ficam em `supabase/.seed-usuarios.sql` e `supabase/.demo-senha`, fora do Git.
- **Item contratual da planilha nunca é apagado nem tem a quantidade original alterada**; tudo muda
  por aditivo assinado. Quantidade ajustada é calculada.
- **Data do banco é lida como texto** (`formato.data`, `diasEntre`). `new Date('2026-10-26')` vira UTC e
  mostra um dia antes no Brasil.
- Abas e módulos de entregas futuras ficam com "Em breve" (`ENTREGA_ATUAL` em `screens/obra.jsx`).

## Higiene de código (vale para toda mudança)

Cada função morta é uma mentira que o próximo leitor precisa desmascarar.

- **Ao remover um recurso, cace a cadeia inteira no mesmo lote:** a função em
  `lib/dados.js` → a exposição no contexto → os chamadores nas telas → a query.
  Função exposta que nenhuma tela chama é lixo.
- **Zero avisos novos de lint.** Aviso antigo que você encontrar, limpe se já
  estiver tocando no arquivo.
- **Código comentado não é backup, o git é.** Comentário explica *por quê*.
  Bloco comentado sem explicação, apague.
- **Antes de apagar, prove que está morto:** grep pelo símbolo no projeto
  inteiro, e verifique quem chama o *wrapper*, não só a função. Depois confira
  órfãos: quem só era chamado pelo que você removeu morre no mesmo commit.
- **Estado que nunca muda ou nunca é lido é lixo** — `useState` sem setter,
  prop que ninguém consome, flag que ninguém liga.
- **Limpeza NUNCA toca no banco nem em arquivo de dado.** Tabela ou coluna
  órfã continua existindo até decisão de quem é dono. Na dúvida, pergunte.

## O que entra neste arquivo

Ele é lido inteiro em toda sessão — cada linha custa em todas elas. Só entra o
que o código não conta sozinho:

- ✅ armadilha ("X parece seguro mas faz Y"), o porquê de uma decisão,
  convenção que **difere** do padrão da linguagem, proibição ("nunca faça Z"),
  comando não óbvio, o que a verificação exige.
- ❌ árvore de pastas, lista de dependências, resumo de arquitetura, assinatura
  de função, boa prática genérica, histórico do que foi feito. `ls` e o
  `package.json` já respondem isso — e, quando envelhecem aqui, passam a
  mentir. Um caminho de arquivo errado neste arquivo manda o agente para o
  lugar errado, com confiança.
