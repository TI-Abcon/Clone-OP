# PRD Frontend — Gestão de Obras ABCON

> Especificação da interface. Quem constrói lê este arquivo.
> Nas primeiras etapas não existe banco: as telas funcionam com os dados de exemplo do fim deste arquivo.
> Fonte das decisões: `PLANO-DO-PROJETO.md`. Dados e permissões: `PRD-BACKEND.md`.
> Cada tela indica a entrega em que nasce (E1 a E4).

## O que o sistema é

O sistema de gestão de obras públicas da ABCON: planilha contratual, compras amarradas ao saldo da composição, financeiro por empresa, aprovações, campo e medição. Usado principalmente no computador do escritório (diretoria, comprador, financeiro) e no celular na obra (engenheiro e assistente técnico).

## Padrão técnico

- React + Vite (versões atuais), sem biblioteca de componente pronta.
- Visual a partir de um `index.css` próprio.
- Navegação por estado, sem endereço no navegador.
- Cores: principal `#005CA5`, escura `#004A85`, clara `#E6F0F8`, menu `#07345B`, fundo `#F5F7FA`, texto `#172B3D`. Alerta vermelho `#C62828`, amarelo `#E0A800`, verde `#2E7D32`.
- Fontes: Montserrat (títulos), Inter (texto). Tema claro.
- Logos: `logo-abcon-19.png` na barra superior e no login; `logo-abcon-31.png` no menu recolhido e no ícone do navegador.
- Números em formato brasileiro (1.234,56); datas dd/mm/aaaa; R$ com duas casas; quantidades com até 4 casas.
- Computador: menu lateral escuro, recolhível, com ícone + texto e submenus que abrem para baixo; barra superior com logo, seletor de empresa (Todas / ABCON / consórcios), busca, ícone ⚙ Cadastros, sino de avisos e usuário.
- Celular (Engenheiro e Assistente técnico): barra inferior com 4 itens — Obras · Nova solicitação · RDO · Assistente.
- Tabelas largas viram cartões no celular. Nenhuma tela com rolagem horizontal no celular, exceto mapa de cotação e planilha (que avisam "melhor no computador").
- Assistente: botão redondo flutuante no canto inferior direito em todas as telas.

## Perfis

- **Diretoria:** entra no Painel. Vê tudo, aprova, configura.
- **Engenheiro:** entra em Obras. Vê só as suas obras, com valores.
- **Assistente técnico:** entra em Obras. Vê só as suas obras, **sem nenhum valor em R$**; faz RDO, fotos e FVS.
- **Comprador:** entra em Compras › Solicitações. Vê todas as obras.
- **Financeiro:** entra em Financeiro › Contas a pagar. Vê todas as obras.

## Mapa de navegação

```
Login
└── Diretoria: Painel · Obras · Compras · Financeiro · Aprovações · Relatórios · ⚙ Cadastros · Meu perfil
└── Engenheiro: Obras · Compras (solicitações das suas obras) · Relatórios (suas obras) · Meu perfil
└── Assistente técnico: Obras (RDO, Fotos, FVS, Planilha sem R$) · Meu perfil
└── Comprador: Compras · Obras (leitura) · Financeiro (só contas das compras) · Relatórios de compras · ⚙ Fornecedores e Insumos · Meu perfil
└── Financeiro: Financeiro · Obras (leitura) · Relatórios financeiros · ⚙ Contas bancárias e Plano de contas · Meu perfil
```

---

## Tela: Login (E1)

**Quem acessa:** todos, antes de entrar.

**O que aparece**
Logo ABCON, campo e-mail, campo senha, botão Entrar, link "Criar conta", link "Esqueci a senha".

**Ações**
- **Entrar:** leva à tela inicial do perfil.
- **Criar conta:** nome, e-mail, senha → mostra "Conta aguardando liberação do administrador".

**Estado vazio:** não se aplica.

---

## Tela: Conta aguardando liberação (E1)

**Quem acessa:** perfil Pendente.
**O que aparece:** logo, texto "Sua conta foi criada e está aguardando liberação do administrador. Você receberá acesso assim que ele definir seu perfil.", botão Sair.

