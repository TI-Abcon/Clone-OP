# Plano do Projeto — Gestão de Obras ABCON (nome provisório)

> Fonte da verdade deste projeto. Quando mudar de ideia, mude aqui primeiro.
> Última atualização: 15/12/2026 — versão 1.0 do plano.
> Bases: notas das 18 aulas do Obra Prima (`aulas/*/NOTAS-*.md`), passeio pelas telas reais do Obra Prima da ABCON (só leitura) e o plano do Planner ABCON (`PLANO-DO-PROJETO-planner.md`).
> Marcas: `[PROPOSTA]` estrutura chutada pela IA · `[PENDENTE]` dado que vai chegar depois · `[DESCOBRIR NO USO]` só dá para saber usando.

## Em uma frase

Um sistema de gestão de obras públicas da ABCON, feito do zero, que substitui o Obra Prima e impede compra fora do orçado: a solicitação nasce da composição de um item da planilha contratual, o saldo orçado × comprado acumulado aparece na hora, o mapa de cotação mostra o último preço pago e o preço da tabela oficial, e a nota da SEFAZ chega pré-conciliada com o pedido. Ao mesmo tempo guarda, desde o primeiro dia, RDO, medições e fotos por serviço, que alimentam o planejamento do Planner ABCON na v2.

## Decisões de rumo (15/12/2026)

- **Um sistema só, começando do zero.** O Planner ABCON não está em uso; dele vêm os conceitos (bases públicas com composições, planilha referencial padrão PMSP, aditivos, referencial contratual, histograma e produtividade referenciais, lookahead, restrições). O código não é reaproveitado.
- **v1 = substituir o Obra Prima** nos módulos que a ABCON usa, com os diferenciais de compras. **v2 = o planejamento do Planner** (AWP, de-para, Gantt, lookahead 3/6/12, restrições, PCP/PPC, cenários).
- **A troca do Obra Prima acontece de uma vez**, com a v1 inteira pronta, e migração completa. Até lá, testes com dados reais.
- **Funções do Obra Prima, não o visual nem os textos.** Nome, marca e telas são da ABCON.

## Contexto da empresa

- ABCON Consultoria e Engenharia: ~83 obras cadastradas (média de 10 simultâneas), quase todas para clientes públicos (SIURB, subprefeituras, secretarias, CDHU/SEHAB). Algumas em consórcio, algumas como subcontratada de construtora (ex.: Tetra-Base).
- Planilhas no padrão PMSP/SEA, com itens de várias fontes (EDIF, CDHU-CPOS, SINAPI, FDE, CPU própria).
- Paga R$ 4.000/mês ao Obra Prima (R$ 48 mil/ano).

## Arquivos de referência na pasta (recebidos em 15/12/2026)

- `Tabela Critérios de Medição EDIF JULHO 2026 (com).zip` — base PMSP **com desoneração**: custos unitários e composições EDIF e INFRA, composições auxiliares, insumos, mão de obra horista e mensalista, equipamentos, BDI, encargos e critérios de medição (docx).
- `Tabela Critérios de Medição INFRA JULHO 2026.zip` — base PMSP **sem desoneração**: os mesmos arquivos + Caderno de Projetos de referência.
- `orçamento referencial CCSM.xlsx` — planilha real da Casa de Cultura São Mateus no padrão PMSP/SEA. Abas: `Orçamento` (a planilha contratual), `edif+cdhu+sinapi+aux` (sintética das fontes), `CPU` (composições próprias), `CRON` (cronograma), `Memória` e memórias de quantitativo.
- `Cronograma referencial macro CCSM.pdf` — referencial contratual da CCSM (etapa × mês).

São os dados de teste da entrega 1: carga da base PMSP jul/2026 nos dois regimes e importação da planilha CCSM.

---

# 1. Visão Estratégica

## Os problemas

