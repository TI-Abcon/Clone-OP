-- Importar a planilha contratual do Excel: unidades novas, itens, composições e o valor da obra
-- entram numa transação só (tudo ou nada). Roda como quem chama (security invoker): as políticas
-- de cada tabela continuam valendo — planilha só para quem edita a obra (edita_obra), unidade
-- nova só para a Diretoria, obra só para quem edita a obra.

create or replace function public.importar_planilha(p_obra uuid, p_bdi numeric, p_itens jsonb, p_insumos jsonb, p_unidades jsonb default '[]'::jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_total numeric;
begin
  if not public.edita_obra(p_obra) then
    raise exception 'Você não pode alterar a planilha desta obra.' using errcode = '42501';
  end if;
  -- Uma importação por vez por obra: dois cliques (ou duas abas) não duplicam a planilha.
  perform pg_advisory_xact_lock(hashtext('importar_planilha:' || p_obra::text));
  -- Item contratual nunca é apagado: a planilha entra uma vez só; depois, só por aditivo.
  if exists (select 1 from public.planilha_itens where obra_id = p_obra) then
    raise exception 'Esta obra já tem planilha. Mudanças agora entram por aditivo.' using errcode = 'P0001';
  end if;
  if coalesce(jsonb_array_length(p_itens), 0) = 0 then
    raise exception 'A planilha não tem itens.' using errcode = 'P0001';
  end if;
  if p_bdi is null or p_bdi < 0 or p_bdi > 100 then
    raise exception 'Informe o BDI da obra (de 0 a 100%%).' using errcode = 'P0001';
  end if;

  -- Tudo o que se pendura (etapa-pai, composição) tem que apontar para linhas desta importação:
  -- nunca para itens de outra obra.
  if exists (
    select 1 from jsonb_populate_recordset(null::public.planilha_itens, p_itens) i
    where i.pai_id is not null
      and i.pai_id not in (select x.id from jsonb_populate_recordset(null::public.planilha_itens, p_itens) x where x.tipo <> 'Item')
  ) or exists (
    select 1 from jsonb_populate_recordset(null::public.planilha_item_insumos, coalesce(p_insumos, '[]'::jsonb)) c
    where c.planilha_item_id is null
       or c.planilha_item_id not in (select x.id from jsonb_populate_recordset(null::public.planilha_itens, p_itens) x where x.tipo = 'Item')
  ) then
    raise exception 'A planilha enviada aponta para itens que não fazem parte dela.' using errcode = 'P0001';
  end if;

  insert into public.unidades (id, sigla, descricao)
  select id, sigla, descricao from jsonb_populate_recordset(null::public.unidades, coalesce(p_unidades, '[]'::jsonb));

  insert into public.planilha_itens (id, obra_id, pai_id, tipo, numero, ordem, codigo, fonte, descricao, unidade_id,
    quantidade_contratual, custo_unitario, preco_unitario, bdi, base_servico_id, situacao_composicao, origem)
  select id, p_obra, pai_id, tipo, numero, ordem, codigo, fonte, descricao, unidade_id,
    quantidade_contratual, custo_unitario, preco_unitario, bdi, base_servico_id, situacao_composicao, 'Contrato'
  from jsonb_populate_recordset(null::public.planilha_itens, p_itens);

  insert into public.planilha_item_insumos (id, obra_id, planilha_item_id, insumo_id, coeficiente, quantidade_orcada, preco_unitario_orcado)
  select id, p_obra, planilha_item_id, insumo_id, coeficiente, quantidade_orcada, preco_unitario_orcado
  from jsonb_populate_recordset(null::public.planilha_item_insumos, coalesce(p_insumos, '[]'::jsonb));

  -- Obra cadastrada sem valor ou sem BDI: a planilha completa o que faltou (nunca sobrescreve).
  -- O total é somado aqui, linha a linha arredondada no centavo, como o Excel do órgão.
  select sum(round(quantidade_contratual * preco_unitario, 2)) into v_total
  from public.planilha_itens where obra_id = p_obra and tipo = 'Item';
  update public.obras
     set valor_contratado = case when coalesce(valor_contratado, 0) = 0 then v_total else valor_contratado end,
         bdi_obra = coalesce(bdi_obra, p_bdi)
   where id = p_obra and (coalesce(valor_contratado, 0) = 0 or bdi_obra is null);
end;
$$;

revoke all on function public.importar_planilha(uuid, numeric, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.importar_planilha(uuid, numeric, jsonb, jsonb, jsonb) to authenticated;
