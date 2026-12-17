// Dados de mentira para navegar sem banco (Etapas 3 e 4).
// Saem do PRD-FRONTEND.md, "Dados de exemplo". Na Etapa 7 viram o seed do banco.
// Os nomes de campo são os das tabelas do PRD-BACKEND.md.
//
// DUAS EMPRESAS, de propósito diferentes: a ABCON tem de tudo; o Consórcio
// Córregos tem poucas obras, poucos registros e datas de outro período.
// É o que faz um filtro esquecido aparecer hoje, e não na virada real.

// ── Grupo ────────────────────────────────────────────────────────────────

export const empresas = [
  { id: 'emp-abcon', razao_social: 'ABCON Consultoria e Engenharia Ltda.', nome_curto: 'ABCON', cnpj: '00000000000100', tipo: 'Empresa', participacao_abcon: null, certificado_validade: '2027-08-30', ativo: true },
  { id: 'emp-corregos', razao_social: 'Consórcio Córregos SP', nome_curto: 'Consórcio Córregos', cnpj: '00000000000200', tipo: 'Consórcio', participacao_abcon: 50, certificado_validade: '2026-12-20', ativo: true },
]

export const orgaos = [
  { id: 'org-siurb', nome: 'Secretaria Municipal de Infraestrutura Urbana e Obras', sigla: 'SIURB', cnpj: null, tipo: 'Público', ativo: true },
  { id: 'org-sp-sm', nome: 'Subprefeitura São Mateus', sigla: 'SUB-SM', cnpj: null, tipo: 'Público', ativo: true },
  { id: 'org-sehab', nome: 'SEHAB / CDHU', sigla: 'SEHAB', cnpj: null, tipo: 'Público', ativo: true },
  { id: 'org-tetra', nome: 'Tetra-Base Engenharia', sigla: 'Tetra-Base', cnpj: null, tipo: 'Privado', ativo: true },
]

export const profiles = [
  { id: 'u-bruno', nome: 'Bruno', email: 'bruno@abcon.exemplo', role: 'Diretoria', telefone: null, ativo: true },
  { id: 'u-emerson', nome: 'Emerson', email: 'emerson@abcon.exemplo', role: 'Diretoria', telefone: null, ativo: true },
  { id: 'u-ricardo', nome: 'Ricardo', email: 'ricardo@abcon.exemplo', role: 'Engenheiro', telefone: null, ativo: true },
  { id: 'u-ana', nome: 'Ana', email: 'ana@abcon.exemplo', role: 'Assistente técnico', telefone: null, ativo: true },
  { id: 'u-mirela', nome: 'Mirela', email: 'mirela@abcon.exemplo', role: 'Comprador', telefone: null, ativo: true },
  { id: 'u-paula', nome: 'Paula', email: 'paula@abcon.exemplo', role: 'Financeiro', telefone: null, ativo: true },
  { id: 'u-lucas', nome: 'Lucas', email: 'lucas@abcon.exemplo', role: 'Pendente', telefone: null, ativo: true },
]

// ── Obras ────────────────────────────────────────────────────────────────

const obra = (o) => ({
  numero_contrato: null, processo_administrativo: null, modalidade: null, ata_registro_preco: null,
  data_base: null, regime_desoneracao: 'Sem desoneração', bdi_obra: null, bdi_equipamentos: null,
  valor_contratado: null, data_inicio: null, prazo_dias: null, data_fim_contratual: null,
  fiscal_nome: null, responsavel_tecnico: null, art: null, cno: null,
  endereco: null, bairro: null, cidade: 'São Paulo', uf: 'SP', observacao: null,
  medido_pct: null, custo_pct: null,
  ...o,
})

export const obras = [
  obra({ id: 'ob-21', empresa_id: 'emp-abcon', orgao_id: 'org-tetra', codigo: '2.1', nome: 'Conjunto Habitacional São Francisco', nome_curto: 'CH São Francisco', situacao: 'Em andamento', categoria: 'Subcontratada', modalidade: 'Contrato privado', numero_contrato: 'TB-2025/044', bdi_obra: 22, valor_contratado: 3352730.53, data_inicio: '2025-10-01', prazo_dias: 390, data_fim_contratual: '2026-10-26', responsavel_tecnico: 'Ricardo', medido_pct: 27, custo_pct: 32 }),
  obra({ id: 'ob-ccsm', empresa_id: 'emp-abcon', orgao_id: 'org-sp-sm', codigo: 'CCSM', nome: 'Casa de Cultura São Mateus', nome_curto: 'Casa de Cultura São Mateus', situacao: 'Em andamento', categoria: 'Obra pública', modalidade: 'Concorrência', numero_contrato: '012/SUB-SM/2026', processo_administrativo: '6056.2025/0001234-5', regime_desoneracao: 'Com desoneração', data_base: '2026-07-01', bdi_obra: 24.5, bdi_equipamentos: 15, valor_contratado: 4120000, data_inicio: '2026-08-03', prazo_dias: 423, data_fim_contratual: '2027-09-30', fiscal_nome: 'Eng. Marta Lima', responsavel_tecnico: 'Ricardo', art: '2620260001234', endereco: 'Av. Ragueb Chohfi, 1.000', bairro: 'São Mateus', medido_pct: 18, custo_pct: 12 }),
  obra({ id: 'ob-lajeado', empresa_id: 'emp-corregos', orgao_id: 'org-siurb', codigo: 'LAJ', nome: 'Canalização do Córrego Lajeado', nome_curto: 'Córrego Lajeado', situacao: 'Em andamento', categoria: 'Obra pública', modalidade: 'Concorrência', numero_contrato: '031/SIURB/2025', bdi_obra: 26.1, valor_contratado: 18427737.66, data_inicio: '2025-03-01', prazo_dias: 730, data_fim_contratual: '2027-03-01', medido_pct: 62, custo_pct: 60 }),
  obra({ id: 'ob-campo', empresa_id: 'emp-abcon', orgao_id: 'org-sehab', codigo: 'CR', nome: 'Campo Real', nome_curto: 'Campo Real', situacao: 'Em andamento', categoria: 'Obra pública', valor_contratado: 2150000, data_inicio: '2025-06-01', prazo_dias: 600, data_fim_contratual: '2027-01-22', medido_pct: 84, custo_pct: 71 }),
  obra({ id: 'ob-cemei', empresa_id: 'emp-abcon', orgao_id: 'org-siurb', codigo: 'CDD', nome: 'Cemei Domingos Delgado', nome_curto: 'Cemei Domingos Delgado', situacao: 'Finalizada', categoria: 'Obra pública', valor_contratado: 1980000, data_fim_contratual: '2026-04-30', medido_pct: 100, custo_pct: 88 }),
  obra({ id: 'ob-contencao', empresa_id: 'emp-corregos', orgao_id: 'org-siurb', codigo: 'CRX', nome: 'Contenção Rua X', nome_curto: 'Contenção Rua X', situacao: 'Paralisada', categoria: 'Obra pública', valor_contratado: 870000, data_fim_contratual: '2027-02-15', medido_pct: 35, custo_pct: 34 }),
  obra({ id: 'ob-casaviva', empresa_id: 'emp-abcon', orgao_id: 'org-tetra', codigo: 'CV', nome: 'Casa Viva', nome_curto: 'Casa Viva', situacao: 'Não iniciada', categoria: 'Obra privada', valor_contratado: 640000, data_inicio: '2027-02-01', prazo_dias: 240, data_fim_contratual: '2027-09-29', medido_pct: 0, custo_pct: 0 }),
  obra({ id: 'ob-calcada', empresa_id: 'emp-abcon', orgao_id: 'org-sp-sm', codigo: 'CF', nome: 'Calçada Fundação', nome_curto: 'Calçada Fundação', situacao: 'Cancelada', categoria: 'Obra pública', valor_contratado: 310000 }),
]

export const membros_obra = [
  { id: 'm1', obra_id: 'ob-21', profile_id: 'u-ricardo', funcao: 'Engenheiro responsável' },
  { id: 'm2', obra_id: 'ob-ccsm', profile_id: 'u-ricardo', funcao: 'Engenheiro responsável' },
  { id: 'm3', obra_id: 'ob-ccsm', profile_id: 'u-ana', funcao: 'Assistente técnico' },
]

// ── Bases de referência e insumos ────────────────────────────────────────

export const unidades = [
  { id: 'un-m', sigla: 'm', descricao: 'metro' }, { id: 'un-m2', sigla: 'm²', descricao: 'metro quadrado' },
  { id: 'un-m3', sigla: 'm³', descricao: 'metro cúbico' }, { id: 'un-kg', sigla: 'kg', descricao: 'quilograma' },
  { id: 'un-un', sigla: 'un', descricao: 'unidade' }, { id: 'un-sc', sigla: 'sc', descricao: 'saco' },
  { id: 'un-h', sigla: 'h', descricao: 'hora' }, { id: 'un-vb', sigla: 'vb', descricao: 'verba' },
]