### Problema 1 — Conferir se a compra estoura o orçamento
- **Como acontece hoje:** a cada solicitação alguém confere à mão se a quantidade do insumo, somada ao que já foi pedido, passa do orçado. O Obra Prima vincula o item ao insumo, mas não mostra orçado, acumulado nem saldo.
- **Frequência:** toda solicitação.
- **Custo:** `[PENDENTE: solicitações por semana × minutos de conferência]`
- **Último caso:** solicitação 003040 (Casa de Cultura São Mateus): chapa de aço nº 14 e tubos de aço carbono, sem saldo visível.

### Problema 2 — Nota da SEFAZ sem conciliação
- **Como acontece hoje:** a nota entra pela SEFAZ, mas a amarração com a OC e com o documento a pagar fica por fazer. Na tela de notas, 134 recebidas, todas com "Conciliar" pendente.
- **Frequência:** toda nota.
- **Custo:** `[PENDENTE]`

### Problema 3 — Mapa de cotação sem referência de preço
- **Como acontece hoje:** a coluna de referência do orçamento fica vazia (cotação 003055) e o último preço pago e o preço oficial são buscados por fora.
- **Frequência:** ~12 cotações por semana (2.707 no histórico).
- **Custo:** `[PENDENTE]`

### Problema 4 — Prazo fora do sistema
- **Como acontece hoje:** o planejamento não roda no Obra Prima (na obra 2.1 o previsto está zerado em todos os meses). O método do diretor (lookahead, restrições, PCP) não está sistematizado.
- **Resposta:** v1 guarda o referencial contratual, RDO e medições; v2 traz o planejamento do Planner.

## A solução

Compras amarradas à planilha contratual da obra. Cada item da planilha está ligado à sua composição (base pública ou própria), e a composição diz quanto de cada insumo foi orçado. A solicitação começa num item ou etapa, abre a composição, aceita insumo não orçado (marcado), e cada linha mostra orçado, já pedido, este pedido e saldo. O mapa de cotação compara as propostas com o orçado, o último preço pago e o preço oficial. A nota da SEFAZ casa sozinha com a OC. O financeiro programa e baixa pagamentos por empresa. RDO, medições do órgão e de empreiteiro, fotos por serviço e FVS ficam guardados com o vínculo ao item da planilha, para que avanço físico, histograma e cenários tenham histórico quando a v2 chegar.

**O que ele NÃO faz (v1):**
- Planejamento do Planner: estrutura AWP, de-para, Gantt, lookahead, restrições, PCP/PPC, cenários (v2; os dados de base já são guardados).
- Estoque e mão de obra (folha); portal do cliente.
- App nativo: é web, abre no celular.
- Remessa bancária (CNAB) e extrato automático do Inter (pagamento é feito um a um no internet banking).

## Funcionalidades (v1)

### Painel (início da Diretoria)
- **Topo:** 4 números das obras em andamento — contratado atualizado (com aditivos), medido acumulado, custo realizado, margem real (medido − custo).
- **Tabela de obras com farol:** verde (custo abaixo do medido), amarelo (colado, até 3 p.p.), vermelho (passou). `[PROPOSTA]`
- **Pendências:** aprovações paradas há mais de 2 dias; notas com diferença; alerta de falha da SEFAZ.
- **Caixa dos próximos 30 dias** por empresa: a pagar programado × a receber previsto.
- `[DESCOBRIR NO USO: quais números a diretoria olha primeiro]`