---

## Tela: Painel (E4; versão simples na E2 com aprovações)

**Quem acessa:** Diretoria.
**Chega aqui por:** menu Painel (tela inicial).

**O que aparece**
1. Faixa de avisos (só quando houver): "Falha na busca de notas da SEFAZ — certificado da empresa X vence em 3 dias", em vermelho.
2. Quatro números grandes das obras em andamento (respeitando o seletor de empresa): Contratado atualizado · Medido acumulado · Custo realizado · Margem real (medido − custo, em R$ e %).
3. Tabela de obras: farol (bolinha), obra, órgão, % medido, % custo sobre orçado, margem, dias para o fim, compras pendentes. Ordem: vermelhos primeiro.
4. Dois blocos lado a lado: "Aprovações paradas há mais de 2 dias" (lista com link) e "Notas com diferença".
5. Caixa dos próximos 30 dias por empresa: barras semanais de a pagar programado × a receber previsto (gráfico 1).

**Ações**
- Clicar numa obra: abre a Obra.
- Clicar numa aprovação: abre o item em Aprovações.

**Regras por perfil:** só Diretoria.

**Estado vazio:** "Nenhuma obra em andamento. Cadastre uma obra para ver os números aqui."

---

## Tela: Obras — lista (E1)

**Quem acessa:** todos os perfis liberados (Engenheiro e Assistente: só as suas).
**Chega aqui por:** menu Obras.

**O que aparece**
Barra de filtros (busca por nome/código, órgão, situação — padrão "Em andamento, Não iniciada, Paralisada"), botão "+ Nova obra" (Diretoria), e cartões em grade.

**Cartão da obra:** código e nome curto, órgão, etiqueta de situação colorida, barra "% medido", barra "% custo sobre orçado" (vermelha se maior que % medido), "Faltam N dias" (vermelho se negativo: "Prazo vencido há N dias"), "N compras pendentes".

**Ações**
- **+ Nova obra:** abre o formulário Dados e contrato vazio.
- **Clicar no cartão:** abre a Obra na aba Dados e contrato (Engenheiro: aba Planilha; Assistente: aba RDO).

**Regras por perfil**
- Assistente técnico: cartão sem a barra de custo.

**Estado vazio:** "Nenhuma obra ainda. Cadastre a primeira." (Engenheiro: "Você ainda não está em nenhuma obra. Peça à Diretoria para incluir você.")

---

## Tela: Obra — cabeçalho e abas (E1–E4)

**O que aparece no topo:** código e nome, órgão, empresa, situação, contrato nº, valor atualizado, prazo (início → fim), % medido. Abas: Dados e contrato · Planilha · Aditivos · Referencial · Medições · Contratos · RDO · Fotos · FVS · Arquivos. Abas de entregas futuras aparecem desabilitadas com "Em breve".

### Aba: Dados e contrato (E1)

**Campos e informações**

| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| Empresa | lista | sim | ABCON ou consórcio |
| Órgão contratante | lista com busca | sim | "+ novo órgão" |
| Código | texto | sim | ex.: 2.1 |
| Nome / Nome curto | texto | sim | |
| Situação | lista | sim | Não iniciada · Em andamento · Paralisada · Finalizada · Cancelada |
| Categoria | lista | sim | Obra pública · Obra privada · Subcontratada |
| Nº do contrato, Processo administrativo, Ata de registro de preço | texto | não | |
| Modalidade | lista | não | Concorrência · Tomada de preços · Pregão · Ata de registro de preço · Dispensa · Contrato privado · Outra |
| Data-base | mês/ano | não | |
| Regime | lista | sim | Sem desoneração · Com desoneração |
| BDI obra / BDI equipamentos | % | não | |
| Valor contratado | R$ | não | |
| Início, Prazo (dias), Fim contratual | data/número | não | preencher dois calcula o terceiro |
| Fiscal, Responsável técnico, ART, CNO | texto | não | |
| Endereço, bairro, cidade, UF | texto | não | |
| Equipe da obra | lista de pessoas | não | engenheiros e assistentes (Diretoria) |
| Observação | texto longo | não | |