export const insumos = [
  { id: 'i-compensado', codigo: '3101', fonte: 'PMSP-EDIF', descricao: 'Chapa compensada resinada 12 mm', unidade_id: 'un-m2', tipo: 'Material', categoria: 'Madeira', ativo: true },
  { id: 'i-pontalete', codigo: '3120', fonte: 'PMSP-EDIF', descricao: 'Pontalete de pinho 3" × 3"', unidade_id: 'un-m', tipo: 'Material', categoria: 'Madeira', ativo: true },
  { id: 'i-prego', codigo: '3401', fonte: 'PMSP-EDIF', descricao: 'Prego 18 × 27 com cabeça', unidade_id: 'un-kg', tipo: 'Material', categoria: 'Ferragens', ativo: true },
  { id: 'i-perfil', codigo: '3610', fonte: 'CDHU-CPOS', descricao: 'Perfil metálico laminado ASTM A36', unidade_id: 'un-kg', tipo: 'Material', categoria: 'Aço', ativo: true },
  { id: 'i-eletrodo', codigo: '3622', fonte: 'CDHU-CPOS', descricao: 'Eletrodo para solda E6013', unidade_id: 'un-kg', tipo: 'Material', categoria: 'Aço', ativo: true },
  { id: 'i-chapa14', codigo: '3605', fonte: 'PMSP-EDIF', descricao: 'Chapa de aço nº 14', unidade_id: 'un-m2', tipo: 'Material', categoria: 'Aço', ativo: true },
  { id: 'i-tubo2', codigo: '3640', fonte: 'PMSP-EDIF', descricao: 'Tubo de aço carbono 2"', unidade_id: 'un-m', tipo: 'Material', categoria: 'Aço', ativo: true },
  { id: 'i-tubo1', codigo: '3638', fonte: 'PMSP-EDIF', descricao: 'Tubo de aço carbono 1"', unidade_id: 'un-m', tipo: 'Material', categoria: 'Aço', ativo: true },
  { id: 'i-dps', codigo: '5210', fonte: 'PMSP-EDIF', descricao: 'DPS 275 V 20 kA', unidade_id: 'un-un', tipo: 'Material', categoria: 'Elétrica', ativo: true },
  { id: 'i-cimento', codigo: '3001', fonte: 'PMSP-EDIF', descricao: 'Cimento CP-II 50 kg', unidade_id: 'un-sc', tipo: 'Material', categoria: 'Concreto', ativo: true },
  { id: 'i-areia', codigo: '3010', fonte: 'PMSP-EDIF', descricao: 'Areia média lavada', unidade_id: 'un-m3', tipo: 'Material', categoria: 'Agregados', ativo: true },
  { id: 'i-tubo-concreto', codigo: '4510', fonte: 'PMSP-INFRA', descricao: 'Tubo de concreto armado DN 1500', unidade_id: 'un-m', tipo: 'Material', categoria: 'Drenagem', ativo: true },
  { id: 'i-gabiao', codigo: '4602', fonte: 'PMSP-INFRA', descricao: 'Gabião caixa 2 × 1 × 1 m', unidade_id: 'un-m3', tipo: 'Material', categoria: 'Contenção', ativo: true },
  { id: 'i-pedreiro', codigo: '0101', fonte: 'PMSP-EDIF', descricao: 'Pedreiro', unidade_id: 'un-h', tipo: 'Mão de obra', categoria: null, ativo: true },
  { id: 'i-servente', codigo: '0102', fonte: 'PMSP-EDIF', descricao: 'Servente', unidade_id: 'un-h', tipo: 'Mão de obra', categoria: null, ativo: true },
  { id: 'i-carpinteiro', codigo: '0103', fonte: 'PMSP-EDIF', descricao: 'Carpinteiro', unidade_id: 'un-h', tipo: 'Mão de obra', categoria: null, ativo: true },
  { id: 'i-serralheiro', codigo: '0110', fonte: 'PMSP-EDIF', descricao: 'Serralheiro', unidade_id: 'un-h', tipo: 'Mão de obra', categoria: null, ativo: true },
  { id: 'i-soldador', codigo: '0111', fonte: 'PMSP-EDIF', descricao: 'Soldador', unidade_id: 'un-h', tipo: 'Mão de obra', categoria: null, ativo: true },
  { id: 'i-eletricista', codigo: '0120', fonte: 'PMSP-EDIF', descricao: 'Eletricista', unidade_id: 'un-h', tipo: 'Mão de obra', categoria: null, ativo: true },
  { id: 'i-betoneira', codigo: '0701', fonte: 'PMSP-EDIF', descricao: 'Betoneira 400 L', unidade_id: 'un-h', tipo: 'Equipamento', categoria: null, ativo: true },
  { id: 'i-escavadeira', codigo: '0720', fonte: 'PMSP-INFRA', descricao: 'Escavadeira hidráulica 20 t', unidade_id: 'un-h', tipo: 'Equipamento', categoria: null, ativo: true },
]

export const bases_referencia = [
  { id: 'b-edif-com', fonte: 'PMSP-EDIF', data_base: '2026-07-01', regime: 'Com desoneração', bdi_referencia: 24.5, encargos_referencia: 86.1, vigente: true },
  { id: 'b-edif-sem', fonte: 'PMSP-EDIF', data_base: '2026-07-01', regime: 'Sem desoneração', bdi_referencia: 26.1, encargos_referencia: 114.7, vigente: true },
  { id: 'b-infra-sem', fonte: 'PMSP-INFRA', data_base: '2026-07-01', regime: 'Sem desoneração', bdi_referencia: 26.1, encargos_referencia: 114.7, vigente: true },
  { id: 'b-cpos', fonte: 'CDHU-CPOS', data_base: '2026-04-01', regime: 'Com desoneração', bdi_referencia: 24.0, encargos_referencia: 86.1, vigente: true },
]

export const base_servicos = [
  { id: 's-tapume', base_id: 'b-edif-com', codigo: '01-001-007', codigo_antigo: '10107', grupo: '01 Serviços preliminares', subgrupo: '001 Canteiro', descricao: 'Tapume de chapa compensada resinada 12 mm, inclusive pintura', unidade_id: 'un-m2', custo_unitario: 98.4, criterio_como_mede: 'Pela área de tapume efetivamente executada, em projeção vertical (m²).', criterio_o_que_remunera: 'Fornecimento de chapas, pontaletes, pregos, mão de obra de montagem e pintura com cal.', normas: 'NR-18', detalhe_tecnico_ref: 'Caderno EDIF, p. 12' },
  { id: 's-placa', base_id: 'b-edif-com', codigo: '01-020-001', codigo_antigo: '12001', grupo: '01 Serviços preliminares', subgrupo: '020 Placas', descricao: 'Placa de identificação de obra em chapa galvanizada', unidade_id: 'un-m2', custo_unitario: 412.3, criterio_como_mede: 'Pela área da placa (m²).', criterio_o_que_remunera: 'Chapa, estrutura de madeira, plotagem e instalação.', normas: null, detalhe_tecnico_ref: null },
  { id: 's-estrutura', base_id: 'b-cpos', codigo: '15.03.010', codigo_antigo: null, grupo: '15 Estrutura metálica', subgrupo: '03 Serralheria', descricao: 'Estrutura metálica em perfis laminados para grade, inclusive solda e pintura de fundo', unidade_id: 'un-kg', custo_unitario: 18.95, criterio_como_mede: 'Pelo peso teórico dos perfis montados (kg), conforme projeto.', criterio_o_que_remunera: 'Perfis, eletrodos, mão de obra de corte, solda e montagem, fundo anticorrosivo.', normas: 'NBR 8800', detalhe_tecnico_ref: 'CPOS 15.03' },
  { id: 's-dps', base_id: 'b-edif-com', codigo: '05-210-003', codigo_antigo: '50213', grupo: '05 Instalações elétricas', subgrupo: '210 Proteção', descricao: 'Dispositivo de proteção contra surtos (DPS) 275 V 20 kA', unidade_id: 'un-un', custo_unitario: 96.8, criterio_como_mede: 'Por unidade instalada.', criterio_o_que_remunera: 'DPS, conexões e mão de obra de instalação.', normas: 'NBR 5410', detalhe_tecnico_ref: null },
  { id: 's-argamassa', base_id: 'b-edif-sem', codigo: '04-010-002', codigo_antigo: '40102', grupo: '04 Alvenaria', subgrupo: '010 Argamassas', descricao: 'Argamassa de cimento e areia traço 1:4, preparo mecânico', unidade_id: 'un-m3', custo_unitario: 412.6, criterio_como_mede: 'Pelo volume aplicado (m³).', criterio_o_que_remunera: 'Cimento, areia, betoneira e mão de obra de preparo.', normas: 'NBR 13281', detalhe_tecnico_ref: null },
  { id: 's-tubo1500', base_id: 'b-infra-sem', codigo: '45-010-015', codigo_antigo: '451015', grupo: '45 Drenagem', subgrupo: '010 Tubos', descricao: 'Assentamento de tubo de concreto armado DN 1500, inclusive fornecimento', unidade_id: 'un-m', custo_unitario: 2210.4, criterio_como_mede: 'Pelo comprimento assentado (m).', criterio_o_que_remunera: 'Tubo, rejuntamento, equipamento e mão de obra.', normas: 'NBR 8890', detalhe_tecnico_ref: 'Caderno INFRA, p. 88' },
  { id: 's-gabiao', base_id: 'b-infra-sem', codigo: '46-020-001', codigo_antigo: null, grupo: '46 Contenções', subgrupo: '020 Gabiões', descricao: 'Gabião caixa preenchido com pedra de mão', unidade_id: 'un-m3', custo_unitario: 455.0, criterio_como_mede: 'Pelo volume executado (m³).', criterio_o_que_remunera: 'Gabião, pedra, amarração e mão de obra.', normas: null, detalhe_tecnico_ref: null },
]

export const base_composicao_itens = [
  { id: 'bc1', servico_id: 's-tapume', insumo_id: 'i-compensado', coeficiente: 1.1 },
  { id: 'bc2', servico_id: 's-tapume', insumo_id: 'i-pontalete', coeficiente: 2.5 },
  { id: 'bc3', servico_id: 's-tapume', insumo_id: 'i-prego', coeficiente: 0.15 },
  { id: 'bc4', servico_id: 's-tapume', insumo_id: 'i-carpinteiro', coeficiente: 0.8 },
  { id: 'bc5', servico_id: 's-tapume', insumo_id: 'i-servente', coeficiente: 1.2 },
  { id: 'bc6', servico_id: 's-estrutura', insumo_id: 'i-perfil', coeficiente: 1.05 },
  { id: 'bc7', servico_id: 's-estrutura', insumo_id: 'i-eletrodo', coeficiente: 0.03 },
  { id: 'bc8', servico_id: 's-estrutura', insumo_id: 'i-soldador', coeficiente: 0.08 },
  { id: 'bc9', servico_id: 's-estrutura', insumo_id: 'i-serralheiro', coeficiente: 0.1 },
  { id: 'bc10', servico_id: 's-dps', insumo_id: 'i-dps', coeficiente: 1 },
  { id: 'bc11', servico_id: 's-dps', insumo_id: 'i-eletricista', coeficiente: 0.6 },
  { id: 'bc12', servico_id: 's-argamassa', insumo_id: 'i-cimento', coeficiente: 6.5 },
  { id: 'bc13', servico_id: 's-argamassa', insumo_id: 'i-areia', coeficiente: 1.1 },
  { id: 'bc14', servico_id: 's-argamassa', insumo_id: 'i-betoneira', coeficiente: 0.7 },
  { id: 'bc15', servico_id: 's-argamassa', insumo_id: 'i-servente', coeficiente: 10 },
  { id: 'bc16', servico_id: 's-tubo1500', insumo_id: 'i-tubo-concreto', coeficiente: 1 },
  { id: 'bc17', servico_id: 's-tubo1500', insumo_id: 'i-escavadeira', coeficiente: 0.35 },
  { id: 'bc18', servico_id: 's-tubo1500', insumo_id: 'i-servente', coeficiente: 4 },
  { id: 'bc19', servico_id: 's-gabiao', insumo_id: 'i-gabiao', coeficiente: 1 },
  { id: 'bc20', servico_id: 's-gabiao', insumo_id: 'i-servente', coeficiente: 3 },
]

export const base_insumo_precos = [
  { id: 'bp1', base_id: 'b-edif-com', insumo_id: 'i-dps', preco: 55.12 },
  { id: 'bp2', base_id: 'b-edif-sem', insumo_id: 'i-cimento', preco: 36.2 },
  { id: 'bp3', base_id: 'b-edif-com', insumo_id: 'i-cimento', preco: 35.9 },
  { id: 'bp4', base_id: 'b-edif-com', insumo_id: 'i-chapa14', preco: 99.8 },
  { id: 'bp5', base_id: 'b-edif-com', insumo_id: 'i-tubo1', preco: 30.75 },
  { id: 'bp6', base_id: 'b-edif-com', insumo_id: 'i-tubo2', preco: 57.4 },
  { id: 'bp7', base_id: 'b-edif-com', insumo_id: 'i-compensado', preco: 39.1 },
  { id: 'bp8', base_id: 'b-cpos', insumo_id: 'i-perfil', preco: 10.2 },
  { id: 'bp9', base_id: 'b-infra-sem', insumo_id: 'i-tubo-concreto', preco: 1890 },
  { id: 'bp10', base_id: 'b-edif-sem', insumo_id: 'i-areia', preco: 128.5 },
]

