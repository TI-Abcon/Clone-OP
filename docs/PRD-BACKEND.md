# PRD Backend — Gestão de Obras ABCON

> Especificação dos dados e das permissões. Lido na etapa de criar o banco no Supabase.
> O SQL não está aqui: ele é escrito na hora de construir, a partir desta descrição.
> Fonte das decisões: `PLANO-DO-PROJETO.md`. As tabelas estão agrupadas pela entrega em que nascem (E1 a E4).

## Convenções

- Tabelas no plural, em minúsculo, sem acento, com underline: `planilha_itens`.
- Colunas em minúsculo com underline: `data_inicio`, `responsavel_id`.
- Toda tabela tem `id` (uuid gerado pelo banco) e `created_at` (timestamptz automático). Tabelas editáveis têm também `updated_at` e `created_by` (uuid de `profiles`).
- Chave estrangeira termina em `_id`.
- Campo de lista fechada vira CHECK, e o texto é **idêntico** ao da interface (com acento e maiúscula, como aparece na tela).
- Datas como `date` ou `timestamptz`. Dinheiro como `numeric(14,2)`. Quantidades e coeficientes como `numeric(18,6)`. Preço unitário como `numeric(14,4)`.
- Foto e PDF vão para o Storage; o banco guarda só o caminho.
- Nada é apagado de verdade em tabelas de negócio: usam `ativo` ou situação `Cancelada`. Apagar de verdade só a Diretoria, e só em rascunho.

---

## Unidade principal

**Obra**, e existe mais de uma. Toda tabela que pertence a uma obra tem `obra_id`. Toda obra pertence a uma **empresa** (`empresa_id`): ABCON ou consórcio. A tabela `membros_obra` diz quem trabalha em qual obra. Bases de referência, insumos, unidades e fornecedores são do grupo (sem `obra_id`).

Função de apoio (vira função no banco): **pode_ver_obra(obra_id)** = verdadeiro se o perfil é Diretoria, Comprador ou Financeiro (e está ativo), ou se a pessoa está em `membros_obra` daquela obra. **pode_ver_valores()** = falso só para Assistente técnico.

---

# Entrega 1 — Base

## Tabela `empresas`
Para que serve: ABCON e cada consórcio, com o próprio CNPJ e financeiro.

| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | chave |
| razao_social | text | sim | |
| nome_curto | text | sim | ex.: "ABCON", "Consórcio Córregos" |
| cnpj | text | sim | único, só dígitos |
| tipo | text | sim | CHECK: `Empresa`, `Consórcio` |
| participacao_abcon | numeric(5,2) | não | % da ABCON no consórcio |
| certificado_validade | date | não | do certificado A1 (o arquivo fica fora do banco, no cofre do serviço de NF-e) |
| ativo | boolean | sim | padrão verdadeiro |
| created_at | timestamptz | sim | |

## Tabela `profiles`
Liga o login à pessoa e guarda o perfil.

| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | é o próprio id do login |
| nome | text | sim | |
| email | text | sim | único |
| role | text | sim | CHECK: `Pendente`, `Diretoria`, `Engenheiro`, `Assistente técnico`, `Comprador`, `Financeiro` |
| telefone | text | não | |
| ativo | boolean | sim | padrão verdadeiro |
| created_at | timestamptz | sim | |

Criado por gatilho no cadastro com `role = Pendente`. A primeira conta do sistema nasce `Diretoria`.

## Tabela `membros_obra`
Quem trabalha em qual obra (engenheiro e assistente técnico enxergam só essas).

| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | |
| obra_id | uuid | sim | |
| profile_id | uuid | sim | |
| funcao | text | sim | CHECK: `Engenheiro responsável`, `Engenheiro`, `Assistente técnico` |
| created_at | timestamptz | sim | |

Único por (obra_id, profile_id).

## Tabela `orgaos`
Clientes e órgãos contratantes (SIURB, subprefeituras, CDHU, construtora contratante).

| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | |
| nome | text | sim | |
| sigla | text | não | ex.: SIURB |
| cnpj | text | não | |
| tipo | text | sim | CHECK: `Público`, `Privado` |
| contato_nome, contato_email, contato_telefone | text | não | |
| ativo | boolean | sim | |
| created_at | timestamptz | sim | |

## Tabela `obras`

| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | |
| empresa_id | uuid | sim | ABCON ou consórcio |
| orgao_id | uuid | sim | contratante |
| codigo | text | sim | ex.: "2.1" — único por empresa |
| nome | text | sim | |
| nome_curto | text | sim | para cards |
| situacao | text | sim | CHECK: `Não iniciada`, `Em andamento`, `Paralisada`, `Finalizada`, `Cancelada` |
| categoria | text | sim | CHECK: `Obra pública`, `Obra privada`, `Subcontratada` |
| numero_contrato | text | não | |
| processo_administrativo | text | não | |
| modalidade | text | não | CHECK: `Concorrência`, `Tomada de preços`, `Pregão`, `Ata de registro de preço`, `Dispensa`, `Contrato privado`, `Outra` |
| ata_registro_preco | text | não | |
| data_base | date | não | mês da tabela de referência |
| regime_desoneracao | text | sim | CHECK: `Sem desoneração`, `Com desoneração` |
| bdi_obra | numeric(6,2) | não | % |
| bdi_equipamentos | numeric(6,2) | não | % |
| valor_contratado | numeric(14,2) | não | valor original |
| data_inicio | date | não | |
| prazo_dias | integer | não | |
| data_fim_contratual | date | não | |
| fiscal_nome | text | não | |
| responsavel_tecnico | text | não | |
| art | text | não | |
| cno | text | não | |
| endereco, bairro, cidade, uf | text | não | |
| observacao | text | não | |
| created_at, updated_at | timestamptz | sim | |

**Calculados (consulta, não coluna):** valor atualizado = valor_contratado + aditivos assinados; % medido; % custo sobre orçado; dias para o fim.

## Tabela `unidades`
| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | |
| sigla | text | sim | único: m, m², m³, kg, un, h, vb… |
| descricao | text | sim | |

## Tabela `bases_referencia`
Uma tabela oficial num mês e regime.

| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | |
| fonte | text | sim | CHECK: `PMSP-EDIF`, `PMSP-INFRA`, `PMSP-AUX`, `CDHU`, `CDHU-CPOS`, `SINAPI`, `FDE`, `Própria` |
| data_base | date | sim | primeiro dia do mês |
| regime | text | sim | CHECK: `Sem desoneração`, `Com desoneração` |
| bdi_referencia | numeric(6,2) | não | |
| encargos_referencia | numeric(6,2) | não | |
| vigente | boolean | sim | uma vigente por fonte+regime |
| created_at | timestamptz | sim | |

## Tabela `base_servicos`
Serviços (composições) de uma base.

| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | |
| base_id | uuid | sim | |
| codigo | text | sim | código atual |
| codigo_antigo | text | não | para planilhas antigas (10107 → 1001007) |
| grupo, subgrupo | text | não | |
| descricao | text | sim | |
| unidade_id | uuid | sim | |
| custo_unitario | numeric(14,4) | não | |
| criterio_como_mede | text | não | |
| criterio_o_que_remunera | text | não | |
| normas | text | não | |
| detalhe_tecnico_ref | text | não | página/código do caderno |
| created_at | timestamptz | sim | |

Único por (base_id, codigo). Índice em codigo, codigo_antigo e busca textual em descricao.

## Tabela `insumos`
Cadastro único de insumos do grupo (da base ou próprio).

| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | |
| codigo | text | não | código na base de origem |
| fonte | text | não | mesma lista de `bases_referencia.fonte` |
| descricao | text | sim | |
| unidade_id | uuid | sim | |
| tipo | text | sim | CHECK: `Material`, `Mão de obra`, `Equipamento`, `Serviço de terceiro`, `Outro` |
| categoria | text | não | agrupamento para compras (aço, concreto, elétrica…) |
| ativo | boolean | sim | |
| created_at | timestamptz | sim | |

## Tabela `base_insumo_precos`
Preço de referência do insumo em cada base (alimenta "tabela oficial" no mapa).

| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | |
| base_id | uuid | sim | |
| insumo_id | uuid | sim | |
| preco | numeric(14,4) | sim | |

Único por (base_id, insumo_id).

## Tabela `base_composicao_itens`
Insumos (e composições auxiliares) de cada serviço da base.

| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | |
| servico_id | uuid | sim | `base_servicos` |
| insumo_id | uuid | não | um dos dois preenchido |
| servico_auxiliar_id | uuid | não | composição auxiliar |
| coeficiente | numeric(18,6) | sim | por unidade do serviço |

## Tabela `planilha_itens`
A planilha contratual (orçamento) da obra: etapas e itens. É o centro do sistema.

| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | |
| obra_id | uuid | sim | |
| pai_id | uuid | não | etapa/subetapa acima |
| tipo | text | sim | CHECK: `Etapa`, `Subetapa`, `Item` |
| numero | text | sim | ex.: "2.4.3" |
| ordem | integer | sim | ordem de exibição |
| codigo | text | não | código na fonte |
| fonte | text | não | EDIF, CDHU-CPOS, SINAPI, FDE, CPU… |
| descricao | text | sim | |
| unidade_id | uuid | não | só item |
| quantidade_contratual | numeric(18,6) | não | |
| custo_unitario | numeric(14,4) | não | referencial |
| preco_unitario | numeric(14,4) | não | proposta/contratado |
| bdi | numeric(6,2) | não | % do grupo |
| base_servico_id | uuid | não | composição ligada |
| situacao_composicao | text | sim | CHECK: `Encontrada na base`, `Própria`, `Não encontrada` |
| origem | text | sim | CHECK: `Contrato`, `Aditivo` |
| aditivo_id | uuid | não | se nasceu de aditivo |
| classe_abc | text | não | CHECK: `A`, `B`, `C` (recalculada) |
| created_at, updated_at | timestamptz | sim | |

**Regra:** item contratual nunca é apagado nem tem a quantidade original alterada; mudanças vêm por `aditivo_itens`. Quantidade ajustada = contratual + extensões − reduções (supressão zera).

## Tabela `planilha_item_insumos`
Composição "congelada" do item na obra: insumos, coeficiente e **quantidade orçada**. É dela que sai o saldo das compras.

| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | |
| obra_id | uuid | sim | |
| planilha_item_id | uuid | sim | |
| insumo_id | uuid | sim | |
| coeficiente | numeric(18,6) | sim | |
| quantidade_orcada | numeric(18,6) | sim | coeficiente × quantidade ajustada do item (recalculada a cada aditivo) |
| preco_unitario_orcado | numeric(14,4) | não | da base na data-base |

Gerada na importação (explodindo a composição da base, inclusive auxiliares) ou digitada para composição própria. Índice em (obra_id, insumo_id).

## Tabela `aditivos`
| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | |
| obra_id | uuid | sim | |
| numero | integer | sim | único por obra |
| data_assinatura | date | não | |
| situacao | text | sim | CHECK: `Em elaboração`, `Assinado`, `Cancelado` |
| prazo_dias_acrescido | integer | não | |
| objeto | text | não | |
| arquivo_path | text | não | PDF no Storage |
| created_at | timestamptz | sim | |

## Tabela `aditivo_itens`
| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | |
| aditivo_id | uuid | sim | |
| planilha_item_id | uuid | sim | item existente ou o item novo criado pela Adição |
| tipo | text | sim | CHECK: `Adição`, `Extensão`, `Redução`, `Supressão` |
| quantidade | numeric(18,6) | sim | positiva |
| preco_unitario | numeric(14,4) | não | |

**Regra:** só aditivo `Assinado` altera a quantidade ajustada, o valor atualizado e o referencial. Ao assinar, grava uma versão em `versoes_planilha`.

## Tabela `referencial_contratual`
Cronograma físico-financeiro do edital: % previsto por etapa × mês.

| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | |
| obra_id | uuid | sim | |
| planilha_item_id | uuid | sim | a etapa |
| mes | date | sim | primeiro dia do mês |
| percentual | numeric(7,4) | sim | % da etapa no mês |
| aditivo_id | uuid | não | se veio de aditivo |

Único por (planilha_item_id, mes, aditivo_id). Soma por etapa = 100%.

## Tabela `versoes_planilha`
Foto da planilha ajustada e do referencial a cada aditivo assinado (base para cenários na v2).

| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | |
| obra_id | uuid | sim | |
| aditivo_id | uuid | não | |
| dados | jsonb | sim | itens com quantidade/preço ajustados + referencial |
| created_at | timestamptz | sim | |

## Tabela `auditoria`
Trilha de alterações em tabelas de negócio (quem, quando, o quê, antes e depois). Gravada por gatilho.

---

# Entrega 2 — Compras

## Tabela `fornecedores`
| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | |
| razao_social | text | sim | |
| nome_fantasia | text | não | |
| cnpj_cpf | text | sim | único |
| tipo | text | sim | CHECK: `Fornecedor`, `Empreiteiro`, `Prestador de serviço` |
| categorias | text[] | não | |
| contato_nome, email, telefone | text | não | |
| banco, agencia, conta, pix | text | não | |
| ativo | boolean | sim | |
| created_at | timestamptz | sim | |

