-- Testes das regras de acesso (RLS), rodados no editor SQL do Supabase.
-- Cada linha simula uma pessoa logada e diz o que o banco devolveu. Não grava nada:
-- toda tentativa de escrita roda dentro de um bloco que é desfeito.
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

select string_agg(teste || '  →  ' || resultado, E'\n') as resultado from (values
  ('1. Status inválido é recusado pelo CHECK',
     pg_temp.como('bruno@abcon.exemplo', $q$update public.obras set situacao = 'Inventada' where codigo = 'CCSM' returning 'gravou'$q$)),
  ('0. Conferência: Bruno (Diretoria) vê a Lajeado e as compras do Consórcio',
     pg_temp.como('bruno@abcon.exemplo', $q$select (select count(*) from public.planilha_itens p join public.obras o on o.id = p.obra_id where o.codigo = 'LAJ') || ' itens; ' || (select count(*) from public.ordens_compra where empresa_id = (select id from public.empresas where tipo = 'Consórcio')) || ' OCs'$q$)),
  ('2. Ricardo (Engenheiro) vê obras do Consórcio?',
     pg_temp.como('ricardo@abcon.exemplo', format('select count(*)::text from public.v_obras where empresa_id = %L', (select id from public.empresas where tipo = 'Consórcio')))),
  ('3. Ricardo vê planilha da Lajeado?',
     pg_temp.como('ricardo@abcon.exemplo', format('select count(*)::text from public.planilha_itens where obra_id = %L', (select id from public.obras where codigo = 'LAJ')))),
  ('4. Ricardo vê planilha da Lajeado pela visão?',
     pg_temp.como('ricardo@abcon.exemplo', format('select count(*)::text from public.v_planilha_itens where obra_id = %L', (select id from public.obras where codigo = 'LAJ')))),
  ('5. Ricardo vê solicitações, OCs ou medições do Consórcio?',
     pg_temp.como('ricardo@abcon.exemplo', format('select ((select count(*) from public.solicitacoes where obra_id = %L) + (select count(*) from public.ordens_compra where empresa_id = %L) + (select count(*) from public.medicoes where obra_id = %1$L))::text', (select id from public.obras where codigo = 'LAJ'), (select id from public.empresas where tipo = 'Consórcio')))),
  ('6. Ricardo vê quantas obras no total (pela visão)?',
     pg_temp.como('ricardo@abcon.exemplo', $q$select count(*)::text from public.v_obras$q$)),
  ('7. Ricardo se promove a Diretoria',
     pg_temp.como('ricardo@abcon.exemplo', $q$update public.profiles set role = 'Diretoria' where email = 'ricardo@abcon.exemplo' returning 'promoveu'$q$)),
  ('8. Ana (Assistente) lê a tabela obras direto',
     pg_temp.como('ana@abcon.exemplo', $q$select count(*)::text from public.obras$q$)),
  ('9. Ana vê obras pela visão, com R$?',
     pg_temp.como('ana@abcon.exemplo', $q$select count(*) || ' obras; valores preenchidos: ' || count(valor_contratado) from public.v_obras$q$)),
  ('10. Ana vê preço na planilha (visão)?',
     pg_temp.como('ana@abcon.exemplo', $q$select count(*) || ' itens; com preço: ' || count(preco_unitario) from public.v_planilha_itens$q$)),
  ('11. Ana lê contas a pagar?',
     pg_temp.como('ana@abcon.exemplo', $q$select count(*)::text from public.documentos_financeiros$q$)),
  ('12. Lucas (Pendente) vê alguma obra?',
     pg_temp.como('lucas@abcon.exemplo', $q$select count(*)::text from public.v_obras$q$)),
  ('13. Mirela (Comprador) mexe em conta bancária?',
     pg_temp.como('mirela@abcon.exemplo', $q$select count(*)::text from public.contas_bancarias$q$)),
  ('14. Paula (Financeiro) aprova uma OC sem ser aprovadora',
     pg_temp.como('paula@abcon.exemplo', $q$update public.aprovacoes set situacao = 'Aprovado' where situacao = 'Pendente' returning 'aprovou'$q$)),
  ('15. Bruno (Diretoria) vê todas as obras',
     pg_temp.como('bruno@abcon.exemplo', $q$select count(*)::text from public.v_obras$q$)),
  ('16. Visitante sem login (anon) lê obras',
     (select case when has_table_privilege('anon', 'public.obras', 'select') then 'PODE' else 'sem acesso' end))
) as t(teste, resultado);