**Ações:** Salvar · Cancelar.
**Regras por perfil:** Diretoria edita tudo; Engenheiro edita menos Empresa e Equipe; demais só leem.

### Aba: Planilha (E1)

**O que aparece**
1. Barra: "Importar planilha (Excel)", "Exportar", busca, filtro "Situação da composição", alternar "Contratual / Ajustada".
2. Resumo: total custo, total preço, nº de itens, "% do valor com composição encontrada".
3. Árvore etapa › subetapa › item, com colunas: Nº, Código, Fonte, Descrição, Un, Qtde ajustada, Preço unit., Total, Composição (etiqueta: Encontrada na base · Própria · Não encontrada), Classe ABC, Medido acumulado, Saldo.
4. Clicar num item abre a **gaveta do serviço** à direita: composição (insumos com tipo, coeficiente, quantidade orçada e preço), critério de medição (como mede, o que remunera, normas), quantidades compradas e contratadas, botão "Solicitar compra deste item".

**Importar planilha:** escolhe o arquivo (padrão PMSP/SEA), mostra prévia (etapas, itens, fontes encontradas), confirma. Itens não encontrados ficam marcados; a gaveta permite buscar e escolher o equivalente na base ou marcar como Própria e digitar a composição.

**Aba Curva ABC** (sub-aba): serviços por valor e insumos por valor, com classes A/B/C (80/95/100).

**Regras por perfil:** Assistente técnico vê sem colunas de R$; Comprador e Financeiro só leem.

**Estado vazio:** "Esta obra ainda não tem planilha. Importe o Excel da planilha contratual."

### Aba: Aditivos (E1)

Lista de termos (nº, data, situação, prazo acrescido, valor). "+ Novo aditivo" abre o termo: escolher itens existentes e marcar Extensão, Redução ou Supressão com quantidade; "+ Adição" cria item novo (com composição). Botão "Assinar aditivo" (Diretoria) confirma: "Ao assinar, as quantidades e o valor da obra serão atualizados. O item original não é alterado." Mostra valor original, deste aditivo e atualizado.
**Estado vazio:** "Nenhum aditivo nesta obra."

### Aba: Referencial (E1)

Grade etapa × mês em %, com total por etapa (precisa somar 100%, aviso em vermelho se não) e linha de total ponderado pelo valor. Botões "Importar do Excel", "Salvar". Edição só para Diretoria e Engenheiro.
**Estado vazio:** "Digite ou importe o cronograma físico-financeiro do contrato."

### Aba: Medições (E4)

Lista de boletins (nº, período, situação, valor). Dentro do boletim: itens da planilha com quantidade ajustada, medido anterior, **medido neste boletim** (digitável), acumulado, saldo, valor; aviso se passar do saldo. Botões "Relatório fotográfico (PDF)" e "Gerar conta a receber" (quando Aprovada). Abaixo, gráfico previsto (referencial) × realizado (medido) acumulado por mês (gráfico 2).
**Estado vazio:** "Nenhuma medição ainda."

### Aba: Contratos (E2; medição de empreiteiro E4)

Lista de contratos de empreiteiro da obra (nº, empreiteiro, objeto, valor, % medido, situação). Detalhe: itens da planilha contratados (qtde, preço), medições do contrato com itens e retenção.
**Estado vazio:** "Nenhum contrato de empreiteiro nesta obra."

### Aba: RDO (E4)

Calendário do mês com o estado de cada dia (sem RDO · Rascunho · Preenchido · Fechado). O RDO do dia, em blocos:
1. Clima manhã/tarde (botões grandes).
2. Efetivo: linhas função (lista de mão de obra das composições) · Próprio/Empreiteiro · pessoas · horas · item em que trabalhou. Botão "Copiar efetivo de ontem".
3. Serviços executados: item da planilha + quantidade executada.
4. Ocorrências (texto).
5. Fotos: tirar/enviar; cada foto pede o item da planilha e a legenda.
Ações: Salvar rascunho · Marcar como preenchido · Fechar (Diretoria/Engenheiro) · PDF.
**Celular:** um bloco por vez, botões grandes, câmera direta.
**Estado vazio:** "Nenhum RDO neste dia. Toque em Criar RDO de hoje."