## Tabela `solicitacoes`
| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | |
| obra_id | uuid | sim | |
| numero | integer | sim | sequencial por empresa |
| descricao | text | não | |
| data_necessidade | date | sim | |
| situacao | text | sim | CHECK: `Rascunho`, `Em aprovação`, `Aberta`, `Em cotação`, `Pedido emitido`, `Recebida`, `Não aprovada`, `Cancelada` |
| solicitante_id | uuid | sim | |
| origem | text | sim | CHECK: `Tela`, `Assistente` |
| created_at, updated_at | timestamptz | sim | |

## Tabela `solicitacao_itens`
| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | |
| solicitacao_id | uuid | sim | |
| obra_id | uuid | sim | |
| planilha_item_id | uuid | não | item da planilha de onde veio (vazio se não orçado avulso) |
| insumo_id | uuid | sim | |
| quantidade | numeric(18,6) | sim | > 0 |
| orcado | boolean | sim | falso = insumo não orçado |
| saldo_no_pedido | numeric(18,6) | sim | foto do saldo no momento do envio |
| observacao | text | não | |
| situacao | text | sim | CHECK: `Pendente`, `Em cotação`, `Comprado`, `Rejeitado` |

**Saldo (consulta):** orçado = soma de `planilha_item_insumos.quantidade_orcada` (obra, insumo e, se houver, item); já pedido = soma das quantidades em `solicitacao_itens` não rejeitados e não cancelados da mesma obra+insumo(+item), excluindo esta; saldo = orçado − já pedido − este pedido. A tela mostra por item e o total do insumo na obra.

**Regra:** ao enviar, se algum item tem saldo negativo ou `orcado = falso`, a solicitação vai para `Em aprovação`; senão, `Aberta`.

## Tabela `cotacoes`
| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | |
| empresa_id | uuid | sim | |
| obra_id | uuid | sim | |
| numero | integer | sim | |
| descricao | text | não | |
| data_limite | date | não | |
| situacao | text | sim | CHECK: `Nova`, `Enviada`, `Respondida parcialmente`, `Respondida`, `Pedido parcial`, `Pedido gerado`, `Cancelada` |
| comprador_id | uuid | sim | |
| created_at | timestamptz | sim | |

Os itens da cotação são os `solicitacao_itens` ligados (tabela `cotacao_itens`: cotacao_id, solicitacao_item_id, quantidade).

## Tabela `cotacao_fornecedores`
| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | |
| cotacao_id | uuid | sim | |
| fornecedor_id | uuid | sim | |
| condicao_pagamento | text | não | |
| prazo_entrega_dias | integer | não | |
| frete | numeric(14,2) | não | |
| situacao | text | sim | CHECK: `Aguardando`, `Respondida`, `Recusou` |

## Tabela `cotacao_precos`
| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | |
| cotacao_fornecedor_id | uuid | sim | |
| cotacao_item_id | uuid | sim | |
| preco_unitario | numeric(14,4) | não | vazio = não cotou |
| selecionado | boolean | sim | escolhido para a OC |

**Referências do mapa (consulta, por insumo):** orçado = `planilha_item_insumos.preco_unitario_orcado`; último pago = último `ordem_compra_itens.preco_unitario` do mesmo insumo em qualquer obra, de OC não cancelada (com data e fornecedor); tabela oficial = `base_insumo_precos` da base vigente no regime da obra. Alertas: preço > orçado → vermelho; preço > último pago × 1,10 → amarelo.

## Tabela `ordens_compra`
| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | |
| empresa_id | uuid | sim | |
| obra_id | uuid | sim | |
| numero | integer | sim | |
| fornecedor_id | uuid | sim | |
| cotacao_id | uuid | não | |
| valor_total | numeric(14,2) | sim | |
| frete | numeric(14,2) | não | |
| condicao_pagamento | text | não | |
| data_entrega_prevista | date | não | |
| situacao | text | sim | CHECK: `Em aprovação`, `Aprovada`, `Enviada`, `Recebida parcialmente`, `Recebida`, `Não aprovada`, `Cancelada` |
| created_by | uuid | sim | |
| created_at | timestamptz | sim | |

## Tabela `ordem_compra_itens`
| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | |
| ordem_compra_id | uuid | sim | |
| obra_id | uuid | sim | |
| solicitacao_item_id | uuid | não | |
| planilha_item_id | uuid | não | apropriação |
| insumo_id | uuid | sim | |
| quantidade | numeric(18,6) | sim | |
| preco_unitario | numeric(14,4) | sim | |
| quantidade_recebida | numeric(18,6) | sim | padrão 0 |

