-- ============================================================
-- VISÕES SEM R$ E TRILHA DE AUDITORIA.
--
-- O Assistente técnico nunca lê valor em R$, nem por consulta direta: as
-- tabelas com preço (obras, planilha, composição, aditivo, base) ficam
-- fechadas para ele, e a leitura de TODOS passa por estas visões, que
-- devolvem o preço vazio para quem não pode ver valores.
-- As visões rodam com os direitos do dono (pulam a RLS das tabelas), por
-- isso cada uma repete o recorte de obra no próprio WHERE.
-- ============================================================

create view public.v_obras as
  select o.id, o.empresa_id, o.orgao_id, o.codigo, o.nome, o.nome_curto, o.situacao, o.categoria,
         o.numero_contrato, o.processo_administrativo, o.modalidade, o.ata_registro_preco, o.data_base,
         o.regime_desoneracao,
         case when public.pode_ver_valores() then o.bdi_obra end as bdi_obra,
         case when public.pode_ver_valores() then o.bdi_equipamentos end as bdi_equipamentos,
         case when public.pode_ver_valores() then o.valor_contratado end as valor_contratado,
         o.data_inicio, o.prazo_dias, o.data_fim_contratual, o.fiscal_nome, o.responsavel_tecnico, o.art, o.cno,
         o.endereco, o.bairro, o.cidade, o.uf, o.observacao, o.created_at, o.updated_at
    from public.obras o
   where public.pode_ver_obra(o.id);

create view public.v_planilha_itens as
  select p.id, p.obra_id, p.pai_id, p.tipo, p.numero, p.ordem, p.codigo, p.fonte, p.descricao, p.unidade_id,
         p.quantidade_contratual,
         case when public.pode_ver_valores() then p.custo_unitario end as custo_unitario,
         case when public.pode_ver_valores() then p.preco_unitario end as preco_unitario,
         case when public.pode_ver_valores() then p.bdi end as bdi,
         p.base_servico_id, p.situacao_composicao, p.origem, p.aditivo_id, p.classe_abc, p.created_at, p.updated_at
    from public.planilha_itens p
   where public.pode_ver_obra(p.obra_id);

create view public.v_planilha_item_insumos as
  select p.id, p.obra_id, p.planilha_item_id, p.insumo_id, p.coeficiente, p.quantidade_orcada,
         case when public.pode_ver_valores() then p.preco_unitario_orcado end as preco_unitario_orcado
    from public.planilha_item_insumos p
   where public.pode_ver_obra(p.obra_id);

create view public.v_aditivo_itens as
  select ai.id, ai.aditivo_id, ai.planilha_item_id, ai.tipo, ai.quantidade,
         case when public.pode_ver_valores() then ai.preco_unitario end as preco_unitario
    from public.aditivo_itens ai
    join public.aditivos a on a.id = ai.aditivo_id
   where public.pode_ver_obra(a.obra_id);

create view public.v_base_servicos as
  select s.id, s.base_id, s.codigo, s.codigo_antigo, s.grupo, s.subgrupo, s.descricao, s.unidade_id,
         case when public.pode_ver_valores() then s.custo_unitario end as custo_unitario,
         s.criterio_como_mede, s.criterio_o_que_remunera, s.normas, s.detalhe_tecnico_ref, s.created_at
    from public.base_servicos s
   where public.liberado();

revoke all on public.v_obras, public.v_planilha_itens, public.v_planilha_item_insumos, public.v_aditivo_itens, public.v_base_servicos from anon, public;
grant select on public.v_obras, public.v_planilha_itens, public.v_planilha_item_insumos, public.v_aditivo_itens, public.v_base_servicos to authenticated;

-- ── Auditoria: quem, quando, o quê, antes e depois. Gravada por gatilho; só a Diretoria lê. ──
create table public.auditoria (
  id bigint generated always as identity primary key,
  tabela text not null,
  registro_id uuid,
  acao text not null check (acao in ('INSERT','UPDATE','DELETE')),
  antes jsonb,
  depois jsonb,
  autor_id uuid,
  created_at timestamptz not null default now()
);
create index auditoria_registro on public.auditoria (tabela, registro_id);

alter table public.auditoria enable row level security;
create policy auditoria_select on public.auditoria for select to authenticated using ((select public.eh(array['Diretoria'])));
grant select on public.auditoria to authenticated;
grant select, insert on public.auditoria to service_role;

create or replace function public.auditar()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.auditoria (tabela, registro_id, acao, antes, depois, autor_id)
  values (tg_table_name,
          coalesce((case when tg_op = 'DELETE' then old.id else new.id end), null),
          tg_op,
          case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end,
          case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end,
          (select auth.uid()));
  return coalesce(new, old);
end;
$$;

do $$ declare t text; begin
  foreach t in array array['profiles','membros_obra','obras','planilha_itens','planilha_item_insumos','aditivos','aditivo_itens',
                           'solicitacoes','ordens_compra','ordem_compra_itens','contratos','medicoes_contrato','aprovacoes',
                           'alcadas_aprovacao','notas_fiscais','documentos_financeiros','parcelas','medicoes','medicao_itens','rdos'] loop
    execute format('create trigger auditoria_%1$s after insert or update or delete on public.%1$s for each row execute function public.auditar()', t);
  end loop;
end $$;
