-- Testes das travas de aprovação, contrato e medição (migration 0009).
-- Roda no editor SQL do Supabase com o banco vazio ou cheio: monta pessoas e uma obra
-- de teste, testa, e DESFAZ TUDO no fim — nada fica gravado. O script é uma transação só
-- e termina com um erro de propósito: o resultado aparece na mensagem e o erro desfaz a montagem.

create or replace function pg_temp.como(p_email text, p_sql text) returns text
language plpgsql as $$
declare r text; v_id uuid;
begin
  select id into v_id from auth.users where email = p_email;
  perform set_config('request.jwt.claims', json_build_object('sub', v_id, 'role', 'authenticated')::text, true);
  begin
    execute 'set local role authenticated';
    execute p_sql into r;
    raise exception 'desfazer' using errcode = 'P0099';
  exception
    when sqlstate 'P0099' then null;
    when others then r := 'RECUSADO: ' || sqlerrm;
  end;
  return coalesce(r, '(nada)');
end;
$$;

-- ── Montagem (como dono do banco, sem travas) ──
insert into auth.users (instance_id, id, aud, role, email, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
select '00000000-0000-0000-0000-000000000000', md5('teste:' || e)::uuid, 'authenticated', 'authenticated', e || '@teste.local', now(), now(), '', '', '', ''
  from unnest(array['d1','d2','eng','assist']) e;
update public.profiles set ativo = true, role = case email when 'd1@teste.local' then 'Diretoria' when 'd2@teste.local' then 'Diretoria'
  when 'eng@teste.local' then 'Engenheiro' else 'Assistente técnico' end
 where email like '%@teste.local';

insert into public.orgaos (id, nome, sigla) values (md5('teste:orgao')::uuid, 'Órgão de teste', 'TST');
insert into public.fornecedores (id, razao_social, cnpj_cpf) values (md5('teste:forn')::uuid, 'Fornecedor de teste', '99999999000199');
insert into public.obras (id, empresa_id, orgao_id, codigo, nome, nome_curto, situacao)
  values (md5('teste:obra')::uuid, (select id from public.empresas order by nome_curto limit 1), md5('teste:orgao')::uuid, 'TST', 'Obra de teste', 'Teste', 'Em andamento');
insert into public.membros_obra (obra_id, profile_id, funcao) values
  (md5('teste:obra')::uuid, md5('teste:eng')::uuid, 'Engenheiro responsável'),
  (md5('teste:obra')::uuid, md5('teste:assist')::uuid, 'Assistente técnico');
insert into public.planilha_itens (id, obra_id, tipo, numero, ordem, descricao, quantidade_contratual, preco_unitario, origem)
  values (md5('teste:item')::uuid, md5('teste:obra')::uuid, 'Item', '1', 1, 'Item de teste', 10, 100, 'Contrato');
insert into public.ordens_compra (id, empresa_id, obra_id, numero, fornecedor_id, valor_total, created_by, situacao)
  values (md5('teste:oc')::uuid, (select empresa_id from public.obras where codigo = 'TST'), md5('teste:obra')::uuid, 9999,
          md5('teste:forn')::uuid, 500, md5('teste:d1')::uuid, 'Em aprovação');
-- Nível 1 obrigatório com d2; nível 2 opcional com d1 (que criou a ordem).
insert into public.aprovacoes (id, empresa_id, obra_id, tipo_documento, documento_id, valor, motivo, nivel, aprovador_id, criador_id, obrigatorio, situacao)
values
  (md5('teste:ap1')::uuid, (select empresa_id from public.obras where codigo = 'TST'), md5('teste:obra')::uuid, 'Ordem de compra', md5('teste:oc')::uuid, 500, 'Alçada', 1, md5('teste:d2')::uuid, md5('teste:d1')::uuid, true, 'Pendente'),
  (md5('teste:ap2')::uuid, (select empresa_id from public.obras where codigo = 'TST'), md5('teste:obra')::uuid, 'Ordem de compra', md5('teste:oc')::uuid, 500, 'Alçada', 2, md5('teste:d1')::uuid, md5('teste:d1')::uuid, false, 'Pendente');
insert into public.alcadas_aprovacao (empresa_id, tipo_documento, nivel, aprovador_id, valor_minimo)
  values ((select empresa_id from public.obras where codigo = 'TST'), 'Contrato', 4, md5('teste:d1')::uuid, 12345);
insert into public.medicoes (id, obra_id, numero, periodo_inicio, periodo_fim, situacao)
  values (md5('teste:med')::uuid, md5('teste:obra')::uuid, 1, '2026-12-01', '2026-12-31', 'Em elaboração');
insert into public.medicao_itens (medicao_id, obra_id, planilha_item_id, quantidade_medida, preco_unitario)
  values (md5('teste:med')::uuid, md5('teste:obra')::uuid, md5('teste:item')::uuid, 2, 100);
update public.medicoes set situacao = 'Aprovada' where id = md5('teste:med')::uuid;

create or replace function pg_temp.faturar_e_conferir() returns text language plpgsql as $$
declare d uuid;
begin
  d := public.faturar_medicao(md5('teste:med')::uuid, '{"ISS": 10}');
  -- O Engenheiro não lê o financeiro: confere só o boletim; o valor da parcela é conferido no 12b.
  return (select situacao from public.medicoes where id = md5('teste:med')::uuid) || ' / conta criada: ' || (d is not null);
end;
$$;

-- ── Testes ──
create temp table resultados as select teste, resultado from (values
  ('01. Engenheiro troca a origem do item do contrato (esperado: RECUSADO)',
     pg_temp.como('eng@teste.local', $q$update public.planilha_itens set origem = 'Aditivo' where numero = '1' and obra_id = md5('teste:obra')::uuid returning 'mudou'$q$)),
  ('02. Engenheiro muda a quantidade contratual (esperado: RECUSADO)',
     pg_temp.como('eng@teste.local', $q$update public.planilha_itens set quantidade_contratual = 99 where id = md5('teste:item')::uuid returning 'mudou'$q$)),
  ('03. Engenheiro cria aprovação com ele mesmo aprovando (esperado: RECUSADO)',
     pg_temp.como('eng@teste.local', $q$insert into public.aprovacoes (empresa_id, obra_id, tipo_documento, documento_id, valor, motivo, nivel, aprovador_id, criador_id, situacao) select empresa_id, obra_id, tipo_documento, documento_id, valor, motivo, 3, md5('teste:eng')::uuid, null, 'Pendente' from public.aprovacoes where id = md5('teste:ap1')::uuid returning 'criou'$q$)),
  ('04. Aprovação criada com criador vazio: o banco preenche com quem criou a ordem (esperado: d1)',
     pg_temp.como('eng@teste.local', $q$insert into public.aprovacoes (empresa_id, obra_id, tipo_documento, documento_id, valor, motivo, nivel, aprovador_id, criador_id, situacao) select empresa_id, obra_id, tipo_documento, documento_id, valor, motivo, 3, md5('teste:d2')::uuid, null, 'Pendente' from public.aprovacoes where id = md5('teste:ap1')::uuid returning (select email from public.profiles where id = criador_id)$q$)),
  ('05. d1 aprova a própria ordem (esperado: RECUSADO)',
     pg_temp.como('d1@teste.local', $q$update public.aprovacoes set situacao = 'Aprovado', respondido_em = now() where id = md5('teste:ap2')::uuid returning 'aprovou'$q$)),
  ('06. Engenheiro se põe como aprovador e aprova (esperado: RECUSADO)',
     pg_temp.como('eng@teste.local', $q$update public.aprovacoes set aprovador_id = md5('teste:eng')::uuid, situacao = 'Aprovado' where id = md5('teste:ap1')::uuid returning 'aprovou'$q$)),
  ('07. d2 aprova o nível obrigatório: a ordem vira Aprovada sozinha (esperado: Aprovada)',
     pg_temp.como('d2@teste.local', $q$with a as (update public.aprovacoes set situacao = 'Aprovado', respondido_em = now() where id = md5('teste:ap1')::uuid returning 1) select 'ver teste 07b' from a$q$)),
  ('08. Diretoria marca a ordem Aprovada direto, sem aprovação (esperado: RECUSADO)',
     pg_temp.como('d1@teste.local', $q$update public.ordens_compra set situacao = 'Aprovada' where id = md5('teste:oc')::uuid returning 'aprovou'$q$)),
  ('09. Assistente técnico lê as alçadas (valor em R$) (esperado: 0)',
     pg_temp.como('assist@teste.local', $q$select count(*)::text from public.alcadas_aprovacao$q$)),
  ('10. Engenheiro volta boletim Aprovado para Em elaboração (esperado: RECUSADO)',
     pg_temp.como('eng@teste.local', $q$update public.medicoes set situacao = 'Em elaboração' where id = md5('teste:med')::uuid returning 'voltou'$q$)),
  ('11. Engenheiro marca Faturada sem gerar a conta (esperado: RECUSADO)',
     pg_temp.como('eng@teste.local', $q$update public.medicoes set situacao = 'Faturada' where id = md5('teste:med')::uuid returning 'faturou'$q$)),
  ('12. Engenheiro fatura pelo caminho certo, ISS de 10 (esperado: Faturada / conta criada: true)',
     pg_temp.como('eng@teste.local', $q$select pg_temp.faturar_e_conferir()$q$)),
  ('13. Assistente técnico tenta faturar (esperado: RECUSADO)',
     pg_temp.como('assist@teste.local', $q$select public.faturar_medicao(md5('teste:med')::uuid, '{}')::text$q$)),
  ('14. Engenheiro cria conta a receber direto, fora da função (esperado: RECUSADO)',
     pg_temp.como('eng@teste.local', $q$insert into public.documentos_financeiros (empresa_id, obra_id, natureza, tipo, medicao_id, descricao, valor_total, plano_conta_id, situacao) select o.empresa_id, o.id, 'A receber', 'Medição', md5('teste:med')::uuid, 'x', 1, (select id from public.plano_contas where codigo = '1.1'), 'A receber' from public.obras o where o.codigo = 'TST' returning 'criou'$q$)),
  ('15. Engenheiro aprova medição de empreiteiro (esperado: RECUSADO)',
     pg_temp.como('eng@teste.local', $q$select public.aprovar_medicao_contrato(gen_random_uuid())::text$q$)),
  ('16. Engenheiro consulta quantidade ajustada de obra que não é dele (esperado: (nada))',
     pg_temp.como('eng@teste.local', $q$select public.quantidade_ajustada(id)::text from public.planilha_itens where obra_id <> md5('teste:obra')::uuid limit 1$q$))
) t(teste, resultado);

-- 07b: refaz o 07 fora do bloco desfeito, para ler a situação da ordem depois.
select set_config('request.jwt.claims', json_build_object('sub', md5('teste:d2')::uuid, 'role', 'authenticated')::text, true);
update public.aprovacoes set situacao = 'Aprovado', respondido_em = now() where id = md5('teste:ap1')::uuid;
-- 12b: fatura de novo, agora fora do bloco desfeito, e lê a conta como dono do banco.
select set_config('request.jwt.claims', json_build_object('sub', md5('teste:eng')::uuid, 'role', 'authenticated')::text, true);
create temp table faturado as select public.faturar_medicao(md5('teste:med')::uuid, '{"ISS": 10}') as id;
insert into resultados select '12b. Conta gerada pelo faturamento (esperado: bruto 200 / parcela 190 / retenção ISS 10)',
  'bruto ' || d.valor_total || ' / parcela ' || p.valor || ' / retenção ' || d.retencoes::text
  from faturado f join public.documentos_financeiros d on d.id = f.id join public.parcelas p on p.documento_id = d.id;

insert into resultados select '07b. Situação da ordem depois da aprovação obrigatória (esperado: Aprovada)', situacao
  from public.ordens_compra where id = md5('teste:oc')::uuid;

do $$ begin
  raise exception E'RESULTADO DOS TESTES (nada foi gravado)\n%', (select string_agg(teste || '  →  ' || resultado, E'\n' order by teste) from resultados);
end $$;