### Obras (início do Engenheiro)
- **Abre em:** cards — nome curto, órgão, situação, % medido, % do custo sobre o orçado, dias para o fim do contrato, compras pendentes. Em andamento primeiro; finalizadas e canceladas escondidas por padrão. Filtros: empresa, órgão, situação.
- **Situações:** Não iniciada · Em andamento · Paralisada · Finalizada · Cancelada.
- **Dentro da obra, abas:**
  1. **Dados e contrato:** empresa, órgão contratante, nº do contrato, processo administrativo, modalidade, ata de registro de preço, data-base, regime (com/sem desoneração), BDI, valor contratado, prazo, fiscal, responsável técnico, ART, CNO, endereço.
  2. **Planilha (orçamento):** importada do Excel no padrão PMSP/SEA; etapas e itens com código, fonte, descrição, unidade, quantidade, custo e preço; cada item ligado à composição da base (Encontrada / Própria / Não encontrada); composição aberta com insumos e coeficientes; Curva ABC.
  3. **Aditivos:** termos numerados com Adição, Extensão, Redução e Supressão; o item original nunca é apagado; total ajustado.
  4. **Referencial contratual:** % previsto por etapa × mês (digitado ou importado). Só muda por aditivo.
  5. **Medições:** boletim do órgão por período, com quantidade medida por item; previsto × realizado (curva).
  6. **Contratos de empreiteiro:** contratos ligados aos itens da planilha, com medições próprias.
  7. **RDO:** diário com clima, efetivo por função (quantidade, horas, item em que trabalhou), ocorrências, apontamento de quantidade por item, fotos.
  8. **Fotos e relatório fotográfico:** toda foto ligada a um item da planilha (e, quando for o caso, a uma medição); relatório fotográfico da medição gerado em PDF.
  9. **FVS:** fichas de verificação por item, a partir de modelos; aprovado/reprovado, foto e responsável.
  10. **Arquivos:** projetos e documentos da obra.

### Compras (início do Comprador)
- **Solicitações** — situações: Rascunho · Em aprovação · Aberta · Em cotação · Pedido emitido · Recebida · Não aprovada. A solicitação nasce de obra → etapa/item da planilha → composição; marca insumos e quantidades; "+ Insumo não orçado". Colunas: orçado, já pedido (acumulado), este pedido, saldo (vermelho se negativo). Saldo negativo ou insumo não orçado → Em aprovação.
- **Cotações e mapa** — uma linha por insumo: qtd, orçado (R$/un), último pago (R$/un, data, fornecedor — de qualquer obra), tabela oficial (R$/un, tabela/mês) e as propostas. Menor preço destacado; acima do orçado em vermelho; acima do último pago em mais de 10% em amarelo. "Compra ideal" escolhe o menor por item, com troca manual.
- **Ordens de compra** — geradas do mapa; recebimento total ou parcial.
- **Notas fiscais** — pré-conciliação com a OC (ver Processo A). Tolerância: quantidade exata; preço com qualquer diferença gera alerta `[DESCOBRIR NO USO]`.
- **Contratos de empreiteiro** — também acessíveis por aqui (lista geral).

### Financeiro (início do Financeiro)
- **Várias empresas:** ABCON e cada consórcio, com CNPJ, contas e financeiro próprios. Cada obra pertence a uma empresa.
- **Contas a pagar** por empresa, obra e vencimento. Situações: Prevista · A pagar · Programada · Paga · Cancelada. Programação em lote (conta + data); baixa manual individual ou em lote (data, valor, comprovante).
- **Apropriação:** todo documento em obra + item da planilha (ou etapa); nascido de OC/nota já vem apropriado; avulso (VT, aluguel, folha) escolhe quem lança.
- **Contas a receber:** medições faturadas ao órgão/contratante, com retenções (ISS, INSS, caução).
- **Fluxo de caixa** por empresa; **conciliação** por extrato OFX; **plano de contas** gerencial.

### Aprovações
- Caixa "Para aprovar" agrupada por obra: tipo, valor, fornecedor, saldo do orçamento depois da compra, motivo (acima do orçado, não orçado, alçada).
- **Toda ordem de compra e todo contrato** passam por aprovação. Hoje 2 aprovadores (Diretor e Emerson), as duas obrigatórias. Solicitação fora do orçado também.
- **Alçadas configuráveis até 4 níveis** por empresa (quem aprova, a partir de que valor, para que tipo).
- Aprovar em lote; reprovar exige motivo. Quem pediu não aprova o próprio pedido.

### Relatórios (v1, 8)
Previsto × realizado · Curva ABC · Ordens de compra · Histórico de preços · Contas a pagar e receber · Fluxo de caixa · Apropriação (custo por item da planilha) · Resumo da obra. Filtros e exportação Excel/PDF. Mais o **relatório fotográfico da medição** e o **RDO em PDF**.