### Aba: Fotos (E4)

Galeria filtrável por item da planilha, data, medição. Selecionar fotos → "Usar no relatório fotográfico da medição nº".
**Estado vazio:** "Nenhuma foto nesta obra."

### Aba: FVS (E4)

Lista de fichas (item, local, data, inspetor, resultado). "+ Nova FVS": escolhe item e modelo, responde cada verificação (Conforme · Não conforme · Não se aplica), foto, resultado final (Aprovada · Reprovada · Aprovada com ressalva).
**Estado vazio:** "Nenhuma ficha de verificação ainda."

### Aba: Arquivos (E1)

Pastas (Projetos, Contrato, Medições, Outros), upload e download.
**Estado vazio:** "Nenhum arquivo nesta obra."

---

## Tela: Compras › Solicitações (E2)

**Quem acessa:** Diretoria, Comprador, Engenheiro (só suas obras).

**O que aparece:** filtros (obra, situação, solicitante, período), botão "+ Nova solicitação", lista: nº, obra, descrição, itens, necessidade, solicitante, situação (etiqueta), alerta "fora do orçado" quando houver.

**Ações**
- **+ Nova solicitação:** abre a Nova solicitação.
- **Clicar:** abre o detalhe (itens com saldo, histórico de aprovação).
- **Selecionar várias → "Cotar":** cria uma cotação (Comprador).

**Estado vazio:** "Nenhuma solicitação. Comece por uma etapa da planilha da obra."

## Tela: Nova solicitação (E2)

**Quem acessa:** Diretoria, Engenheiro, Comprador.
**Chega aqui por:** botão em Solicitações, barra inferior do celular, ou "Solicitar compra deste item" na gaveta do serviço.

**O que aparece**
1. Obra (lista) e data de necessidade.
2. Escolher etapa ou item da planilha (busca por número ou descrição).
3. Composição do(s) item(ns): insumos com caixa de marcar e campo quantidade.
4. Tabela de conferência, uma linha por insumo:

| Insumo | Un | Orçado | Já pedido | Este pedido | Saldo |
|---|---|---|---|---|---|

Saldo negativo em vermelho com "acima do orçado". Abaixo, o total do insumo na obra inteira.
5. Botão "+ Insumo não orçado": busca no cadastro de insumos; a linha entra com etiqueta "Não orçado".
6. Aviso no rodapé: "Esta solicitação vai para aprovação: 1 item acima do orçado, 1 insumo não orçado." ou "Dentro do orçado."

**Ações**
- **Salvar rascunho**, **Enviar** (vai para Aberta ou Em aprovação), **Cancelar**.

**Regras por perfil:** Assistente técnico não acessa.

**Estado vazio:** "Escolha uma etapa ou item da planilha para ver os insumos."

## Tela: Compras › Cotações e Mapa de cotação (E2)

**Lista:** nº, obra, descrição, itens, fornecedores, situação, data limite. "+ Nova cotação" (a partir de solicitações abertas).

**Mapa de cotação**
- Cabeçalho: cotação, obra, solicitações de origem, fornecedores convidados (adicionar), data limite.
- Tabela, uma linha por insumo: Insumo · Qtde · Orçado (R$/un) · Último pago (R$/un · data · fornecedor) · Tabela oficial (R$/un · fonte/mês) · uma coluna por fornecedor com o preço digitado.
- Cores: menor preço da linha em negrito com fundo verde claro; preço acima do orçado em vermelho; acima do último pago em mais de 10% em amarelo (dica ao passar o mouse com a diferença).
- Rodapé por fornecedor: subtotal, frete, condição de pagamento, prazo de entrega, total.

**Ações**
- **Compra ideal:** marca o menor preço de cada linha.
- **Marcar manualmente:** clicar na célula do fornecedor.
- **Gerar ordens de compra:** uma OC por fornecedor com os itens marcados → todas nascem "Em aprovação".

**Regras por perfil:** Comprador e Diretoria editam; Engenheiro só vê.

**Estado vazio:** "Nenhuma cotação. Selecione solicitações abertas e clique em Cotar."