// ── Planilha contratual (planilha_itens) ─────────────────────────────────
// Etapas e itens. quantidade_contratual nunca muda: aditivo muda a ajustada.

const item = (o) => ({ codigo: null, fonte: null, unidade_id: null, quantidade_contratual: null, custo_unitario: null, preco_unitario: null, bdi: null, base_servico_id: null, situacao_composicao: 'Não encontrada', origem: 'Contrato', aditivo_id: null, pai_id: null, ...o })

export const planilha_itens = [
  // CCSM
  item({ id: 'p-c1', obra_id: 'ob-ccsm', tipo: 'Etapa', numero: '1', ordem: 1, descricao: 'Serviços preliminares', situacao_composicao: 'Própria' }),
  item({ id: 'p-c11', obra_id: 'ob-ccsm', pai_id: 'p-c1', tipo: 'Item', numero: '1.1', ordem: 2, codigo: '01-001-007', fonte: 'EDIF', descricao: 'Tapume de chapa compensada resinada 12 mm', unidade_id: 'un-m2', quantidade_contratual: 210, custo_unitario: 98.4, preco_unitario: 122.51, bdi: 24.5, base_servico_id: 's-tapume', situacao_composicao: 'Encontrada na base' }),
  item({ id: 'p-c12', obra_id: 'ob-ccsm', pai_id: 'p-c1', tipo: 'Item', numero: '1.2', ordem: 3, codigo: '01-020-001', fonte: 'EDIF', descricao: 'Placa de identificação de obra', unidade_id: 'un-m2', quantidade_contratual: 8, custo_unitario: 412.3, preco_unitario: 513.31, bdi: 24.5, base_servico_id: 's-placa', situacao_composicao: 'Encontrada na base' }),
  item({ id: 'p-c2', obra_id: 'ob-ccsm', tipo: 'Etapa', numero: '2', ordem: 4, descricao: 'Estrutura metálica e serralheria', situacao_composicao: 'Própria' }),
  item({ id: 'p-c24', obra_id: 'ob-ccsm', pai_id: 'p-c2', tipo: 'Item', numero: '2.4', ordem: 5, codigo: '15.03.010', fonte: 'CDHU-CPOS', descricao: 'Estrutura metálica — grade', unidade_id: 'un-kg', quantidade_contratual: 1850, custo_unitario: 18.95, preco_unitario: 23.59, bdi: 24.5, base_servico_id: 's-estrutura', situacao_composicao: 'Encontrada na base' }),
  item({ id: 'p-c29', obra_id: 'ob-ccsm', pai_id: 'p-c2', tipo: 'Item', numero: '2.9', ordem: 6, codigo: 'CPU-012', fonte: 'CPU', descricao: 'Gradil especial em chapa e tubos de aço', unidade_id: 'un-m', quantidade_contratual: 120, custo_unitario: 285.0, preco_unitario: 354.83, bdi: 24.5, situacao_composicao: 'Própria' }),
  item({ id: 'p-c3', obra_id: 'ob-ccsm', tipo: 'Etapa', numero: '3', ordem: 7, descricao: 'Instalações elétricas', situacao_composicao: 'Própria' }),
  item({ id: 'p-c32', obra_id: 'ob-ccsm', pai_id: 'p-c3', tipo: 'Item', numero: '3.2', ordem: 8, codigo: '50305', fonte: 'EDIF', descricao: 'Quadro de distribuição de embutir 24 disjuntores', unidade_id: 'un-un', quantidade_contratual: 2, custo_unitario: 1840, preco_unitario: 2290.8, bdi: 24.5, situacao_composicao: 'Não encontrada' }),
  item({ id: 'p-c33', obra_id: 'ob-ccsm', pai_id: 'p-c3', tipo: 'Item', numero: '3.3', ordem: 9, codigo: '05-210-003', fonte: 'EDIF', descricao: 'DPS 275 V 20 kA', unidade_id: 'un-un', quantidade_contratual: 6, custo_unitario: 96.8, preco_unitario: 120.52, bdi: 24.5, base_servico_id: 's-dps', situacao_composicao: 'Encontrada na base' }),
  item({ id: 'p-c210', obra_id: 'ob-ccsm', pai_id: 'p-c2', tipo: 'Item', numero: '2.10', ordem: 7, codigo: 'CPU-019', fonte: 'CPU', descricao: 'Portão metálico de correr 4,0 × 2,2 m', unidade_id: 'un-un', quantidade_contratual: 0, custo_unitario: 6800, preco_unitario: 8466, bdi: 24.5, situacao_composicao: 'Própria', origem: 'Aditivo', aditivo_id: 'ad-c2' }),
  // 2.1
  item({ id: 'p-21a', obra_id: 'ob-21', tipo: 'Etapa', numero: '1', ordem: 1, descricao: 'Alvenaria e revestimentos', situacao_composicao: 'Própria' }),
  item({ id: 'p-21a1', obra_id: 'ob-21', pai_id: 'p-21a', tipo: 'Item', numero: '1.1', ordem: 2, codigo: '04-010-002', fonte: 'EDIF', descricao: 'Argamassa de cimento e areia traço 1:4', unidade_id: 'un-m3', quantidade_contratual: 80, custo_unitario: 412.6, preco_unitario: 503.37, bdi: 22, base_servico_id: 's-argamassa', situacao_composicao: 'Encontrada na base' }),
  // Lajeado (Consórcio)
  item({ id: 'p-la', obra_id: 'ob-lajeado', tipo: 'Etapa', numero: '1', ordem: 1, descricao: 'Canalização', situacao_composicao: 'Própria' }),
  item({ id: 'p-la1', obra_id: 'ob-lajeado', pai_id: 'p-la', tipo: 'Item', numero: '1.1', ordem: 2, codigo: '45-010-015', fonte: 'INFRA', descricao: 'Tubo de concreto armado DN 1500 assentado', unidade_id: 'un-m', quantidade_contratual: 420, custo_unitario: 2210.4, preco_unitario: 2787.31, bdi: 26.1, base_servico_id: 's-tubo1500', situacao_composicao: 'Encontrada na base' }),
  item({ id: 'p-la2', obra_id: 'ob-lajeado', pai_id: 'p-la', tipo: 'Item', numero: '1.2', ordem: 3, codigo: '46-020-001', fonte: 'INFRA', descricao: 'Gabião caixa preenchido com pedra de mão', unidade_id: 'un-m3', quantidade_contratual: 860, custo_unitario: 455, preco_unitario: 573.76, bdi: 26.1, base_servico_id: 's-gabiao', situacao_composicao: 'Encontrada na base' }),
]

// Composição congelada do item na obra. quantidade_orcada = coeficiente × quantidade ajustada.
const pi = (id, obra_id, planilha_item_id, insumo_id, coeficiente, quantidade_orcada, preco_unitario_orcado) =>
  ({ id, obra_id, planilha_item_id, insumo_id, coeficiente, quantidade_orcada, preco_unitario_orcado })

export const planilha_item_insumos = [
  pi('pi1', 'ob-ccsm', 'p-c11', 'i-compensado', 1.1, 275, 38.0),
  pi('pi2', 'ob-ccsm', 'p-c11', 'i-pontalete', 2.5, 625, 6.8),
  pi('pi3', 'ob-ccsm', 'p-c11', 'i-prego', 0.15, 37.5, 18.9),
  pi('pi4', 'ob-ccsm', 'p-c11', 'i-carpinteiro', 0.8, 200, 27.4),
  pi('pi5', 'ob-ccsm', 'p-c11', 'i-servente', 1.2, 300, 19.6),
  pi('pi6', 'ob-ccsm', 'p-c24', 'i-perfil', 1.05, 1942.5, 9.8),
  pi('pi7', 'ob-ccsm', 'p-c24', 'i-eletrodo', 0.03, 55.5, 42.0),
  pi('pi8', 'ob-ccsm', 'p-c24', 'i-soldador', 0.08, 148, 31.5),
  pi('pi9', 'ob-ccsm', 'p-c24', 'i-serralheiro', 0.1, 185, 29.8),
  pi('pi10', 'ob-ccsm', 'p-c29', 'i-chapa14', 0.5, 60, 98.0),
  pi('pi11', 'ob-ccsm', 'p-c29', 'i-tubo2', 0.1, 12, 58.0),
  pi('pi12', 'ob-ccsm', 'p-c29', 'i-tubo1', 1.7, 204, 31.4),
  pi('pi13', 'ob-ccsm', 'p-c29', 'i-serralheiro', 1.5, 180, 29.8),
  pi('pi14', 'ob-ccsm', 'p-c33', 'i-dps', 1, 6, 52.0),
  pi('pi15', 'ob-ccsm', 'p-c33', 'i-eletricista', 0.6, 3.6, 30.2),
  pi('pi16', 'ob-21', 'p-21a1', 'i-cimento', 6.5, 520, 34.5),
  pi('pi17', 'ob-21', 'p-21a1', 'i-areia', 1.1, 88, 120.0),
  pi('pi18', 'ob-21', 'p-21a1', 'i-betoneira', 0.7, 56, 14.2),
  pi('pi19', 'ob-21', 'p-21a1', 'i-servente', 10, 800, 19.6),
  pi('pi20', 'ob-lajeado', 'p-la1', 'i-tubo-concreto', 1, 420, 1850),
  pi('pi21', 'ob-lajeado', 'p-la1', 'i-escavadeira', 0.35, 147, 285),
  pi('pi22', 'ob-lajeado', 'p-la1', 'i-servente', 4, 1680, 19.6),
  pi('pi23', 'ob-lajeado', 'p-la2', 'i-gabiao', 1, 860, 410),
  pi('pi24', 'ob-lajeado', 'p-la2', 'i-servente', 3, 2580, 19.6),
]

export const aditivos = [
  { id: 'ad-c1', obra_id: 'ob-ccsm', numero: 1, data_assinatura: '2026-11-10', situacao: 'Assinado', prazo_dias_acrescido: 0, objeto: 'Ampliação do tapume na divisa leste', arquivo_path: null, created_at: '2026-11-03T10:00:00' },
  { id: 'ad-c2', obra_id: 'ob-ccsm', numero: 2, data_assinatura: null, situacao: 'Em elaboração', prazo_dias_acrescido: 30, objeto: 'Portões de acesso e supressão de placa', arquivo_path: null, created_at: '2026-12-09T15:00:00' },
]

export const aditivo_itens = [
  { id: 'ai1', aditivo_id: 'ad-c1', planilha_item_id: 'p-c11', tipo: 'Extensão', quantidade: 40, preco_unitario: 122.51 },
  { id: 'ai2', aditivo_id: 'ad-c2', planilha_item_id: 'p-c210', tipo: 'Adição', quantidade: 2, preco_unitario: 8466 },
  { id: 'ai3', aditivo_id: 'ad-c2', planilha_item_id: 'p-c12', tipo: 'Redução', quantidade: 2, preco_unitario: 513.31 },
]

export const versoes_planilha = [
  { id: 'vp1', obra_id: 'ob-ccsm', aditivo_id: 'ad-c1', dados: {}, created_at: '2026-11-10T16:00:00' },
]