## Tabela `recebimentos`
| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | |
| ordem_compra_id | uuid | sim | |
| nota_fiscal_id | uuid | não | |
| data | date | sim | |
| recebido_por | uuid | sim | |
| itens | jsonb | sim | ordem_compra_item_id + quantidade |

## Tabela `contratos`
Contratos de empreiteiro/prestador ligados aos itens da planilha.

| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | |
| empresa_id | uuid | sim | |
| obra_id | uuid | sim | |
| numero | integer | sim | |
| fornecedor_id | uuid | sim | |
| objeto | text | sim | |
| valor_total | numeric(14,2) | sim | |
| retencao_percentual | numeric(5,2) | não | caução |
| data_inicio, data_fim | date | não | |
| situacao | text | sim | CHECK: `Em aprovação`, `Ativo`, `Encerrado`, `Não aprovado`, `Cancelado` |
| arquivo_path | text | não | |
| created_at | timestamptz | sim | |

## Tabela `contrato_itens`
| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | |
| contrato_id | uuid | sim | |
| obra_id | uuid | sim | |
| planilha_item_id | uuid | sim | serviço contratado |
| quantidade | numeric(18,6) | sim | |
| preco_unitario | numeric(14,4) | sim | |

(Avanço de contratações = quantidade contratada ÷ quantidade ajustada do item.)

## Tabela `alcadas_aprovacao`
Até 4 níveis por empresa e tipo.

| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | |
| empresa_id | uuid | sim | |
| tipo_documento | text | sim | CHECK: `Solicitação fora do orçado`, `Ordem de compra`, `Contrato`, `Documento a pagar` |
| nivel | integer | sim | CHECK: 1 a 4 |
| aprovador_id | uuid | sim | profile com role Diretoria |
| valor_minimo | numeric(14,2) | sim | padrão 0 (nível entra a partir deste valor) |
| obrigatorio | boolean | sim | |

Configuração inicial: Ordem de compra e Contrato → nível 1 Diretor, nível 2 Emerson, ambos obrigatórios, valor mínimo 0.

## Tabela `aprovacoes`
Uma linha por aprovador por documento.

| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | |
| empresa_id | uuid | sim | |
| obra_id | uuid | sim | |
| tipo_documento | text | sim | mesma lista de `alcadas_aprovacao` |
| documento_id | uuid | sim | id da solicitação/OC/contrato/documento |
| valor | numeric(14,2) | sim | |
| motivo | text | sim | CHECK: `Alçada`, `Acima do orçado`, `Insumo não orçado` |
| nivel | integer | sim | |
| aprovador_id | uuid | sim | |
| situacao | text | sim | CHECK: `Pendente`, `Aprovado`, `Reprovado` |
| justificativa | text | não | obrigatória quando Reprovado |
| respondido_em | timestamptz | não | |
| created_at | timestamptz | sim | |

**Regras:** o documento só avança quando todos os níveis obrigatórios estão `Aprovado`; um `Reprovado` reprova o documento. Quem criou o documento não aprova o próprio.

---

# Entrega 3 — Dinheiro

## Tabela `contas_bancarias`
empresa_id, banco, agencia, conta, descricao, saldo_inicial (numeric), data_saldo_inicial, ativo.

## Tabela `plano_contas`
Árvore gerencial: codigo, descricao, pai_id, tipo (CHECK: `Receita`, `Despesa`), ativo.

## Tabela `notas_fiscais`
| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | |
| empresa_id | uuid | sim | pelo CNPJ destinatário |
| obra_id | uuid | não | definida na conciliação |
| chave_acesso | text | sim | única |
| numero, serie | text | sim | |
| emitente_cnpj | text | sim | |
| fornecedor_id | uuid | não | |
| data_emissao | date | sim | |
| valor_total | numeric(14,2) | sim | |
| xml_path | text | sim | Storage |
| origem | text | sim | CHECK: `SEFAZ`, `Upload` |
| situacao | text | sim | CHECK: `Recebida`, `Conciliável`, `Com diferença`, `Conciliada`, `Arquivada` |
| ordem_compra_id | uuid | não | |
| duplicatas | jsonb | não | parcelas da nota |
| created_at | timestamptz | sim | |

## Tabela `nota_itens`
nota_fiscal_id, numero_item, codigo_fornecedor, descricao, unidade, quantidade, preco_unitario, valor, ordem_compra_item_id (casado), insumo_id, situacao_casamento (CHECK: `Casado`, `Diferença de quantidade`, `Diferença de preço`, `Sem par`).