## Tela: Compras › Ordens de compra (E2)

Lista: nº, obra, fornecedor, valor, entrega prevista, situação. Detalhe: itens, aprovações (quem, quando, situação), recebimentos. Ações: Enviar ao fornecedor (PDF/e-mail, depois de Aprovada), Registrar recebimento (total/parcial), Cancelar.
**Estado vazio:** "Nenhuma ordem de compra."

## Tela: Compras › Notas fiscais e Conciliação (E3)

**Lista:** empresa, emitente, nº, emissão, valor, OC, situação (Recebida · Conciliável · Com diferença · Conciliada · Arquivada). Filtro padrão: Conciliável e Com diferença. Botão "Importar XML" (manual).

**Conciliação:** lado a lado, por item: Item da nota · Qtd · Preço | Item da OC · Qtd · Preço | situação (✅ ou ⚠️ "qtd +8", "preço +2,8%"). Item "Sem par": escolher o insumo/item da OC. 

**Ações:** Confirmar conciliação (só com tudo casado e quantidade exata) → recebimento + conta a pagar · Devolver ao fornecedor / Pedir carta de correção (registra observação) · Arquivar.
**Estado vazio:** "Nenhuma nota aguardando conciliação."

## Tela: Compras › Contratos (E2)

Lista geral de contratos de empreiteiro de todas as obras; mesmo detalhe da aba Contratos da obra. "+ Novo contrato": empreiteiro, obra, itens da planilha (qtde, preço), retenção, vigência, arquivo → nasce "Em aprovação".

---

## Tela: Financeiro › Contas a pagar (E3)

**Quem acessa:** Financeiro, Diretoria (Comprador: só as ligadas a OC, só leitura).

**O que aparece:** filtros (empresa, obra, fornecedor, vencimento — padrão próximos 30 dias, situação), totais no topo (vencidas, hoje, próximos 7 dias, programadas), lista de parcelas: vencimento, empresa, obra, fornecedor, documento, descrição, valor, situação.

**Ações**
- **+ Novo documento:** natureza, tipo, fornecedor, obra, descrição, valor, parcelas, plano de contas, apropriação (item da planilha ou etapa), anexo.
- **Programar (em lote):** escolhe conta bancária e data → Programada.
- **Dar baixa (em lote ou uma):** data de pagamento, valor pago, comprovante → Paga.
- **Cancelar**.

**Estado vazio:** "Nenhuma conta a pagar no período."

## Tela: Financeiro › Contas a receber (E3)

Medições faturadas e outros recebíveis: órgão, obra, medição nº, vencimento, valor bruto, retenções, líquido, situação. Ação: Dar baixa (recebida).
**Estado vazio:** "Nenhuma conta a receber no período."

## Tela: Financeiro › Fluxo de caixa e Conciliação bancária (E3)

Fluxo por empresa e conta: saldo inicial, entradas, saídas, saldo, por dia/semana/mês (realizado + programado). Conciliação: importar OFX do Inter, casar movimento com parcela paga, criar documento a partir de movimento sem par.

---

## Tela: Aprovações (E2)

**Quem acessa:** Diretoria (aprovadores).

**O que aparece:** abas "Para aprovar" (padrão), "Aprovadas", "Reprovadas". Lista agrupada por obra; cada linha: tipo, nº, fornecedor, valor, motivo (Alçada · Acima do orçado · Insumo não orçado), saldo do orçamento depois da compra, quem pediu, há quantos dias, situação dos outros níveis ("Emerson: aprovado").

**Ações**
- **Abrir:** mostra o documento completo (itens, mapa de cotação de origem, saldo).
- **Aprovar** (uma ou em lote).
- **Reprovar:** exige justificativa.

**Estado vazio:** "Nada para aprovar agora."

---

## Tela: Relatórios (E4)

Lista dos relatórios com filtros comuns (empresa, obra, período) e exportação Excel/PDF: Previsto × realizado · Curva ABC · Ordens de compra · Histórico de preços (por insumo, todas as obras) · Contas a pagar e receber · Fluxo de caixa · Apropriação (custo por item da planilha: orçado × comprado × pago) · Resumo da obra. Mais: RDO em PDF e Relatório fotográfico da medição (a partir das abas da obra).