### Assistente virtual (botão flutuante)
- **a)** Responde perguntas sobre os dados, respeitando o que o perfil pode ver.
- **b)** Monta solicitação de compra a partir de texto livre; a pessoa confere e envia (nunca envia sozinho).
- **c)** Busca composições, critérios de medição e preços nas bases de referência.

### Cadastros (ícone ⚙ no topo)
Empresas · Clientes/órgãos · Fornecedores · Insumos e unidades · Bases de referência (consulta e importação) · Plano de contas · Contas bancárias · Modelos de FVS · Usuários e acessos · Alçadas de aprovação.

### Bases de referência
- PMSP (EDIF, INFRA, auxiliares) jul/2026, com e sem desoneração, carregadas na construção; CDHU/CPOS, SINAPI e FDE importadas depois pela tela.
- Serviço com composição (insumo, coeficiente, tipo: material / mão de obra / equipamento), critério de medição (como mede, o que remunera, normas), detalhe técnico.
- Busca por código novo, formatado ou antigo (10107 → 1001007).
- Alimentam: vínculo dos itens da planilha, saldo das compras, preço oficial no mapa, histograma referencial (v2) e o assistente.

## Unidade principal

**Obra** — vai existir mais de uma? **sim** (~83 cadastradas, ~10 simultâneas). Alguém trabalha em mais de uma ao mesmo tempo? **sim**. Toda obra pertence a uma **empresa** (ABCON ou consórcio). Bases de referência, insumos e fornecedores são da empresa-grupo (não pertencem a uma obra).

## Perfis de usuário

- **Diretoria** (Diretor, Emerson): relatórios, aprovações, custo e prazo · primeira tela: Painel
- **Engenheiro de obra:** solicita materiais, RDO, medições, FVS das suas obras · primeira tela: Obras
- **Assistente técnico** `[PROPOSTA, vindo do Planner]`: apoio de campo, só as obras dele, sem valores em R$ · primeira tela: Obras
- **Comprador:** cota e emite ordem de compra · primeira tela: Compras
- **Financeiro:** programa e baixa pagamentos · primeira tela: Contas a pagar

### Matriz de permissões

| O que | Diretoria | Engenheiro | Assistente técnico | Comprador | Financeiro |
|---|---|---|---|---|---|
| Obras que enxerga | todas | só as dele | só as dele | todas | todas |
| Ver planilha (quantidades) | sim | sim | sim | sim | não |
| Ver valores (custo, preço, medição, preço pago) | sim | sim (confirmado) | **não** | sim (confirmado) | sim |
| Criar/editar obra, contrato, aditivo, planilha | sim | sim (suas obras) | não | não | não |
| Criar solicitação de compra | sim | sim | não | sim | não |
| Cotar e emitir ordem de compra | sim | não | não | sim | não |
| Aprovar (OC, contrato, fora do orçado) | sim (se for aprovador na alçada) | não | não | não | não |
| RDO, fotos, FVS | sim | sim | sim | não | não |
| Medição do órgão e de empreiteiro | sim | sim | não | não | só ver |
| Contas a pagar e receber | sim | não | não | só das compras | sim |
| Programar e baixar pagamento | sim | não | não | não | sim |
| Relatórios e Painel | todos | das obras dele | não | compras | financeiro |
| Importar bases de referência | sim | não | não | não | não |
| Apagar registros | sim | não | não | não | não |
| Gerenciar usuários e alçadas | sim | não | não | não | não |
| **Quem não fez login** | **não vê nada** | | | | |

## Fluxo de cadastro

1. A pessoa se cadastra com e-mail e senha.
2. Entra sem perfil e não vê nada: "Conta aguardando liberação do administrador".
3. A Diretoria libera, escolhe o perfil e, para engenheiro e assistente técnico, as obras.
4. A primeira conta criada no sistema vira Diretoria automaticamente.

## Ferramentas e custo