// Referencial contratual: % por etapa × mês. Soma por etapa = 100.
const ref = (id, obra_id, planilha_item_id, mes, percentual) => ({ id, obra_id, planilha_item_id, mes, percentual, aditivo_id: null })
export const referencial_contratual = [
  ref('r1', 'ob-ccsm', 'p-c1', '2026-08-01', 60), ref('r2', 'ob-ccsm', 'p-c1', '2026-09-01', 40),
  ref('r3', 'ob-ccsm', 'p-c2', '2026-09-01', 20), ref('r4', 'ob-ccsm', 'p-c2', '2026-10-01', 30), ref('r5', 'ob-ccsm', 'p-c2', '2026-11-01', 30), ref('r6', 'ob-ccsm', 'p-c2', '2026-12-01', 20),
  ref('r7', 'ob-ccsm', 'p-c3', '2026-11-01', 20), ref('r8', 'ob-ccsm', 'p-c3', '2026-12-01', 30), ref('r9', 'ob-ccsm', 'p-c3', '2027-01-01', 30), ref('r10', 'ob-ccsm', 'p-c3', '2027-02-01', 20),
  ref('r11', 'ob-lajeado', 'p-la', '2025-03-01', 25), ref('r12', 'ob-lajeado', 'p-la', '2025-09-01', 25), ref('r13', 'ob-lajeado', 'p-la', '2026-03-01', 25), ref('r14', 'ob-lajeado', 'p-la', '2026-09-01', 25),
]

// ── Compras ──────────────────────────────────────────────────────────────

export const fornecedores = [
  { id: 'f-andra', razao_social: 'Andra Materiais Elétricos Ltda.', nome_fantasia: 'Andra', cnpj_cpf: '11111111000101', tipo: 'Fornecedor', categorias: ['Elétrica'], contato_nome: 'Carla', email: 'vendas@andra.exemplo', telefone: '(11) 3000-0001', ativo: true },
  { id: 'f-eletpaulista', razao_social: 'Elétrica Paulista Comércio Ltda.', nome_fantasia: 'Elétrica Paulista', cnpj_cpf: '11111111000102', tipo: 'Fornecedor', categorias: ['Elétrica'], ativo: true },
  { id: 'f-casaelet', razao_social: 'Casa do Eletricista Ltda.', nome_fantasia: 'Casa do Eletricista', cnpj_cpf: '11111111000103', tipo: 'Fornecedor', categorias: ['Elétrica'], ativo: true },
  { id: 'f-votoran', razao_social: 'Distribuidora de Cimento Leste Ltda.', nome_fantasia: 'Cimento Leste', cnpj_cpf: '11111111000104', tipo: 'Fornecedor', categorias: ['Concreto'], ativo: true },
  { id: 'f-deposito', razao_social: 'Depósito São Mateus Materiais Ltda.', nome_fantasia: 'Depósito São Mateus', cnpj_cpf: '11111111000105', tipo: 'Fornecedor', categorias: ['Concreto', 'Ferragens', 'Agregados'], ativo: true },
  { id: 'f-acos', razao_social: 'Aços Comerciais SP Ltda.', nome_fantasia: 'Aços SP', cnpj_cpf: '11111111000106', tipo: 'Fornecedor', categorias: ['Aço'], ativo: true },
  { id: 'f-tubos', razao_social: 'Metalúrgica Tubos SP Ltda.', nome_fantasia: 'Tubos SP', cnpj_cpf: '11111111000107', tipo: 'Fornecedor', categorias: ['Aço'], ativo: true },
  { id: 'f-serralheria', razao_social: 'Serralheria Silva ME', nome_fantasia: 'Serralheria Silva', cnpj_cpf: '11111111000108', tipo: 'Empreiteiro', categorias: ['Serralheria'], ativo: true },
  { id: 'f-construbase', razao_social: 'Construtora Base Ltda.', nome_fantasia: 'Construbase', cnpj_cpf: '11111111000109', tipo: 'Empreiteiro', categorias: ['Alvenaria'], ativo: true },
  { id: 'f-andaimes', razao_social: 'Locadora de Andaimes SP Ltda.', nome_fantasia: 'Andaimes SP', cnpj_cpf: '11111111000110', tipo: 'Prestador de serviço', categorias: ['Locação'], ativo: true },
  { id: 'f-container', razao_social: 'Containers Brasil Locação Ltda.', nome_fantasia: 'Containers Brasil', cnpj_cpf: '11111111000111', tipo: 'Prestador de serviço', categorias: ['Locação'], ativo: true },
  { id: 'f-tuboconc', razao_social: 'Tubos de Concreto Paulista S.A.', nome_fantasia: 'Tubos Paulista', cnpj_cpf: '11111111000112', tipo: 'Fornecedor', categorias: ['Drenagem'], ativo: true },
  { id: 'f-terranorte', razao_social: 'Terraplenagem Norte Ltda.', nome_fantasia: 'Terra Norte', cnpj_cpf: '11111111000113', tipo: 'Empreiteiro', categorias: ['Terraplenagem'], ativo: true },
]

const sol = (o) => ({ origem: 'Tela', descricao: null, ...o })
export const solicitacoes = [
  sol({ id: 'sol-3040', obra_id: 'ob-ccsm', numero: 3040, descricao: 'Material para confecção do gradil', data_necessidade: '2026-12-22', situacao: 'Aberta', solicitante_id: 'u-ricardo', created_at: '2026-12-11T09:10:00' }),
  sol({ id: 'sol-3041', obra_id: 'ob-ccsm', numero: 3041, descricao: 'Tubo 1" complementar para o gradil', data_necessidade: '2026-12-23', situacao: 'Em aprovação', solicitante_id: 'u-ricardo', created_at: '2026-12-14T08:40:00' }),
  sol({ id: 'sol-3042', obra_id: 'ob-21', numero: 3042, descricao: 'Cimento para alvenaria do bloco B', data_necessidade: '2026-12-19', situacao: 'Em cotação', solicitante_id: 'u-ricardo', created_at: '2026-12-10T14:00:00' }),
  sol({ id: 'sol-3043', obra_id: 'ob-lajeado', numero: 3043, descricao: 'Tubos DN 1500 — trecho 2', data_necessidade: '2026-11-30', situacao: 'Pedido emitido', solicitante_id: 'u-bruno', created_at: '2026-11-04T10:00:00' }),
  sol({ id: 'sol-3044', obra_id: 'ob-ccsm', numero: 3044, descricao: 'DPS para o quadro geral', data_necessidade: '2026-12-05', situacao: 'Recebida', solicitante_id: 'u-ricardo', created_at: '2026-11-25T11:00:00' }),
  sol({ id: 'sol-3045', obra_id: 'ob-21', numero: 3045, descricao: 'Areia extra para contrapiso', data_necessidade: '2026-12-12', situacao: 'Não aprovada', solicitante_id: 'u-ricardo', created_at: '2026-12-08T16:30:00' }),
  sol({ id: 'sol-3046', obra_id: 'ob-ccsm', numero: 3046, descricao: 'Compensado para ampliação do tapume', data_necessidade: '2027-01-08', situacao: 'Rascunho', solicitante_id: 'u-ricardo', created_at: '2026-12-16T17:00:00' }),
  sol({ id: 'sol-3047', obra_id: 'ob-ccsm', numero: 3047, descricao: 'Perfis para a estrutura da grade', data_necessidade: '2026-12-15', situacao: 'Pedido emitido', solicitante_id: 'u-ricardo', created_at: '2026-12-01T09:00:00' }),
]

const si = (id, solicitacao_id, obra_id, planilha_item_id, insumo_id, quantidade, situacao = 'Pendente', orcado = true, saldo_no_pedido = 0) =>
  ({ id, solicitacao_id, obra_id, planilha_item_id, insumo_id, quantidade, orcado, saldo_no_pedido, observacao: null, situacao })

export const solicitacao_itens = [
  si('si1', 'sol-3040', 'ob-ccsm', 'p-c29', 'i-chapa14', 57.2, 'Pendente', true, 2.8),
  si('si2', 'sol-3040', 'ob-ccsm', 'p-c29', 'i-tubo2', 6, 'Pendente', true, 6),
  si('si3', 'sol-3040', 'ob-ccsm', 'p-c29', 'i-tubo1', 102, 'Comprado', true, 102),
  si('si4', 'sol-3041', 'ob-ccsm', 'p-c29', 'i-tubo1', 110, 'Pendente', true, -8),
  si('si5', 'sol-3042', 'ob-21', 'p-21a1', 'i-cimento', 30, 'Em cotação', true, 490),
  si('si6', 'sol-3043', 'ob-lajeado', 'p-la1', 'i-tubo-concreto', 60, 'Comprado', true, 360),
  si('si7', 'sol-3044', 'ob-ccsm', 'p-c33', 'i-dps', 3, 'Comprado', true, 3),
  si('si8', 'sol-3045', 'ob-21', 'p-21a1', 'i-areia', 10, 'Rejeitado', true, 78),
  si('si9', 'sol-3046', 'ob-ccsm', 'p-c11', 'i-compensado', 40, 'Pendente', true, 235),
  si('si10', 'sol-3047', 'ob-ccsm', 'p-c24', 'i-perfil', 600, 'Comprado', true, 1342.5),
  si('si11', 'sol-3044', 'ob-ccsm', null, 'i-prego', 2, 'Em cotação', false, 0),
]

export const cotacoes = [
  { id: 'cot-3055', empresa_id: 'emp-abcon', obra_id: 'ob-ccsm', numero: 3055, descricao: 'DPS para o quadro geral', data_limite: '2026-11-28', situacao: 'Pedido gerado', comprador_id: 'u-mirela', created_at: '2026-11-26T10:00:00' },
  { id: 'cot-3056', empresa_id: 'emp-abcon', obra_id: 'ob-21', numero: 3056, descricao: 'Cimento para alvenaria do bloco B', data_limite: '2026-12-18', situacao: 'Respondida', comprador_id: 'u-mirela', created_at: '2026-12-11T09:00:00' },
  { id: 'cot-3050', empresa_id: 'emp-corregos', obra_id: 'ob-lajeado', numero: 3050, descricao: 'Tubos DN 1500 — trecho 2', data_limite: '2026-11-10', situacao: 'Pedido gerado', comprador_id: 'u-mirela', created_at: '2026-11-05T09:00:00' },
]

export const cotacao_itens = [
  { id: 'ci1', cotacao_id: 'cot-3055', solicitacao_item_id: 'si7', quantidade: 3 },
  { id: 'ci2', cotacao_id: 'cot-3056', solicitacao_item_id: 'si5', quantidade: 30 },
  { id: 'ci3', cotacao_id: 'cot-3050', solicitacao_item_id: 'si6', quantidade: 60 },
]