## Tabela `vinculos_fornecedor_insumo`
Memória da conciliação: fornecedor_id, codigo_fornecedor, descricao_fornecedor, insumo_id, fator_conversao (numeric, padrão 1), confirmado_por, created_at. Único por (fornecedor_id, codigo_fornecedor).

## Tabela `documentos_financeiros`
| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | |
| empresa_id | uuid | sim | |
| obra_id | uuid | não | |
| natureza | text | sim | CHECK: `A pagar`, `A receber` |
| tipo | text | sim | CHECK: `Nota fiscal`, `Boleto`, `Recibo`, `Folha`, `Imposto`, `Medição`, `Outro` |
| numero | text | não | |
| fornecedor_id | uuid | não | a pagar |
| orgao_id | uuid | não | a receber |
| ordem_compra_id | uuid | não | |
| contrato_id | uuid | não | |
| nota_fiscal_id | uuid | não | |
| medicao_id | uuid | não | a receber |
| descricao | text | sim | |
| valor_total | numeric(14,2) | sim | |
| retencoes | jsonb | não | ISS, INSS, caução… |
| plano_conta_id | uuid | sim | |
| situacao | text | sim | CHECK: `Prevista`, `Em aprovação`, `A pagar`, `A receber`, `Programada`, `Paga`, `Recebida`, `Cancelada` |
| created_at | timestamptz | sim | |

## Tabela `parcelas`
documento_id, numero, vencimento (date), valor (numeric), situacao (CHECK: `Aberta`, `Programada`, `Paga`, `Recebida`, `Cancelada`), conta_bancaria_id, data_programada, data_pagamento, valor_pago, comprovante_path, baixado_por.

## Tabela `apropriacoes`
documento_id, obra_id, planilha_item_id (item ou etapa), insumo_id (opcional), percentual ou valor (numeric). Soma por documento = 100% / valor total. Nascidos de OC copiam a apropriação dos itens da OC.

## Tabela `movimentos_bancarios`
conta_bancaria_id, data, descricao, valor (+/−), origem (CHECK: `OFX`, `Manual`), parcela_id (conciliada), conciliado (boolean).

---

# Entrega 4 — Campo, medição e visão

## Tabela `rdos`
| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | |
| obra_id | uuid | sim | |
| data | date | sim | único por obra |
| clima_manha, clima_tarde | text | não | CHECK: `Bom`, `Nublado`, `Chuva fraca`, `Chuva forte`, `Impraticável` |
| ocorrencias | text | não | |
| situacao | text | sim | CHECK: `Rascunho`, `Preenchido`, `Fechado` |
| autor_id | uuid | sim | |
| created_at | timestamptz | sim | |

## Tabela `rdo_efetivo`
Efetivo por função — base do histograma real.

| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | |
| rdo_id | uuid | sim | |
| obra_id | uuid | sim | |
| insumo_id | uuid | sim | a função como insumo de mão de obra (Pedreiro, Servente…) — mesma chave das composições |
| vinculo | text | sim | CHECK: `Próprio`, `Empreiteiro` |
| contrato_id | uuid | não | se empreiteiro |
| quantidade_pessoas | numeric(8,2) | sim | |
| horas | numeric(8,2) | sim | horas totais da função no dia |
| planilha_item_id | uuid | não | item em que trabalhou |

## Tabela `rdo_apontamentos`
rdo_id, obra_id, planilha_item_id, quantidade_executada (numeric), observacao.

## Tabela `fotos`
| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | |
| obra_id | uuid | sim | |
| path | text | sim | Storage, comprimida |
| data_foto | timestamptz | sim | |
| planilha_item_id | uuid | não | serviço da foto |
| rdo_id | uuid | não | |
| medicao_id | uuid | não | entra no relatório fotográfico |
| fvs_registro_id | uuid | não | |
| local | text | não | ex.: "Bloco B, 2º pav." |
| legenda | text | não | |
| autor_id | uuid | sim | |

## Tabela `medicoes`
Boletim de medição ao órgão/contratante.

| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| id | uuid | sim | |
| obra_id | uuid | sim | |
| numero | integer | sim | único por obra |
| periodo_inicio, periodo_fim | date | sim | |
| situacao | text | sim | CHECK: `Em elaboração`, `Enviada`, `Aprovada`, `Faturada` |
| valor_total | numeric(14,2) | não | calculado |
| created_at | timestamptz | sim | |

## Tabela `medicao_itens`
medicao_id, obra_id, planilha_item_id, quantidade_medida (numeric), preco_unitario (numeric), valor (numeric). Regra: acumulado medido do item ≤ quantidade ajustada (o banco recusa acima).

