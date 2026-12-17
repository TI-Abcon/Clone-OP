-- ============================================================
-- Etapa 8: começar vazio. Apaga os dados de exemplo (obras, compras, financeiro, campo,
-- cadastros de pessoas/órgãos/fornecedores e as contas de teste), mantendo as tabelas.
--
-- FICAM (o app não tem tela para criar e precisa deles para funcionar):
--   unidades, plano_contas, empresas, bases_referencia, base_servicos,
--   base_composicao_itens, base_insumo_precos, insumos, fvs_modelos, fvs_modelo_itens.
--
-- TRUNCATE sem CASCADE de propósito: se alguma tabela que fica apontasse para uma que sai,
-- o comando falharia em vez de esvaziar a tabela que fica em silêncio.
-- TRUNCATE não dispara o gatilho de auditoria (é por linha), então a trilha não enche de "apagou".
-- Depois disto, a primeira conta criada no app nasce Diretoria (gatilho handle_new_user).
-- ============================================================
begin;

truncate table
  public.aditivo_itens, public.aditivos, public.alcadas_aprovacao, public.apropriacoes,
  public.aprovacoes, public.arquivos, public.auditoria, public.contas_bancarias,
  public.contrato_itens, public.contratos, public.cotacao_fornecedores, public.cotacao_itens,
  public.cotacao_precos, public.cotacoes, public.documentos_financeiros, public.fornecedores,
  public.fotos, public.fvs_registros, public.fvs_respostas, public.medicao_contrato_itens,
  public.medicao_itens, public.medicoes, public.medicoes_contrato, public.membros_obra,
  public.movimentos_bancarios, public.nota_itens, public.notas_fiscais, public.obras,
  public.ordem_compra_itens, public.ordens_compra, public.orgaos, public.parcelas,
  public.planilha_item_insumos, public.planilha_itens, public.profiles, public.rdo_apontamentos,
  public.rdo_efetivo, public.rdos, public.recebimentos, public.referencial_contratual,
  public.solicitacao_itens, public.solicitacoes, public.versoes_planilha,
  public.vinculos_fornecedor_insumo;

-- As 7 contas de teste (e só elas).
delete from auth.identities where user_id in (select id from auth.users where email like '%@abcon.exemplo');
delete from auth.users where email like '%@abcon.exemplo';

-- Conferência: deve sair uma linha só, com tudo zero nas que saíram e >0 nas que ficaram.
select
  (select count(*) from auth.users)                       as contas,
  (select count(*) from public.profiles)                  as perfis,
  (select count(*) from public.obras)                     as obras,
  (select count(*) from public.fornecedores)              as fornecedores,
  (select count(*) from public.documentos_financeiros)    as documentos,
  (select count(*) from public.auditoria)                 as auditoria,
  (select count(*) from public.empresas)                  as empresas_ficam,
  (select count(*) from public.unidades)                  as unidades_ficam,
  (select count(*) from public.plano_contas)              as plano_ficam,
  (select count(*) from public.base_servicos)             as servicos_ficam,
  (select count(*) from public.insumos)                   as insumos_ficam;

commit;