export const cotacao_fornecedores = [
  { id: 'cf1', cotacao_id: 'cot-3055', fornecedor_id: 'f-andra', condicao_pagamento: '28 dias', prazo_entrega_dias: 3, frete: 0, situacao: 'Respondida' },
  { id: 'cf2', cotacao_id: 'cot-3055', fornecedor_id: 'f-eletpaulista', condicao_pagamento: '30 dias', prazo_entrega_dias: 5, frete: 15, situacao: 'Respondida' },
  { id: 'cf3', cotacao_id: 'cot-3055', fornecedor_id: 'f-casaelet', condicao_pagamento: null, prazo_entrega_dias: null, frete: null, situacao: 'Recusou' },
  { id: 'cf4', cotacao_id: 'cot-3056', fornecedor_id: 'f-votoran', condicao_pagamento: '21 dias', prazo_entrega_dias: 2, frete: 0, situacao: 'Respondida' },
  { id: 'cf5', cotacao_id: 'cot-3056', fornecedor_id: 'f-deposito', condicao_pagamento: 'À vista', prazo_entrega_dias: 1, frete: 0, situacao: 'Respondida' },
  { id: 'cf6', cotacao_id: 'cot-3050', fornecedor_id: 'f-tuboconc', condicao_pagamento: '30/60 dias', prazo_entrega_dias: 15, frete: 0, situacao: 'Respondida' },
]

export const cotacao_precos = [
  { id: 'cp1', cotacao_fornecedor_id: 'cf1', cotacao_item_id: 'ci1', preco_unitario: 49.36, selecionado: true },
  { id: 'cp2', cotacao_fornecedor_id: 'cf2', cotacao_item_id: 'ci1', preco_unitario: 51.0, selecionado: false },
  { id: 'cp3', cotacao_fornecedor_id: 'cf3', cotacao_item_id: 'ci1', preco_unitario: null, selecionado: false },
  { id: 'cp4', cotacao_fornecedor_id: 'cf4', cotacao_item_id: 'ci2', preco_unitario: 38.9, selecionado: false },
  { id: 'cp5', cotacao_fornecedor_id: 'cf5', cotacao_item_id: 'ci2', preco_unitario: 41.0, selecionado: false },
  { id: 'cp6', cotacao_fornecedor_id: 'cf6', cotacao_item_id: 'ci3', preco_unitario: 1850, selecionado: true },
]

const oc = (o) => ({ cotacao_id: null, frete: 0, condicao_pagamento: '28 dias', data_entrega_prevista: null, ...o })
export const ordens_compra = [
  oc({ id: 'oc-4834', empresa_id: 'emp-abcon', obra_id: 'ob-ccsm', numero: 4834, fornecedor_id: 'f-deposito', valor_total: 61.0, situacao: 'Em aprovação', data_entrega_prevista: '2026-12-19', created_by: 'u-mirela', created_at: '2026-12-14T10:00:00' }),
  oc({ id: 'oc-4838', empresa_id: 'emp-abcon', obra_id: 'ob-ccsm', numero: 4838, fornecedor_id: 'f-acos', valor_total: 6780.0, situacao: 'Em aprovação', data_entrega_prevista: '2026-12-21', created_by: 'u-mirela', created_at: '2026-12-14T11:00:00' }),
  oc({ id: 'oc-4812', empresa_id: 'emp-abcon', obra_id: 'ob-ccsm', numero: 4812, fornecedor_id: 'f-tubos', valor_total: 8976.0, situacao: 'Aprovada', data_entrega_prevista: '2026-12-16', created_by: 'u-mirela', created_at: '2026-12-03T09:00:00' }),
  oc({ id: 'oc-4840', empresa_id: 'emp-abcon', obra_id: 'ob-ccsm', numero: 4840, fornecedor_id: 'f-andra', cotacao_id: 'cot-3055', valor_total: 148.08, situacao: 'Recebida', data_entrega_prevista: '2026-12-02', created_by: 'u-mirela', created_at: '2026-11-28T15:00:00' }),
  oc({ id: 'oc-4800', empresa_id: 'emp-corregos', obra_id: 'ob-lajeado', numero: 4800, fornecedor_id: 'f-tuboconc', cotacao_id: 'cot-3050', valor_total: 111000.0, situacao: 'Recebida parcialmente', condicao_pagamento: '30/60 dias', data_entrega_prevista: '2026-11-25', created_by: 'u-mirela', created_at: '2026-11-11T10:00:00' }),
  oc({ id: 'oc-4790', empresa_id: 'emp-abcon', obra_id: 'ob-21', numero: 4790, fornecedor_id: 'f-deposito', valor_total: 1080.0, situacao: 'Cancelada', created_by: 'u-mirela', created_at: '2026-11-20T10:00:00' }),
  oc({ id: 'oc-4795', empresa_id: 'emp-abcon', obra_id: 'ob-21', numero: 4795, fornecedor_id: 'f-deposito', valor_total: 420.0, situacao: 'Não aprovada', created_by: 'u-mirela', created_at: '2026-12-05T10:00:00' }),
  oc({ id: 'oc-4702', empresa_id: 'emp-abcon', obra_id: 'ob-campo', numero: 4702, fornecedor_id: 'f-andra', valor_total: 95.6, situacao: 'Recebida', created_by: 'u-mirela', created_at: '2026-10-08T10:00:00' }),
  oc({ id: 'oc-4750', empresa_id: 'emp-abcon', obra_id: 'ob-campo', numero: 4750, fornecedor_id: 'f-votoran', valor_total: 1770.0, situacao: 'Recebida', created_by: 'u-mirela', created_at: '2026-09-12T10:00:00' }),
]

const oi = (id, ordem_compra_id, obra_id, planilha_item_id, insumo_id, quantidade, preco_unitario, quantidade_recebida = 0, solicitacao_item_id = null) =>
  ({ id, ordem_compra_id, obra_id, solicitacao_item_id, planilha_item_id, insumo_id, quantidade, preco_unitario, quantidade_recebida })

export const ordem_compra_itens = [
  oi('oi1', 'oc-4834', 'ob-ccsm', null, 'i-prego', 2, 30.5, 0, 'si11'),
  oi('oi2', 'oc-4838', 'ob-ccsm', 'p-c24', 'i-perfil', 600, 11.3, 0, 'si10'),
  oi('oi3', 'oc-4812', 'ob-ccsm', 'p-c29', 'i-tubo1', 102, 88.0, 0, 'si3'),
  oi('oi4', 'oc-4840', 'ob-ccsm', 'p-c33', 'i-dps', 3, 49.36, 3, 'si7'),
  oi('oi5', 'oc-4800', 'ob-lajeado', 'p-la1', 'i-tubo-concreto', 60, 1850, 40, 'si6'),
  oi('oi6', 'oc-4790', 'ob-21', 'p-21a1', 'i-cimento', 30, 36.0),
  oi('oi7', 'oc-4795', 'ob-21', 'p-21a1', 'i-cimento', 10, 42.0),
  oi('oi8', 'oc-4702', 'ob-campo', null, 'i-dps', 2, 47.8, 2),
  oi('oi9', 'oc-4750', 'ob-campo', null, 'i-cimento', 50, 35.4, 50),
]

export const recebimentos = [
  { id: 'rc1', ordem_compra_id: 'oc-4840', nota_fiscal_id: null, data: '2026-12-02', recebido_por: 'u-ricardo', itens: [{ ordem_compra_item_id: 'oi4', quantidade: 3 }] },
  { id: 'rc2', ordem_compra_id: 'oc-4800', nota_fiscal_id: 'nf-3', data: '2026-11-26', recebido_por: 'u-bruno', itens: [{ ordem_compra_item_id: 'oi5', quantidade: 40 }] },
]

export const contratos = [
  { id: 'ct-101', empresa_id: 'emp-abcon', obra_id: 'ob-ccsm', numero: 101, fornecedor_id: 'f-serralheria', objeto: 'Fabricação e montagem do gradil especial', valor_total: 21600, retencao_percentual: 5, data_inicio: '2026-11-01', data_fim: '2027-02-28', situacao: 'Ativo', arquivo_path: null, created_by: 'u-mirela', created_at: '2026-10-25T10:00:00' },
  { id: 'ct-102', empresa_id: 'emp-abcon', obra_id: 'ob-21', numero: 102, fornecedor_id: 'f-construbase', objeto: 'Alvenaria e contrapiso do bloco B', valor_total: 60000.16, retencao_percentual: 5, data_inicio: '2027-01-04', data_fim: '2027-04-30', situacao: 'Em aprovação', arquivo_path: null, created_by: 'u-mirela', created_at: '2026-12-14T09:00:00' },
  { id: 'ct-201', empresa_id: 'emp-corregos', obra_id: 'ob-lajeado', numero: 201, fornecedor_id: 'f-terranorte', objeto: 'Escavação mecanizada da vala do trecho 2', valor_total: 348000, retencao_percentual: 5, data_inicio: '2025-04-01', data_fim: '2026-12-31', situacao: 'Ativo', arquivo_path: null, created_by: 'u-bruno', created_at: '2025-03-20T10:00:00' },
]

export const contrato_itens = [
  { id: 'cti1', contrato_id: 'ct-101', obra_id: 'ob-ccsm', planilha_item_id: 'p-c29', quantidade: 120, preco_unitario: 180 },
  { id: 'cti2', contrato_id: 'ct-102', obra_id: 'ob-21', planilha_item_id: 'p-21a1', quantidade: 80, preco_unitario: 750.002 },
  { id: 'cti3', contrato_id: 'ct-201', obra_id: 'ob-lajeado', planilha_item_id: 'p-la1', quantidade: 420, preco_unitario: 828.5714 },
]

export const medicoes_contrato = [
  { id: 'mc1', contrato_id: 'ct-101', obra_id: 'ob-ccsm', numero: 1, periodo_inicio: '2026-11-01', periodo_fim: '2026-11-30', situacao: 'Aprovada', valor: 7200, retencao: 360 },
  { id: 'mc2', contrato_id: 'ct-201', obra_id: 'ob-lajeado', numero: 14, periodo_inicio: '2026-11-01', periodo_fim: '2026-11-30', situacao: 'Paga', valor: 24857.14, retencao: 1242.86 },
]

export const medicao_contrato_itens = [
  { id: 'mci1', medicao_contrato_id: 'mc1', contrato_item_id: 'cti1', quantidade_medida: 40, valor: 7200 },
  { id: 'mci2', medicao_contrato_id: 'mc2', contrato_item_id: 'cti3', quantidade_medida: 30, valor: 24857.14 },
]

// ── Aprovação ────────────────────────────────────────────────────────────

export const alcadas_aprovacao = [
  { id: 'al1', empresa_id: 'emp-abcon', tipo_documento: 'Ordem de compra', nivel: 1, aprovador_id: 'u-bruno', valor_minimo: 0, obrigatorio: true },
  { id: 'al2', empresa_id: 'emp-abcon', tipo_documento: 'Ordem de compra', nivel: 2, aprovador_id: 'u-emerson', valor_minimo: 0, obrigatorio: true },
  { id: 'al3', empresa_id: 'emp-abcon', tipo_documento: 'Contrato', nivel: 1, aprovador_id: 'u-bruno', valor_minimo: 0, obrigatorio: true },
  { id: 'al4', empresa_id: 'emp-abcon', tipo_documento: 'Contrato', nivel: 2, aprovador_id: 'u-emerson', valor_minimo: 0, obrigatorio: true },
  { id: 'al5', empresa_id: 'emp-abcon', tipo_documento: 'Solicitação fora do orçado', nivel: 1, aprovador_id: 'u-bruno', valor_minimo: 0, obrigatorio: true },
  { id: 'al6', empresa_id: 'emp-corregos', tipo_documento: 'Ordem de compra', nivel: 1, aprovador_id: 'u-bruno', valor_minimo: 0, obrigatorio: true },
  { id: 'al7', empresa_id: 'emp-corregos', tipo_documento: 'Ordem de compra', nivel: 2, aprovador_id: 'u-emerson', valor_minimo: 50000, obrigatorio: true },
]