## Tabelas `medicoes_contrato` e `medicao_contrato_itens`
Medição de empreiteiro: contrato_id, obra_id, numero, periodo, situacao (CHECK: `Em elaboração`, `Aprovada`, `Paga`), valor, retencao; itens com contrato_item_id, quantidade_medida, valor. Aprovada → gera documento a pagar.

## Tabelas `fvs_modelos`, `fvs_modelo_itens`, `fvs_registros`, `fvs_respostas`
- Modelo: nome, base_servico_id ou grupo de serviço, ativo; itens: ordem, descricao, criterio_aceitacao.
- Registro: obra_id, planilha_item_id, modelo_id, local, data, inspetor_id, situacao (CHECK: `Aprovada`, `Reprovada`, `Aprovada com ressalva`); respostas: item, resultado (CHECK: `Conforme`, `Não conforme`, `Não se aplica`), observacao. Fotos via `fotos.fvs_registro_id`.

---

## Permissões

Resumo geral (vira RLS):
- **Sem login:** nada, em nenhuma tabela.
- **Pendente:** só lê o próprio `profiles`.
- **Tabelas com obra_id:** ver se `pode_ver_obra(obra_id)`.
- **Valores em R$:** Assistente técnico não lê colunas de valor — as consultas dele usam visões sem preço (`v_planilha_quantidades`, `v_solicitacoes_sem_valor`); as tabelas financeiras, de cotação, OC, contratos e medição em R$ ficam fechadas para ele.
- **Apagar de verdade:** só Diretoria, e só registros em `Rascunho`/`Em elaboração`. O resto é cancelado.

### `empresas`, `orgaos`, `unidades`, `insumos`, `fornecedores`, `plano_contas`, `contas_bancarias`
- Ver: todos os perfis liberados (contas bancárias: Diretoria e Financeiro).
- Criar/editar: Diretoria; fornecedores e insumos também Comprador; contas e plano de contas também Financeiro.

### `profiles`, `membros_obra`, `alcadas_aprovacao`
- Ver: a própria linha; Diretoria vê todas.
- Criar/editar: Diretoria (o próprio usuário edita nome e telefone).

### `bases_referencia`, `base_servicos`, `base_composicao_itens`, `base_insumo_precos`
- Ver: todos os liberados (preços: menos Assistente técnico).
- Importar/editar: Diretoria.

### `obras`
- Ver: `pode_ver_obra`.
- Criar: Diretoria. Editar: Diretoria e Engenheiro da obra.

### `planilha_itens`, `planilha_item_insumos`, `aditivos`, `aditivo_itens`, `referencial_contratual`, `versoes_planilha`
- Ver: `pode_ver_obra` (Assistente técnico sem preço).
- Criar/editar: Diretoria e Engenheiro da obra. Assinar aditivo: Diretoria.

### `solicitacoes`, `solicitacao_itens`
- Ver: `pode_ver_obra`.
- Criar: Diretoria, Engenheiro da obra, Comprador.
- Editar: o solicitante enquanto `Rascunho`; Comprador muda situação dos itens.

### `cotacoes`, `cotacao_*`, `ordens_compra`, `ordem_compra_itens`, `recebimentos`
- Ver: Diretoria, Comprador, Financeiro; Engenheiro das suas obras (só ver).
- Criar/editar: Comprador e Diretoria. Recebimento: também Engenheiro da obra.

### `contratos`, `contrato_itens`, `medicoes_contrato`, `medicao_contrato_itens`
- Ver: Diretoria, Comprador, Financeiro, Engenheiro da obra.
- Criar/editar: Diretoria, Comprador (contrato); Engenheiro da obra (medição de empreiteiro).

### `aprovacoes`
- Ver: Diretoria; o solicitante vê as do seu documento.
- Editar (responder): só o `aprovador_id` da linha, só enquanto `Pendente`.

### `notas_fiscais`, `nota_itens`, `vinculos_fornecedor_insumo`
- Ver: Diretoria, Comprador, Financeiro.
- Editar/conciliar: Comprador e Diretoria. Criação automática pelo processo A.

### `documentos_financeiros`, `parcelas`, `apropriacoes`, `movimentos_bancarios`
- Ver: Diretoria, Financeiro; Comprador só documentos com `ordem_compra_id`.
- Criar/editar/baixar: Financeiro e Diretoria.