| Peça | Para que serve | Custo |
|---|---|---|
| Claude | construir o sistema | assinatura atual |
| React + Vite | interface | grátis |
| Supabase | banco, login e arquivos | plano Pro US$ 25/mês (bases completas + fotos passam do limite gratuito) |
| Vercel | colocar no ar | grátis |
| GitHub | guardar o código | grátis |
| Serviço de consulta NF-e (SEFAZ) | baixar as notas por CNPJ | `[PENDENTE: serviço e custo]` (dezenas de R$/mês por CNPJ) |
| IA do assistente | assistente virtual | cobrada por uso `[PENDENTE]` |

**Total estimado:** R$ 150 a R$ 400 por mês `[PENDENTE: confirmar]`.
**Alternativa atual:** Obra Prima, R$ 4.000/mês (R$ 48 mil/ano).

## Prazo e entregas

- **Início da construção:** janeiro/2027 · **8 h por semana** de acompanhamento.
- **Troca do Obra Prima:** de uma vez, com as 4 entregas prontas. Meta `[PROPOSTA]`: junho/2027.

| Entrega | Entra | Meta |
|---|---|---|
| **1 — Base** | Login, perfis, empresas, obras com contrato; bases PMSP (jul/26, com e sem desoneração); importação da planilha padrão PMSP com vínculo às composições; aditivos; referencial contratual; cadastros | jan–fev/27 |
| **2 — Compras** | Fornecedores e insumos; solicitação pela composição com saldo; cotação e mapa (orçado, último pago, tabela oficial, alerta 10%); ordem de compra e recebimento; contratos de empreiteiro; aprovações com alçadas | fev–mar/27 |
| **3 — Dinheiro** | Contas a pagar e receber por empresa, programação e baixa, apropriação; nota SEFAZ com pré-conciliação; fluxo de caixa; conciliação OFX | mar–abr/27 |
| **4 — Campo, medição e visão** | RDO com efetivo e fotos; fotos por item e relatório fotográfico; FVS; medição do órgão e de empreiteiro; previsto × realizado; Painel; 8 relatórios; assistente; migração do Obra Prima | abr–jun/27 |

**Migração (na troca):** obras, planilhas, fornecedores, insumos, contas em aberto e **histórico de preços pagos** (sem ele o "último pago" nasce vazio). Fonte: conector do Obra Prima (só leitura) e exportações em Excel.

---

# 2. Insights do Mercado

## Benchmark (busca de 15/12/2026)

### Obra Prima (atual)
- R$ 4.000/mês (informado pela ABCON).
- Faz bem: custo, apropriação, cotação, SEFAZ.
- Falta: prazo; saldo do orçamento na compra; último pago e preço oficial no mapa; notas importadas ficam sem conciliar.

### Sienge — https://sienge.com.br/precos-do-sienge-plataforma-sob-medida-para-sua-construtora/
- Preço sob consulta, por módulos; foco em construtora média e grande.
- Faz bem: orçamento, planejamento, suprimentos integrados.
- Falta: preço público; implantação pesada.

### OrçaFascio — https://orcafascio.com/papodeengenheiro/gestao-de-obras/
- Preço não encontrado na busca.
- Faz bem: orçamento com tabelas oficiais, módulo de compras.
- Falta: financeiro e aprovações no modelo da ABCON.

## Por que ainda vale construir o meu

Nenhum amarra a compra ao saldo da composição do item da planilha contratual, nem mostra preço oficial e último pago no mapa, nem trata a obra pública do jeito da ABCON (planilha PMSP, aditivos por adição/extensão/redução/supressão, referencial contratual, medição por boletim). E nenhum faz o prazo pelo método do diretor (lookahead, restrições, PCP), que vem na v2. A ABCON paga R$ 48 mil/ano por um sistema que cobre bem só o custo.

## Referências de interface