const ap = (o) => ({ justificativa: null, respondido_em: null, ...o })
export const aprovacoes = [
  ap({ id: 'ap1', empresa_id: 'emp-abcon', obra_id: 'ob-ccsm', tipo_documento: 'Ordem de compra', documento_id: 'oc-4838', valor: 6780, motivo: 'Alçada', nivel: 1, aprovador_id: 'u-bruno', situacao: 'Aprovado', respondido_em: '2026-12-14T16:00:00', created_at: '2026-12-14T11:00:00' }),
  ap({ id: 'ap2', empresa_id: 'emp-abcon', obra_id: 'ob-ccsm', tipo_documento: 'Ordem de compra', documento_id: 'oc-4838', valor: 6780, motivo: 'Alçada', nivel: 2, aprovador_id: 'u-emerson', situacao: 'Pendente', created_at: '2026-12-14T11:00:00' }),
  ap({ id: 'ap3', empresa_id: 'emp-abcon', obra_id: 'ob-ccsm', tipo_documento: 'Ordem de compra', documento_id: 'oc-4834', valor: 61, motivo: 'Alçada', nivel: 1, aprovador_id: 'u-bruno', situacao: 'Pendente', created_at: '2026-12-14T10:00:00' }),
  ap({ id: 'ap4', empresa_id: 'emp-abcon', obra_id: 'ob-ccsm', tipo_documento: 'Ordem de compra', documento_id: 'oc-4834', valor: 61, motivo: 'Alçada', nivel: 2, aprovador_id: 'u-emerson', situacao: 'Pendente', created_at: '2026-12-14T10:00:00' }),
  ap({ id: 'ap5', empresa_id: 'emp-abcon', obra_id: 'ob-21', tipo_documento: 'Contrato', documento_id: 'ct-102', valor: 60000.16, motivo: 'Alçada', nivel: 1, aprovador_id: 'u-bruno', situacao: 'Pendente', created_at: '2026-12-14T09:00:00' }),
  ap({ id: 'ap6', empresa_id: 'emp-abcon', obra_id: 'ob-21', tipo_documento: 'Contrato', documento_id: 'ct-102', valor: 60000.16, motivo: 'Alçada', nivel: 2, aprovador_id: 'u-emerson', situacao: 'Pendente', created_at: '2026-12-14T09:00:00' }),
  ap({ id: 'ap7', empresa_id: 'emp-abcon', obra_id: 'ob-ccsm', tipo_documento: 'Solicitação fora do orçado', documento_id: 'sol-3041', valor: 3454.0, motivo: 'Acima do orçado', nivel: 1, aprovador_id: 'u-bruno', situacao: 'Pendente', created_at: '2026-12-14T08:40:00' }),
  ap({ id: 'ap8', empresa_id: 'emp-abcon', obra_id: 'ob-21', tipo_documento: 'Ordem de compra', documento_id: 'oc-4795', valor: 420, motivo: 'Alçada', nivel: 1, aprovador_id: 'u-emerson', situacao: 'Reprovado', justificativa: 'Preço acima do último pago.', respondido_em: '2026-12-06T09:00:00', created_at: '2026-12-05T10:00:00' }),
  ap({ id: 'ap9', empresa_id: 'emp-abcon', obra_id: 'ob-21', tipo_documento: 'Solicitação fora do orçado', documento_id: 'sol-3045', valor: 1200, motivo: 'Acima do orçado', nivel: 1, aprovador_id: 'u-bruno', situacao: 'Reprovado', justificativa: 'Há areia sobrando no canteiro do bloco A.', respondido_em: '2026-12-09T10:00:00', created_at: '2026-12-08T16:30:00' }),
  ap({ id: 'ap10', empresa_id: 'emp-abcon', obra_id: 'ob-ccsm', tipo_documento: 'Ordem de compra', documento_id: 'oc-4812', valor: 8976, motivo: 'Alçada', nivel: 1, aprovador_id: 'u-bruno', situacao: 'Aprovado', respondido_em: '2026-12-03T14:00:00', created_at: '2026-12-03T09:00:00' }),
  ap({ id: 'ap11', empresa_id: 'emp-abcon', obra_id: 'ob-ccsm', tipo_documento: 'Ordem de compra', documento_id: 'oc-4812', valor: 8976, motivo: 'Alçada', nivel: 2, aprovador_id: 'u-emerson', situacao: 'Aprovado', respondido_em: '2026-12-03T17:00:00', created_at: '2026-12-03T09:00:00' }),
]

// ── Notas fiscais ────────────────────────────────────────────────────────

export const notas_fiscais = [
  { id: 'nf-1', empresa_id: 'emp-abcon', obra_id: 'ob-ccsm', chave_acesso: '35261211111111000106550010000052311000052310', numero: '5231', serie: '1', emitente_cnpj: '11111111000106', fornecedor_id: 'f-acos', data_emissao: '2026-12-16', valor_total: 6780, xml_path: 'notas/emp-abcon/5231.xml', origem: 'SEFAZ', situacao: 'Conciliável', ordem_compra_id: 'oc-4838', duplicatas: [{ numero: '1', vencimento: '2027-01-15', valor: 6780 }], created_at: '2026-12-16T13:00:00' },
  { id: 'nf-2', empresa_id: 'emp-abcon', obra_id: 'ob-ccsm', chave_acesso: '35261211111111000107550010000018901000018900', numero: '1890', serie: '1', emitente_cnpj: '11111111000107', fornecedor_id: 'f-tubos', data_emissao: '2026-12-15', valor_total: 9680, xml_path: 'notas/emp-abcon/1890.xml', origem: 'SEFAZ', situacao: 'Com diferença', ordem_compra_id: 'oc-4812', duplicatas: [{ numero: '1', vencimento: '2027-01-14', valor: 4840 }, { numero: '2', vencimento: '2027-02-13', valor: 4840 }], created_at: '2026-12-15T18:00:00' },
  { id: 'nf-3', empresa_id: 'emp-corregos', obra_id: 'ob-lajeado', chave_acesso: '35261111111111000112550010000777001000777000', numero: '77700', serie: '2', emitente_cnpj: '11111111000112', fornecedor_id: 'f-tuboconc', data_emissao: '2026-11-25', valor_total: 74000, xml_path: 'notas/emp-corregos/77700.xml', origem: 'SEFAZ', situacao: 'Conciliada', ordem_compra_id: 'oc-4800', duplicatas: [{ numero: '1', vencimento: '2026-12-25', valor: 37000 }, { numero: '2', vencimento: '2027-01-24', valor: 37000 }], created_at: '2026-11-25T20:00:00' },
  { id: 'nf-4', empresa_id: 'emp-abcon', obra_id: null, chave_acesso: '35261211111111000110550010000004121000004120', numero: '412', serie: '1', emitente_cnpj: '11111111000110', fornecedor_id: 'f-andaimes', data_emissao: '2026-12-12', valor_total: 3450, xml_path: 'notas/emp-abcon/412.xml', origem: 'SEFAZ', situacao: 'Recebida', ordem_compra_id: null, duplicatas: [{ numero: '1', vencimento: '2026-12-18', valor: 3450 }], created_at: '2026-12-12T08:00:00' },
]

export const nota_itens = [
  { id: 'ni1', nota_fiscal_id: 'nf-1', numero_item: 1, codigo_fornecedor: 'W150-A36', descricao: 'PERFIL W 150X13 ASTM A36', unidade: 'KG', quantidade: 600, preco_unitario: 11.3, valor: 6780, ordem_compra_item_id: 'oi2', insumo_id: 'i-perfil', situacao_casamento: 'Casado' },
  { id: 'ni2', nota_fiscal_id: 'nf-2', numero_item: 1, codigo_fornecedor: 'TB-1-SCH40', descricao: 'TUBO ACO CARBONO 1" SCH40', unidade: 'M', quantidade: 110, preco_unitario: 88.0, valor: 9680, ordem_compra_item_id: 'oi3', insumo_id: 'i-tubo1', situacao_casamento: 'Diferença de quantidade' },
  { id: 'ni3', nota_fiscal_id: 'nf-3', numero_item: 1, codigo_fornecedor: 'TCA-1500', descricao: 'TUBO CONCRETO ARMADO DN1500 PA2', unidade: 'M', quantidade: 40, preco_unitario: 1850, valor: 74000, ordem_compra_item_id: 'oi5', insumo_id: 'i-tubo-concreto', situacao_casamento: 'Casado' },
  { id: 'ni4', nota_fiscal_id: 'nf-4', numero_item: 1, codigo_fornecedor: 'LOC-AND', descricao: 'LOCACAO DE ANDAIME TUBULAR - DEZ/26', unidade: 'UN', quantidade: 1, preco_unitario: 3450, valor: 3450, ordem_compra_item_id: null, insumo_id: null, situacao_casamento: 'Sem par' },
]

export const vinculos_fornecedor_insumo = [
  { id: 'vf1', fornecedor_id: 'f-acos', codigo_fornecedor: 'W150-A36', descricao_fornecedor: 'PERFIL W 150X13 ASTM A36', insumo_id: 'i-perfil', fator_conversao: 1, confirmado_por: 'u-mirela', created_at: '2026-09-01T10:00:00' },
  { id: 'vf2', fornecedor_id: 'f-tuboconc', codigo_fornecedor: 'TCA-1500', descricao_fornecedor: 'TUBO CONCRETO ARMADO DN1500 PA2', insumo_id: 'i-tubo-concreto', fator_conversao: 1, confirmado_por: 'u-mirela', created_at: '2025-05-01T10:00:00' },
]

// ── Financeiro ───────────────────────────────────────────────────────────

export const contas_bancarias = [
  { id: 'cb-abcon-inter', empresa_id: 'emp-abcon', banco: 'Banco Inter', agencia: '0001', conta: '1234567-8', descricao: 'ABCON — Inter', saldo_inicial: 185000, data_saldo_inicial: '2026-12-01', ativo: true },
  { id: 'cb-corregos', empresa_id: 'emp-corregos', banco: 'Itaú', agencia: '0450', conta: '98765-4', descricao: 'Consórcio — Itaú', saldo_inicial: 420000, data_saldo_inicial: '2026-12-01', ativo: true },
]