### `rdos`, `rdo_efetivo`, `rdo_apontamentos`, `fotos`, `fvs_*`
- Ver: `pode_ver_obra`.
- Criar/editar: Diretoria, Engenheiro e Assistente técnico da obra; RDO `Fechado` só a Diretoria reabre.

### `medicoes`, `medicao_itens`
- Ver: `pode_ver_obra` menos Assistente técnico; Financeiro vê todas.
- Criar/editar: Diretoria e Engenheiro da obra.

### `auditoria`
- Ver: Diretoria. Ninguém edita.

---

## Fluxo de cadastro e liberação

1. A pessoa se cadastra com e-mail e senha.
2. O gatilho cria o `profiles` com `role = Pendente` (a primeira conta do sistema vira `Diretoria`).
3. Ela vê "Conta aguardando liberação do administrador" e nenhum dado.
4. A Diretoria escolhe o perfil e, para Engenheiro e Assistente técnico, as obras (`membros_obra`).

## Processos automáticos

### A. Buscar notas na SEFAZ e pré-conciliar
- **Gatilho:** agendamento a cada hora (função agendada no Supabase), por empresa com certificado válido.
- **Passos:** 1. Consulta o serviço de NF-e e baixa XMLs novos (dedupe pela chave). 2. Cria `notas_fiscais` e `nota_itens`. 3. Procura OC da empresa, do mesmo fornecedor (CNPJ), com itens em aberto. 4. Casa item: primeiro por `vinculos_fornecedor_insumo`, depois por descrição; compara quantidade (exata) e preço (qualquer diferença alerta). 5. Situação `Conciliável` (tudo casado) ou `Com diferença`.
- **Resultado:** o comprador confirma; a confirmação grava o recebimento, atualiza `quantidade_recebida`, cria o documento a pagar (parcelas das duplicatas) com a apropriação da OC e grava os vínculos novos.
- **Se falhar:** registra erro por empresa; aviso vermelho no Painel; e-mail à Diretoria; tenta na hora seguinte.

### B. Lembrete de aprovação
- **Gatilho:** todo dia às 8h.
- **Passos:** agrupa `aprovacoes` Pendentes por aprovador.
- **Resultado:** e-mail com a contagem e as que estão há mais de 2 dias.
- **Se falhar:** registra no log; o Painel mostra as pendências do mesmo jeito.

## Arquivos

- Storage, pastas: `obras/{obra_id}/fotos`, `obras/{obra_id}/arquivos`, `aditivos`, `contratos`, `notas/{empresa_id}`, `comprovantes`, `bases` (arquivos de importação).
- Imagem comprimida no navegador antes de subir (máx. 1600px, qualidade 0.8; foto de medição precisa de legibilidade).
- O banco guarda `path` e o tipo; acesso pelo mesmo critério da tabela dona.

## Critérios de aceite

- [ ] Usuário recém-cadastrado não enxerga nenhum dado até ser liberado.
- [ ] Engenheiro e Assistente técnico só veem as obras em que estão em `membros_obra`.
- [ ] Assistente técnico não consegue ler nenhum valor em R$ (nem por consulta direta à tabela).
- [ ] Só a Diretoria apaga, e só rascunho.
- [ ] Importar a planilha CCSM vincula os itens EDIF à base PMSP, inclusive por código antigo, e gera `planilha_item_insumos` com as quantidades orçadas.
- [ ] Aditivo só muda a quantidade ajustada depois de `Assinado`; o item original continua igual.
- [ ] Solicitação com saldo negativo ou insumo não orçado nasce `Em aprovação`.
- [ ] OC e contrato só saem de `Em aprovação` com os dois aprovadores obrigatórios.
- [ ] O aprovador não aprova o documento que ele mesmo criou.
- [ ] Nota com quantidade diferente da OC nunca fica `Conciliável`.
- [ ] Medição acumulada de um item não passa da quantidade ajustada.
- [ ] Os valores de lista fechada do banco são idênticos aos da interface.

## A conta que vai chegar depois

- `[PENDENTE: serviço de consulta NF-e e certificados A1]` — até lá, `notas_fiscais.origem = Upload`.
- `[PENDENTE: SINAPI, CDHU/CPOS, FDE analíticos]` — itens dessas fontes ficam `Não encontrada` até importar.
- `[PENDENTE: migração do Obra Prima]` — mapeamento campo a campo na entrega 4.

## Decidir depois de usar

- `[DESCOBRIR NO USO: tolerância de preço na conciliação]` — por enquanto qualquer diferença alerta.
- `[DESCOBRIR NO USO: limites da Curva ABC]` — 80/95/100.