---

## Tela: Assistente (E4)

Painel lateral que abre pelo botão flutuante. Conversa em texto. Três atalhos: "Perguntar sobre as obras", "Montar uma solicitação", "Buscar na tabela de referência". Ao montar solicitação, mostra a prévia (obra, itens da planilha, insumos, quantidades, saldo) com botão "Abrir na Nova solicitação" — nunca envia sozinho. Respostas respeitam o perfil (Assistente técnico nunca recebe valores).

---

## Tela: Cadastros (E1–E3)

Acessada pelo ícone ⚙. Abas: Empresas · Órgãos · Fornecedores · Insumos · Unidades · Bases de referência · Plano de contas · Contas bancárias · Modelos de FVS · Usuários e acessos · Alçadas de aprovação. Cada aba: lista com busca, "+ Novo", editar, desativar.

- **Bases de referência:** lista das bases (fonte, mês, regime, vigente); consulta em árvore com busca por código novo, formatado ou antigo; gaveta do serviço (composição, critério, normas); "Importar base" (Diretoria).
- **Usuários e acessos:** pendentes no topo com "Liberar" (escolher perfil e obras); demais com perfil, obras, ativo.
- **Alçadas:** por empresa e tipo de documento, até 4 linhas (nível, aprovador, valor mínimo, obrigatório).

---

## Textos do sistema

- Botões: Salvar · Cancelar · Novo · Enviar · Aprovar · Reprovar · Programar · Dar baixa · Importar · Exportar.
- Confirmação de cancelamento: "Cancelar este registro? Ele continua no histórico, mas deixa de contar nos totais."
- Confirmação de exclusão (só rascunho, só Diretoria): "Excluir este rascunho? Esta ação não pode ser desfeita."
- Aviso de conta pendente: "Sua conta foi criada e está aguardando liberação do administrador."
- Erro genérico: "Não foi possível salvar. Verifique sua conexão e tente de novo."
- Sem permissão: "Você não tem acesso a esta informação."

## Dados de exemplo

**Empresas:** ABCON Consultoria e Engenharia (Empresa) · Consórcio Córregos SP (Consórcio, 50%).

**Órgãos:** SIURB · Subprefeitura São Mateus · SEHAB/CDHU · Tetra-Base Engenharia (Privado).

**Usuários:** Bruno (Diretoria) · Emerson (Diretoria) · Ricardo (Engenheiro, obras 2.1 e CCSM) · Ana (Assistente técnico, obra CCSM) · Mirela (Comprador) · Paula (Financeiro) · Lucas (Pendente).

**Obras (8):**
1. 2.1 Conjunto Habitacional São Francisco — Tetra-Base · Subcontratada · Em andamento · contratado R$ 3.352.730,53 · medido 27% · custo 32% do orçado (vermelho) · fim 26/10/2026 (vencido).
2. CCSM Casa de Cultura São Mateus — Subprefeitura São Mateus · Obra pública · Em andamento · R$ 4.120.000,00 · medido 18% · custo 15% (verde) · fim 30/09/2027.
3. Córrego Lajeado — SIURB · Consórcio Córregos · Em andamento · R$ 18.427.737,66 · medido 62% · custo 58% (amarelo).
4. Campo Real — Secretaria · Em andamento · medido 84%.
5. Cemei Domingos Delgado — SIURB · Finalizada.
6. Contenção Rua X — SIURB · Paralisada.
7. Casa Viva — Privado · Não iniciada.
8. Calçada Fundação — Subprefeitura · Cancelada.

**Planilha CCSM (amostra):** Etapa 1 Serviços preliminares; item 1.1 01-001-007 EDIF "Tapume de chapa compensada" m² 210 (Encontrada na base); item 2.4 CDHU-CPOS "Estrutura metálica — grade" kg 1.850 (Encontrada); item 2.9 CPU "Gradil especial" m 120 (Própria); item 3.2 código antigo 50305 (Não encontrada).