export const plano_contas = [
  { id: 'pc-1', codigo: '1', descricao: 'Receitas de obras', pai_id: null, tipo: 'Receita', ativo: true },
  { id: 'pc-11', codigo: '1.1', descricao: 'Medições de contrato', pai_id: 'pc-1', tipo: 'Receita', ativo: true },
  { id: 'pc-2', codigo: '2', descricao: 'Custos de obra', pai_id: null, tipo: 'Despesa', ativo: true },
  { id: 'pc-21', codigo: '2.1', descricao: 'Materiais', pai_id: 'pc-2', tipo: 'Despesa', ativo: true },
  { id: 'pc-22', codigo: '2.2', descricao: 'Mão de obra própria', pai_id: 'pc-2', tipo: 'Despesa', ativo: true },
  { id: 'pc-23', codigo: '2.3', descricao: 'Empreiteiros', pai_id: 'pc-2', tipo: 'Despesa', ativo: true },
  { id: 'pc-24', codigo: '2.4', descricao: 'Locação de equipamentos', pai_id: 'pc-2', tipo: 'Despesa', ativo: true },
  { id: 'pc-25', codigo: '2.5', descricao: 'Taxas e impostos da obra', pai_id: 'pc-2', tipo: 'Despesa', ativo: true },
]

const doc = (o) => ({ numero: null, fornecedor_id: null, orgao_id: null, ordem_compra_id: null, contrato_id: null, nota_fiscal_id: null, medicao_id: null, retencoes: null, ...o })
export const documentos_financeiros = [
  doc({ id: 'df1', empresa_id: 'emp-abcon', obra_id: 'ob-ccsm', natureza: 'A pagar', tipo: 'Folha', descricao: 'VT dezembro — equipe CCSM', valor_total: 4320, plano_conta_id: 'pc-22', situacao: 'Programada', created_at: '2026-12-01T09:00:00' }),
  doc({ id: 'df2', empresa_id: 'emp-abcon', obra_id: 'ob-21', natureza: 'A pagar', tipo: 'Folha', descricao: 'Estagiária — novembro', valor_total: 1800, plano_conta_id: 'pc-22', situacao: 'Paga', created_at: '2026-11-28T09:00:00' }),
  doc({ id: 'df3', empresa_id: 'emp-abcon', obra_id: 'ob-ccsm', natureza: 'A pagar', tipo: 'Nota fiscal', numero: '412', fornecedor_id: 'f-andaimes', nota_fiscal_id: 'nf-4', descricao: 'Locação de andaime — dezembro', valor_total: 3450, plano_conta_id: 'pc-24', situacao: 'A pagar', created_at: '2026-12-12T09:00:00' }),
  doc({ id: 'df4', empresa_id: 'emp-abcon', obra_id: 'ob-21', natureza: 'A pagar', tipo: 'Boleto', numero: '88120', fornecedor_id: 'f-acos', descricao: 'Estrutura metálica da cobertura', valor_total: 12400, plano_conta_id: 'pc-21', situacao: 'A pagar', created_at: '2026-11-15T09:00:00' }),
  doc({ id: 'df5', empresa_id: 'emp-abcon', obra_id: 'ob-ccsm', natureza: 'A pagar', tipo: 'Nota fiscal', numero: '1890', fornecedor_id: 'f-tubos', ordem_compra_id: 'oc-4812', descricao: 'Tubo de aço 1" — OC 4812', valor_total: 8976, plano_conta_id: 'pc-21', situacao: 'Prevista', created_at: '2026-12-03T09:00:00' }),
  doc({ id: 'df6', empresa_id: 'emp-corregos', obra_id: 'ob-lajeado', natureza: 'A pagar', tipo: 'Boleto', fornecedor_id: 'f-container', descricao: 'Locação de container — dezembro', valor_total: 2100, plano_conta_id: 'pc-24', situacao: 'Programada', created_at: '2026-12-02T09:00:00' }),
  doc({ id: 'df7', empresa_id: 'emp-corregos', obra_id: 'ob-lajeado', natureza: 'A pagar', tipo: 'Recibo', descricao: 'Aluguel do escritório de obra — dezembro', valor_total: 3800, plano_conta_id: 'pc-24', situacao: 'Paga', created_at: '2026-11-25T09:00:00' }),
  doc({ id: 'df8', empresa_id: 'emp-abcon', obra_id: 'ob-21', natureza: 'A pagar', tipo: 'Imposto', descricao: 'Taxa de ART — aditivo', valor_total: 233.94, plano_conta_id: 'pc-25', situacao: 'Cancelada', created_at: '2026-11-10T09:00:00' }),
  doc({ id: 'df9', empresa_id: 'emp-corregos', obra_id: 'ob-lajeado', natureza: 'A pagar', tipo: 'Nota fiscal', numero: '77700', fornecedor_id: 'f-tuboconc', ordem_compra_id: 'oc-4800', nota_fiscal_id: 'nf-3', descricao: 'Tubos DN 1500 — 40 m (OC 4800)', valor_total: 74000, plano_conta_id: 'pc-21', situacao: 'A pagar', created_at: '2026-11-26T09:00:00' }),
  doc({ id: 'dr1', empresa_id: 'emp-abcon', obra_id: 'ob-ccsm', natureza: 'A receber', tipo: 'Medição', orgao_id: 'org-sp-sm', medicao_id: 'med-c1', descricao: 'Medição nº 1 — CCSM', valor_total: 282312.0, retencoes: { ISS: 14115.6, INSS: 31054.32, Caução: 14115.6 }, plano_conta_id: 'pc-11', situacao: 'A receber', created_at: '2026-10-10T09:00:00' }),
  doc({ id: 'dr2', empresa_id: 'emp-corregos', obra_id: 'ob-lajeado', natureza: 'A receber', tipo: 'Medição', orgao_id: 'org-siurb', descricao: 'Medição nº 20 — Córrego Lajeado', valor_total: 1250000, retencoes: { ISS: 62500, INSS: 137500 }, plano_conta_id: 'pc-11', situacao: 'Recebida', created_at: '2026-11-12T09:00:00' }),
  doc({ id: 'dr3', empresa_id: 'emp-abcon', obra_id: 'ob-campo', natureza: 'A receber', tipo: 'Medição', orgao_id: 'org-sehab', descricao: 'Medição nº 9 — Campo Real', valor_total: 96500, retencoes: { ISS: 4825 }, plano_conta_id: 'pc-11', situacao: 'A receber', created_at: '2026-12-05T09:00:00' }),
]

const pa = (id, documento_id, numero, vencimento, valor, situacao = 'Aberta', extra = {}) =>
  ({ id, documento_id, numero, vencimento, valor, situacao, conta_bancaria_id: null, data_programada: null, data_pagamento: null, valor_pago: null, comprovante_path: null, baixado_por: null, ...extra })

export const parcelas = [
  pa('pa1', 'df1', 1, '2026-12-20', 4320, 'Programada', { conta_bancaria_id: 'cb-abcon-inter', data_programada: '2026-12-19' }),
  pa('pa2', 'df2', 1, '2026-12-05', 1800, 'Paga', { conta_bancaria_id: 'cb-abcon-inter', data_pagamento: '2026-12-05', valor_pago: 1800, baixado_por: 'u-paula' }),
  pa('pa3', 'df3', 1, '2026-12-18', 3450),
  pa('pa4', 'df4', 1, '2026-12-10', 12400),
  pa('pa5', 'df5', 1, '2027-01-10', 4488),
  pa('pa6', 'df5', 2, '2027-02-09', 4488),
  pa('pa7', 'df6', 1, '2026-12-22', 2100, 'Programada', { conta_bancaria_id: 'cb-corregos', data_programada: '2026-12-22' }),
  pa('pa8', 'df7', 1, '2026-12-01', 3800, 'Paga', { conta_bancaria_id: 'cb-corregos', data_pagamento: '2026-12-01', valor_pago: 3800, baixado_por: 'u-paula' }),
  pa('pa9', 'df8', 1, '2026-11-20', 233.94, 'Cancelada'),
  pa('pa10', 'df9', 1, '2026-12-25', 37000),
  pa('pa11', 'df9', 2, '2027-01-24', 37000),
  pa('pr1', 'dr1', 1, '2027-01-15', 223026.48),
  pa('pr2', 'dr2', 1, '2026-12-10', 1050000, 'Recebida', { conta_bancaria_id: 'cb-corregos', data_pagamento: '2026-12-10', valor_pago: 1050000 }),
  pa('pr3', 'dr3', 1, '2026-12-28', 91675),
]

export const apropriacoes = [
  { id: 'apr1', documento_id: 'df1', obra_id: 'ob-ccsm', planilha_item_id: 'p-c1', insumo_id: null, valor: 4320 },
  { id: 'apr2', documento_id: 'df3', obra_id: 'ob-ccsm', planilha_item_id: 'p-c11', insumo_id: null, valor: 3450 },
  { id: 'apr3', documento_id: 'df5', obra_id: 'ob-ccsm', planilha_item_id: 'p-c29', insumo_id: 'i-tubo1', valor: 8976 },
  { id: 'apr4', documento_id: 'df4', obra_id: 'ob-21', planilha_item_id: 'p-21a', insumo_id: null, valor: 12400 },
  { id: 'apr5', documento_id: 'df9', obra_id: 'ob-lajeado', planilha_item_id: 'p-la1', insumo_id: 'i-tubo-concreto', valor: 74000 },
]

export const movimentos_bancarios = [
  { id: 'mb1', conta_bancaria_id: 'cb-abcon-inter', data: '2026-12-05', descricao: 'PIX ENVIADO - ESTAGIARIA', valor: -1800, origem: 'OFX', parcela_id: 'pa2', conciliado: true },
  { id: 'mb2', conta_bancaria_id: 'cb-abcon-inter', data: '2026-12-08', descricao: 'TARIFA PACOTE SERVICOS', valor: -89.9, origem: 'OFX', parcela_id: null, conciliado: false },
  { id: 'mb3', conta_bancaria_id: 'cb-corregos', data: '2026-12-01', descricao: 'TED ALUGUEL ESCRITORIO', valor: -3800, origem: 'OFX', parcela_id: 'pa8', conciliado: true },
  { id: 'mb4', conta_bancaria_id: 'cb-corregos', data: '2026-12-10', descricao: 'CREDITO PMSP SIURB MED 20', valor: 1050000, origem: 'OFX', parcela_id: 'pr2', conciliado: true },
]

// ── Campo e medição ──────────────────────────────────────────────────────

export const medicoes = [
  { id: 'med-c1', obra_id: 'ob-ccsm', numero: 1, periodo_inicio: '2026-08-03', periodo_fim: '2026-09-30', situacao: 'Faturada', created_at: '2026-10-01T09:00:00' },
  { id: 'med-c2', obra_id: 'ob-ccsm', numero: 2, periodo_inicio: '2026-10-01', periodo_fim: '2026-11-30', situacao: 'Em elaboração', created_at: '2026-12-01T09:00:00' },
  { id: 'med-l20', obra_id: 'ob-lajeado', numero: 20, periodo_inicio: '2026-10-01', periodo_fim: '2026-10-31', situacao: 'Faturada', created_at: '2026-11-03T09:00:00' },
]