- **Referência funcional:** Obra Prima (funções) e Planner ABCON (conceitos de planejamento e bases).
- **Usa mais em:** computador no escritório (diretoria, comprador, financeiro); celular na obra (engenheiro e assistente: solicitação, RDO, fotos, FVS).
- **Cores** (`identidade-visual.md`): principal `#005CA5` · menu `#07345B` · fundo `#F5F7FA` · texto `#172B3D`; derivadas `[PROPOSTA]`: escura `#004A85`, clara `#E6F0F8`.
- **Fontes:** Montserrat (títulos) · Inter (texto).
- **Tema:** claro.
- **Logo:** `logo-abcon-19.png` (símbolo + nome) na barra superior e no login; `logo-abcon-31.png` (símbolo) no menu recolhido e no ícone do navegador.

---

# 3. Arquitetura

## Mapa de telas

```
Login → "Conta aguardando liberação"
├── Painel                      (início da Diretoria)
├── Obras                       (início do Engenheiro e do Assistente técnico)
│   └── Obra → Dados e contrato · Planilha · Aditivos · Referencial · Medições · Contratos de empreiteiro · RDO · Fotos · FVS · Arquivos
├── Compras                     (início do Comprador)
│   ├── Solicitações → Nova solicitação
│   ├── Cotações → Mapa de cotação
│   ├── Ordens de compra → Recebimento
│   ├── Notas fiscais → Conciliação
│   └── Contratos de empreiteiro
├── Financeiro                  (início do Financeiro)
│   ├── Contas a pagar → Programação → Baixa
│   ├── Contas a receber
│   └── Fluxo de caixa · Conciliação bancária
├── Aprovações
├── Relatórios
└── ⚙ Cadastros (topo): Empresas · Órgãos/clientes · Fornecedores · Insumos · Bases de referência · Plano de contas · Contas bancárias · Modelos de FVS · Usuários · Alçadas
+ Assistente (botão flutuante em todas as telas)
```

**Navegação:** computador com menu lateral escuro (6 itens, submenus abrem para baixo), barra superior com logo, seletor de empresa, busca, Cadastros e usuário. Celular (engenheiro e assistente): barra inferior com Obras · Nova solicitação · RDO · Assistente.

## Processos automáticos

### A. Buscar notas na SEFAZ e pré-conciliar
- **Gatilho:** a cada hora, para cada CNPJ com certificado.
- **Passos:** 1. Baixa as notas novas (XML). 2. Procura OC aberta pelo CNPJ do fornecedor + empresa destinatária + itens. 3. Casa item a item (memória de vínculos fornecedor ↔ insumo, depois descrição). 4. Marca "Conciliável" ou "Com diferença".
- **Resultado:** fila pronta para o comprador; "Confirmar conciliação" dá o recebimento e cria o documento a pagar com as parcelas.
- **Se falhar:** certificado vencido ou SEFAZ fora do ar → aviso vermelho no Painel e e-mail à Diretoria; tenta de novo na hora seguinte; nada é perdido (a SEFAZ guarda as notas).

### B. Lembrete de aprovação
- **Gatilho:** todo dia às 8h.
- **Passos:** junta as pendências de cada aprovador.
- **Resultado:** e-mail "Você tem N aprovações, M há mais de 2 dias".
- **Se falhar:** fica no log; as pendências continuam no Painel.

## Modelagem de dados (resumo — detalhe no `PRD-BACKEND.md`)