**Solicitações (6):** 3040 CCSM "Material para confecção do gride" (chapa de aço nº 14 57,2 m², tubo aço carbono 6 m e 102 m) — Aberta · 3041 CCSM tubo 1" 110 m com saldo −8 m — Em aprovação · 3042 2.1 cimento 30 sc — Em cotação · 3043 Córrego Lajeado — Pedido emitido · 3044 — Recebida · 3045 — Não aprovada · 3046 — Rascunho.

**Cotação 3055:** DPS 275V, 3 un — orçado 52,00 · último pago 47,80 (out/26, Andra) · SIURB jul/26 55,12 · Andra 49,36 · Fornecedor B 51,00 · Fornecedor C sem preço → Pedido gerado. **Cotação 3056:** cimento — fornecedor A 38,90 (acima do orçado 34,50, vermelho), B 41,00 (amarelo).

**Ordens de compra (5):** 4834 R$ 61,00 Em aprovação · 4838 R$ 6.780,00 Em aprovação (Bruno aprovado, Emerson pendente) · 4812 R$ 8.976,00 Aprovada · 4800 Recebida parcialmente · 4790 Cancelada.

**Notas (4):** Conciliável (casa com 4838) · Com diferença (tubo 110 × 102 m) · Conciliada · Recebida sem OC.

**Contas a pagar (8):** VT Dezembro (Folha, Programada) · Estagiária (Paga) · Andaime (A pagar, vence amanhã) · Estrutura (vencida) · NF 1890 (Prevista, da OC) · Locação container (Programada) · Aluguel (Paga) · Cancelada.

**Aprovações (5):** 2 OCs pendentes há 3 dias · contrato R$ 60.000,16 pendente · solicitação 3041 acima do orçado · 1 reprovada ("preço acima do último pago").

**RDO CCSM:** 3 dias da última semana — 2 pedreiros 16 h no item 2.4, 3 serventes 24 h, empreiteiro de gradil 2 pessoas; clima Bom; 4 fotos ligadas a itens.

**Medições:** CCSM boletim 1 (Faturada) e boletim 2 (Em elaboração).

## Critérios de aceite

- [ ] Cada perfil abre na sua tela inicial (Diretoria no Painel, Engenheiro e Assistente em Obras, Comprador em Solicitações, Financeiro em Contas a pagar).
- [ ] Engenheiro e Assistente só veem as obras em que estão.
- [ ] Assistente técnico não vê nenhum valor em R$ em nenhuma tela, nem no Assistente.
- [ ] Na Nova solicitação, digitar uma quantidade atualiza o saldo na hora e pinta de vermelho quando fica negativo.
- [ ] Solicitação com saldo negativo ou insumo não orçado mostra o aviso de aprovação antes de enviar.
- [ ] O mapa de cotação mostra orçado, último pago e tabela oficial em todas as linhas que tiverem esses dados, com as cores de alerta.
- [ ] "Gerar ordens de compra" cria uma OC por fornecedor, todas "Em aprovação".
- [ ] Aprovar em lote funciona e reprovar sem justificativa é bloqueado.
- [ ] A conciliação só permite confirmar com todas as quantidades iguais.
- [ ] Programar e dar baixa em lote funcionam a partir da seleção de várias parcelas.
- [ ] Importar a planilha de exemplo mostra a prévia e marca as composições encontradas, próprias e não encontradas.
- [ ] Assinar aditivo atualiza o valor e a quantidade ajustada sem mudar o item original.
- [ ] RDO funciona no celular, um bloco por vez, com foto da câmera ligada a um item.
- [ ] Toda lista tem estado vazio com texto próprio.
- [ ] Criar um registro faz ele aparecer na lista sem recarregar a página.

## A conta que vai chegar depois

- `[PENDENTE: serviço de NF-e]` — até lá, "Importar XML" manual.
- `[PENDENTE: modelo do PDF de RDO e do relatório fotográfico exigido pelos órgãos]` — por enquanto, modelo ABCON simples.

## Decidir depois de usar

- `[DESCOBRIR NO USO: números do Painel]` — contratado, medido, custo e margem.
- `[DESCOBRIR NO USO: tolerância de preço na nota]` — qualquer diferença alerta.