export const medicao_itens = [
  { id: 'mi1', medicao_id: 'med-c1', obra_id: 'ob-ccsm', planilha_item_id: 'p-c11', quantidade_medida: 210, preco_unitario: 122.51 },
  { id: 'mi2', medicao_id: 'med-c1', obra_id: 'ob-ccsm', planilha_item_id: 'p-c12', quantidade_medida: 6, preco_unitario: 513.31 },
  { id: 'mi3', medicao_id: 'med-c1', obra_id: 'ob-ccsm', planilha_item_id: 'p-c24', quantidade_medida: 600, preco_unitario: 23.59 },
  { id: 'mi4', medicao_id: 'med-c2', obra_id: 'ob-ccsm', planilha_item_id: 'p-c11', quantidade_medida: 30, preco_unitario: 122.51 },
  { id: 'mi5', medicao_id: 'med-c2', obra_id: 'ob-ccsm', planilha_item_id: 'p-c24', quantidade_medida: 520, preco_unitario: 23.59 },
  { id: 'mi6', medicao_id: 'med-c2', obra_id: 'ob-ccsm', planilha_item_id: 'p-c29', quantidade_medida: 40, preco_unitario: 354.83 },
  { id: 'mi7', medicao_id: 'med-l20', obra_id: 'ob-lajeado', planilha_item_id: 'p-la1', quantidade_medida: 30, preco_unitario: 2787.31 },
]

export const rdos = [
  { id: 'rdo1', obra_id: 'ob-ccsm', data: '2026-12-14', clima_manha: 'Bom', clima_tarde: 'Bom', ocorrencias: 'Entrega de perfis adiada pelo fornecedor.', situacao: 'Fechado', autor_id: 'u-ana', created_at: '2026-12-14T17:00:00' },
  { id: 'rdo2', obra_id: 'ob-ccsm', data: '2026-12-15', clima_manha: 'Nublado', clima_tarde: 'Chuva fraca', ocorrencias: 'Chuva à tarde paralisou a solda por 2 h.', situacao: 'Preenchido', autor_id: 'u-ana', created_at: '2026-12-15T17:00:00' },
  { id: 'rdo3', obra_id: 'ob-ccsm', data: '2026-12-16', clima_manha: 'Bom', clima_tarde: 'Bom', ocorrencias: '', situacao: 'Rascunho', autor_id: 'u-ana', created_at: '2026-12-16T17:00:00' },
  { id: 'rdo-l1', obra_id: 'ob-lajeado', data: '2026-12-15', clima_manha: 'Chuva forte', clima_tarde: 'Impraticável', ocorrencias: 'Vala alagada; bombeamento o dia todo.', situacao: 'Fechado', autor_id: 'u-bruno', created_at: '2026-12-15T18:00:00' },
]

export const rdo_efetivo = [
  { id: 're1', rdo_id: 'rdo1', obra_id: 'ob-ccsm', insumo_id: 'i-pedreiro', vinculo: 'Próprio', contrato_id: null, quantidade_pessoas: 2, horas: 16, planilha_item_id: 'p-c24' },
  { id: 're2', rdo_id: 'rdo1', obra_id: 'ob-ccsm', insumo_id: 'i-servente', vinculo: 'Próprio', contrato_id: null, quantidade_pessoas: 3, horas: 24, planilha_item_id: 'p-c11' },
  { id: 're3', rdo_id: 'rdo1', obra_id: 'ob-ccsm', insumo_id: 'i-serralheiro', vinculo: 'Empreiteiro', contrato_id: 'ct-101', quantidade_pessoas: 2, horas: 16, planilha_item_id: 'p-c29' },
  { id: 're4', rdo_id: 'rdo2', obra_id: 'ob-ccsm', insumo_id: 'i-soldador', vinculo: 'Próprio', contrato_id: null, quantidade_pessoas: 2, horas: 12, planilha_item_id: 'p-c24' },
  { id: 're5', rdo_id: 'rdo2', obra_id: 'ob-ccsm', insumo_id: 'i-servente', vinculo: 'Próprio', contrato_id: null, quantidade_pessoas: 3, horas: 24, planilha_item_id: 'p-c24' },
  { id: 're6', rdo_id: 'rdo2', obra_id: 'ob-ccsm', insumo_id: 'i-serralheiro', vinculo: 'Empreiteiro', contrato_id: 'ct-101', quantidade_pessoas: 2, horas: 16, planilha_item_id: 'p-c29' },
  { id: 're7', rdo_id: 'rdo3', obra_id: 'ob-ccsm', insumo_id: 'i-servente', vinculo: 'Próprio', contrato_id: null, quantidade_pessoas: 2, horas: 16, planilha_item_id: 'p-c11' },
  { id: 're8', rdo_id: 'rdo-l1', obra_id: 'ob-lajeado', insumo_id: 'i-servente', vinculo: 'Próprio', contrato_id: null, quantidade_pessoas: 6, horas: 48, planilha_item_id: 'p-la1' },
]

export const rdo_apontamentos = [
  { id: 'ra1', rdo_id: 'rdo1', obra_id: 'ob-ccsm', planilha_item_id: 'p-c24', quantidade_executada: 120, observacao: 'Montagem do trecho A' },
  { id: 'ra2', rdo_id: 'rdo1', obra_id: 'ob-ccsm', planilha_item_id: 'p-c29', quantidade_executada: 8, observacao: null },
  { id: 'ra3', rdo_id: 'rdo2', obra_id: 'ob-ccsm', planilha_item_id: 'p-c24', quantidade_executada: 70, observacao: null },
]

export const fotos = [
  { id: 'fo1', obra_id: 'ob-ccsm', path: null, data_foto: '2026-12-14T10:20:00', planilha_item_id: 'p-c24', rdo_id: 'rdo1', medicao_id: 'med-c2', fvs_registro_id: null, local: 'Fachada sul', legenda: 'Montagem dos montantes da grade', autor_id: 'u-ana' },
  { id: 'fo2', obra_id: 'ob-ccsm', path: null, data_foto: '2026-12-14T15:05:00', planilha_item_id: 'p-c29', rdo_id: 'rdo1', medicao_id: null, fvs_registro_id: null, local: 'Acesso principal', legenda: 'Gradil especial — primeiro módulo', autor_id: 'u-ana' },
  { id: 'fo3', obra_id: 'ob-ccsm', path: null, data_foto: '2026-12-15T09:40:00', planilha_item_id: 'p-c24', rdo_id: 'rdo2', medicao_id: 'med-c2', fvs_registro_id: 'fvs1', local: 'Fachada sul', legenda: 'Soldas do trecho A após limpeza', autor_id: 'u-ana' },
  { id: 'fo4', obra_id: 'ob-ccsm', path: null, data_foto: '2026-11-20T11:00:00', planilha_item_id: 'p-c11', rdo_id: null, medicao_id: 'med-c2', fvs_registro_id: null, local: 'Divisa leste', legenda: 'Tapume ampliado (aditivo 1)', autor_id: 'u-ricardo' },
  { id: 'fo-l1', obra_id: 'ob-lajeado', path: null, data_foto: '2026-12-15T13:00:00', planilha_item_id: 'p-la1', rdo_id: 'rdo-l1', medicao_id: null, fvs_registro_id: null, local: 'Trecho 2, estaca 40', legenda: 'Vala alagada', autor_id: 'u-bruno' },
]

export const fvs_modelos = [
  { id: 'fm1', nome: 'Estrutura metálica — soldas e fixação', base_servico_id: 's-estrutura', ativo: true },
  { id: 'fm2', nome: 'Tapume', base_servico_id: 's-tapume', ativo: true },
]

export const fvs_modelo_itens = [
  { id: 'fmi1', modelo_id: 'fm1', ordem: 1, descricao: 'Prumo e alinhamento dos montantes', criterio_aceitacao: 'Desvio ≤ 3 mm por metro' },
  { id: 'fmi2', modelo_id: 'fm1', ordem: 2, descricao: 'Cordões de solda contínuos e sem porosidade', criterio_aceitacao: 'Inspeção visual sem defeitos' },
  { id: 'fmi3', modelo_id: 'fm1', ordem: 3, descricao: 'Fixação dos chumbadores', criterio_aceitacao: 'Torque conforme projeto' },
  { id: 'fmi4', modelo_id: 'fm1', ordem: 4, descricao: 'Fundo anticorrosivo aplicado', criterio_aceitacao: 'Cobertura total, sem falhas' },
  { id: 'fmi5', modelo_id: 'fm2', ordem: 1, descricao: 'Altura mínima de 2,20 m', criterio_aceitacao: 'Medida em 3 pontos' },
  { id: 'fmi6', modelo_id: 'fm2', ordem: 2, descricao: 'Pontaletes a cada 1,20 m', criterio_aceitacao: 'Espaçamento conferido' },
  { id: 'fmi7', modelo_id: 'fm2', ordem: 3, descricao: 'Pintura uniforme', criterio_aceitacao: 'Sem falhas visíveis' },
]

export const fvs_registros = [
  { id: 'fvs1', obra_id: 'ob-ccsm', planilha_item_id: 'p-c24', modelo_id: 'fm1', local: 'Fachada sul — trecho A', data: '2026-12-15', inspetor_id: 'u-ana', situacao: 'Aprovada com ressalva' },
  { id: 'fvs2', obra_id: 'ob-ccsm', planilha_item_id: 'p-c11', modelo_id: 'fm2', local: 'Divisa leste', data: '2026-11-21', inspetor_id: 'u-ricardo', situacao: 'Aprovada' },
]

export const fvs_respostas = [
  { id: 'fr1', registro_id: 'fvs1', modelo_item_id: 'fmi1', resultado: 'Conforme', observacao: null },
  { id: 'fr2', registro_id: 'fvs1', modelo_item_id: 'fmi2', resultado: 'Não conforme', observacao: 'Dois cordões com porosidade; refazer.' },
  { id: 'fr3', registro_id: 'fvs1', modelo_item_id: 'fmi3', resultado: 'Conforme', observacao: null },
  { id: 'fr4', registro_id: 'fvs1', modelo_item_id: 'fmi4', resultado: 'Não se aplica', observacao: 'Pintura ainda não feita.' },
  { id: 'fr5', registro_id: 'fvs2', modelo_item_id: 'fmi5', resultado: 'Conforme', observacao: null },
  { id: 'fr6', registro_id: 'fvs2', modelo_item_id: 'fmi6', resultado: 'Conforme', observacao: null },
  { id: 'fr7', registro_id: 'fvs2', modelo_item_id: 'fmi7', resultado: 'Conforme', observacao: null },
]

export const arquivos = [
  { id: 'ar1', obra_id: 'ob-ccsm', pasta: 'Projetos', nome: 'ARQ-CCSM-implantação-R03.pdf', tamanho: 4820000, created_at: '2026-08-05T10:00:00' },
  { id: 'ar2', obra_id: 'ob-ccsm', pasta: 'Projetos', nome: 'EST-CCSM-grade-metálica-R01.pdf', tamanho: 2210000, created_at: '2026-09-12T10:00:00' },
  { id: 'ar3', obra_id: 'ob-ccsm', pasta: 'Contrato', nome: 'Contrato-012-SUB-SM-2026.pdf', tamanho: 980000, created_at: '2026-08-01T10:00:00' },
  { id: 'ar4', obra_id: 'ob-ccsm', pasta: 'Medições', nome: 'Boletim-01-CCSM.pdf', tamanho: 640000, created_at: '2026-10-02T10:00:00' },
  { id: 'ar5', obra_id: 'ob-lajeado', pasta: 'Contrato', nome: 'Contrato-031-SIURB-2025.pdf', tamanho: 1500000, created_at: '2025-02-20T10:00:00' },
]