- **Acesso:** `empresas`, `profiles`, `membros_obra`, `alcadas_aprovacao`.
- **Bases:** `bases_referencia`, `base_servicos`, `base_composicao_itens`, `insumos`, `unidades`.
- **Obra e planilha:** `orgaos`, `obras`, `planilha_itens`, `planilha_item_insumos`, `aditivos`, `aditivo_itens`, `referencial_contratual`.
- **Compras:** `fornecedores`, `solicitacoes`, `solicitacao_itens`, `cotacoes`, `cotacao_fornecedores`, `cotacao_precos`, `ordens_compra`, `ordem_compra_itens`, `recebimentos`, `notas_fiscais`, `nota_itens`, `vinculos_fornecedor_insumo`, `contratos`, `contrato_itens`.
- **Financeiro:** `contas_bancarias`, `plano_contas`, `documentos_financeiros`, `parcelas`, `apropriacoes`.
- **Aprovação:** `aprovacoes`.
- **Campo e medição:** `rdos`, `rdo_efetivo`, `rdo_apontamentos`, `fotos`, `medicoes`, `medicao_itens`, `medicoes_contrato`, `medicao_contrato_itens`, `fvs_modelos`, `fvs_modelo_itens`, `fvs_registros`, `fvs_respostas`.
- **Histórico:** `versoes_planilha` (foto da planilha e do referencial a cada aditivo, para cenários na v2), `auditoria`.
- **Previsto para a v2 (não construir agora):** `cwas`, `cwps`, `iwps`, `atividades` (de-para item da planilha × frente), `restricoes`, `compromissos`, `encerramentos`. Todos se ligam a `planilha_itens`, que já existe.

## A pergunta de um ano

"Como estão o avanço físico, o avanço de compras e o de contratações de cada obra contra o referencial contratual; o efetivo apontado no RDO bate com o histograma das composições para o avanço que eu quero no período; e que cenário de término isso dá?" Mais: medição do órgão e de empreiteiro com relatório fotográfico por serviço, e FVS por serviço.

Para isso, a v1 guarda desde o primeiro dia:
- composição de cada item com **tipo de insumo e coeficiente** (base do histograma referencial);
- compras e contratos **ligados ao item da planilha e ao insumo** (avanço de compras e de contratações);
- RDO com **efetivo por função, horas e item** (histograma real);
- medição do órgão e de empreiteiro **por item, com quantidade**;
- **fotos ligadas ao item** e à medição;
- FVS por item;
- **versões** da planilha e do referencial a cada aditivo (cenários).

## Melhorias para a v2

- Planejamento do Planner: estrutura AWP + de-para, Gantt editável, lookahead 3/6/12 semanas com insumos e histograma referenciais, restrições com planejamento reverso, frentes e checklist de prontidão, PCP/PPC e encerramento, replanejamento contra o referencial (verde até 3 p.p., amarelo até 5, vermelho acima), reprogramação de término — cortado porque a v1 é a troca do Obra Prima.
- Análises: histograma real × referencial, curvas de avanço de compras e de contratações, cenários — cortado porque precisa de meses de dados acumulados.
- Estoque e mão de obra (folha) — a ABCON não pediu na v1.
- Portal do cliente e app nativo — fora do escopo inicial.
- Remessa CNAB e extrato automático do Inter — pagamento é manual hoje.
- FVS gerada por IA a partir do critério de medição e das normas (Planner, fase 3).

---

# A conta que vai chegar depois

- `[PENDENTE: custo semanal da conferência orçado × comprado]` — sem ele não dá para medir o ganho.
- `[PENDENTE: certificado A1 de cada CNPJ (ABCON e consórcios) e serviço de consulta NF-e]` — sem eles não há SEFAZ automática; até lá, importação manual do XML.
- `[PENDENTE: SINAPI, CDHU/CPOS e FDE analíticos]` — itens dessas fontes ficam sem composição até serem importados.
- `[PENDENTE: custo mensal real do sistema]` — estimado em R$ 150 a R$ 400.
- `[PENDENTE: forma da migração do Obra Prima]` — conector só leitura e Excel; testar volume do histórico de preços.

# Decidir depois de usar

- `[DESCOBRIR NO USO: tolerância de preço na conciliação da nota]` — por enquanto qualquer diferença gera alerta.
- `[DESCOBRIR NO USO: números do topo do Painel]` — por enquanto contratado, medido, custo e margem.
- `[DESCOBRIR NO USO: perfil Assistente técnico]` — veio do Planner; fica previsto, sem valores em R$.
- `[DESCOBRIR NO USO: limites do farol do Painel]` — por enquanto 3 p.p.
- `[DESCOBRIR NO USO: limites da Curva ABC]` — por enquanto 80/95/100.
