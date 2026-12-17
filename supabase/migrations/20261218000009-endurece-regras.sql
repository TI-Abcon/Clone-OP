-- ============================================================
-- Fecha as brechas achadas na revisão de código (antes do primeiro envio com banco).
-- Ideia geral: o que decide dinheiro ou aprovação passa a ser garantido pelo banco,
-- não só pela camada de dados do app (que qualquer um contorna chamando a API direto).
-- ============================================================

-- ── 1. Item do contrato: nem a quantidade, nem a origem mudam ──
-- (antes dava para trocar origem para 'Aditivo' num update e a quantidade no seguinte)
create or replace function public.trava_quantidade_contratual()
returns trigger language plpgsql set search_path = public as $$
begin
  if old.origem = 'Contrato' and (new.quantidade_contratual is distinct from old.quantidade_contratual
                                  or new.origem is distinct from old.origem) then
    raise exception 'A quantidade contratual não muda: use um aditivo.' using errcode = '23514';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

-- ── 2. Quantidade ajustada só de obra que a pessoa vê ──
create or replace function public.quantidade_ajustada(p_item uuid)
returns numeric language sql stable security definer set search_path = public as $$
  select case
    when not exists (select 1 from public.planilha_itens pi where pi.id = p_item and public.pode_ver_obra(pi.obra_id)) then null
    when exists (select 1 from public.aditivo_itens ai join public.aditivos a on a.id = ai.aditivo_id
                 where ai.planilha_item_id = p_item and a.situacao = 'Assinado' and ai.tipo = 'Supressão') then 0
    else greatest(0, coalesce((select quantidade_contratual from public.planilha_itens where id = p_item), 0)
      + coalesce((select sum(case when ai.tipo in ('Adição','Extensão') then ai.quantidade when ai.tipo = 'Redução' then -ai.quantidade else 0 end)
                  from public.aditivo_itens ai join public.aditivos a on a.id = ai.aditivo_id
                  where ai.planilha_item_id = p_item and a.situacao = 'Assinado'), 0))
  end
$$;

-- ── 3. Alçadas têm valor em R$: só quem pode ver valores lê ──
drop policy alcadas_select on public.alcadas_aprovacao;
create policy alcadas_select on public.alcadas_aprovacao for select to authenticated
  using ((select public.liberado()) and (select public.pode_ver_valores()));

-- ── 4. Aprovações: quem criou vem do documento, aprovador é Diretoria, e a linha não muda de dono ──
create or replace function public.criador_do_documento(p_tipo text, p_doc uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select case p_tipo
    when 'Ordem de compra' then (select created_by from public.ordens_compra where id = p_doc)
    when 'Contrato' then (select created_by from public.contratos where id = p_doc)
    when 'Solicitação fora do orçado' then (select solicitante_id from public.solicitacoes where id = p_doc)
    when 'Documento a pagar' then (select created_by from public.documentos_financeiros where id = p_doc)
  end
$$;
revoke all on function public.criador_do_documento(text, uuid) from public, anon, authenticated;

create or replace function public.trava_aprovacao()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select auth.uid()) is null then return new; end if;  -- painel / service_role
  if tg_op = 'INSERT' then
    new.criador_id := public.criador_do_documento(new.tipo_documento, new.documento_id);
    if new.criador_id is null then
      raise exception 'Aprovação sem documento de origem.' using errcode = '23514';
    end if;
    if not exists (select 1 from public.profiles p where p.id = new.aprovador_id and p.role = 'Diretoria' and p.ativo) then
      raise exception 'Quem aprova é sempre alguém da Diretoria.' using errcode = '23514';
    end if;
    return new;
  end if;
  -- UPDATE: só a resposta muda; quem aprova, quem criou, nível, valor e documento ficam.
  if row(new.aprovador_id, new.criador_id, new.nivel, new.obrigatorio, new.valor, new.documento_id,
         new.tipo_documento, new.obra_id, new.empresa_id)
     is distinct from row(old.aprovador_id, old.criador_id, old.nivel, old.obrigatorio, old.valor, old.documento_id,
         old.tipo_documento, old.obra_id, old.empresa_id) then
    raise exception 'Só a resposta da aprovação pode mudar.' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.trava_aprovacao() from public, anon, authenticated;
create trigger aprovacoes_trava before insert or update on public.aprovacoes
  for each row execute function public.trava_aprovacao();

-- Quando a última aprovação obrigatória sai (ou alguém reprova), a situação do documento muda
-- na MESMA transação: não existe mais "tudo aprovado e a ordem parada em aprovação".
create or replace function public.fecha_documento_aprovado()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_resultado text;
  v_ok boolean;
begin
  if new.situacao = old.situacao then return new; end if;
  select case
           when bool_or(a.situacao = 'Reprovado') then 'Reprovado'
           when count(*) filter (where a.obrigatorio) > 0
                and bool_and(a.situacao = 'Aprovado') filter (where a.obrigatorio) then 'Aprovado'
           else 'Pendente' end
    into v_resultado
    from public.aprovacoes a
   where a.tipo_documento = new.tipo_documento and a.documento_id = new.documento_id;
  if v_resultado = 'Pendente' then return new; end if;
  v_ok := v_resultado = 'Aprovado';
  if new.tipo_documento = 'Ordem de compra' then
    update public.ordens_compra set situacao = case when v_ok then 'Aprovada' else 'Não aprovada' end
     where id = new.documento_id and situacao = 'Em aprovação';
  elsif new.tipo_documento = 'Contrato' then
    update public.contratos set situacao = case when v_ok then 'Ativo' else 'Não aprovado' end
     where id = new.documento_id and situacao = 'Em aprovação';
  elsif new.tipo_documento = 'Solicitação fora do orçado' then
    update public.solicitacoes set situacao = case when v_ok then 'Aberta' else 'Não aprovada' end
     where id = new.documento_id and situacao = 'Em aprovação';
  end if;
  return new;
end;
$$;
revoke all on function public.fecha_documento_aprovado() from public, anon, authenticated;
create trigger aprovacoes_fecha_documento after update on public.aprovacoes
  for each row execute function public.fecha_documento_aprovado();

-- Ordem só vira Aprovada com todas as aprovações obrigatórias dadas — nem a Diretoria pula.
create or replace function public.trava_ordem()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select auth.uid()) is null then return new; end if;
  if new.situacao = 'Aprovada' and old.situacao is distinct from 'Aprovada' and (
       not exists (select 1 from public.aprovacoes a where a.tipo_documento = 'Ordem de compra' and a.documento_id = new.id and a.obrigatorio)
       or exists (select 1 from public.aprovacoes a where a.tipo_documento = 'Ordem de compra' and a.documento_id = new.id
                    and a.obrigatorio and a.situacao <> 'Aprovado')) then
    raise exception 'A ordem só é aprovada com todas as aprovações obrigatórias.' using errcode = '42501';
  end if;
  if public.eh(array['Diretoria']) then return new; end if;
  if new.situacao is distinct from old.situacao and new.situacao in ('Aprovada','Não aprovada')
     and not exists (select 1 from public.aprovacoes a where a.tipo_documento = 'Ordem de compra' and a.documento_id = new.id and a.situacao <> 'Pendente') then
    raise exception 'Aprovar ou reprovar a ordem é da aprovação.' using errcode = '42501';
  end if;
  if not public.eh(array['Comprador']) and (row(new.valor_total, new.fornecedor_id, new.frete, new.condicao_pagamento, new.obra_id, new.empresa_id)
      is distinct from row(old.valor_total, old.fornecedor_id, old.frete, old.condicao_pagamento, old.obra_id, old.empresa_id)
      or new.situacao not in ('Recebida parcialmente','Recebida', old.situacao)) then
    raise exception 'Seu perfil só registra o recebimento da ordem.' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- ── 5. Medições não andam para trás ──
-- Boletim da obra: Em elaboração → Enviada → Aprovada → Faturada. Faturada só com a conta a receber criada.
create or replace function public.trava_medicao()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select auth.uid()) is null then return new; end if;
  if old.situacao <> 'Em elaboração' and row(new.obra_id, new.numero, new.periodo_inicio, new.periodo_fim, new.valor_total)
       is distinct from row(old.obra_id, old.numero, old.periodo_inicio, old.periodo_fim, old.valor_total) then
    raise exception 'Boletim enviado não muda mais.' using errcode = '42501';
  end if;
  if new.situacao is distinct from old.situacao and (old.situacao, new.situacao) not in
       (('Em elaboração','Enviada'), ('Enviada','Aprovada'), ('Aprovada','Faturada')) then
    raise exception 'O boletim não volta de situação.' using errcode = '42501';
  end if;
  if new.situacao = 'Faturada' and old.situacao <> 'Faturada'
     and not exists (select 1 from public.documentos_financeiros d where d.medicao_id = new.id) then
    raise exception 'Faturar é gerar a conta a receber.' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.trava_medicao() from public, anon, authenticated;
create trigger medicoes_trava before update on public.medicoes for each row execute function public.trava_medicao();

drop policy medicoes_update on public.medicoes;
create policy medicoes_update on public.medicoes for update to authenticated
  using (public.edita_obra(obra_id)) with check (public.edita_obra(obra_id));

-- Medição de empreiteiro: o Engenheiro mexe só enquanto está em elaboração; aprovar é da Diretoria.
drop policy mc_update on public.medicoes_contrato;
create policy mc_update on public.medicoes_contrato for update to authenticated
  using ((public.edita_obra(obra_id) and situacao = 'Em elaboração') or (select public.eh(array['Diretoria'])))
  with check (situacao = 'Em elaboração' or (select public.eh(array['Diretoria'])));

-- ── 6. Gerar dinheiro é uma operação só (tudo ou nada) ──
-- Faturar boletim: conta a receber + parcela + boletim Faturado, na mesma transação.
-- O valor bruto é somado aqui, não vem do navegador. Retenções vêm em R$ ({"ISS": 123.45, ...}).
create or replace function public.faturar_medicao(p_medicao uuid, p_retencoes jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  m public.medicoes;
  o public.obras;
  v_bruto numeric(14,2);
  v_ret numeric(14,2) := 0;
  v_k text;
  v_doc uuid := gen_random_uuid();
begin
  select * into m from public.medicoes where id = p_medicao for update;
  if not found or not public.pode_ver_obra(m.obra_id) then
    raise exception 'Boletim fora do seu acesso.' using errcode = '42501';
  end if;
  if not (public.eh(array['Diretoria','Financeiro']) or (public.eh(array['Engenheiro']) and public.membro(m.obra_id))) then
    raise exception 'Seu perfil não fatura boletim.' using errcode = '42501';
  end if;
  if m.situacao <> 'Aprovada' then
    raise exception 'Só boletim Aprovado gera conta a receber.' using errcode = '23514';
  end if;
  select * into o from public.obras where id = m.obra_id;
  select coalesce(sum(valor), 0) into v_bruto from public.medicao_itens where medicao_id = m.id;
  for v_k in select jsonb_object_keys(coalesce(p_retencoes, '{}'::jsonb)) loop
    if v_k not in ('ISS','INSS','Caução') or (p_retencoes->>v_k)::numeric < 0 then
      raise exception 'Retenção inválida: %', v_k using errcode = '23514';
    end if;
    v_ret := v_ret + (p_retencoes->>v_k)::numeric;
  end loop;
  if v_bruto <= 0 or v_ret >= v_bruto then
    raise exception 'Valor do boletim ou das retenções inválido.' using errcode = '23514';
  end if;
  insert into public.documentos_financeiros (id, empresa_id, obra_id, natureza, tipo, numero, orgao_id, medicao_id,
      descricao, valor_total, retencoes, plano_conta_id, situacao, created_by)
    values (v_doc, o.empresa_id, o.id, 'A receber', 'Medição', m.numero::text, o.orgao_id, m.id,
      'Medição nº ' || m.numero || ' — ' || coalesce(o.nome_curto, o.nome), v_bruto,
      nullif(coalesce(p_retencoes, '{}'::jsonb), '{}'::jsonb),
      (select id from public.plano_contas where codigo = '1.1'), 'A receber', (select auth.uid()));
  insert into public.parcelas (documento_id, numero, vencimento, valor, situacao)
    values (v_doc, 1, current_date + 30, v_bruto - v_ret, 'Aberta');
  update public.medicoes set situacao = 'Faturada' where id = m.id;
  return v_doc;
end;
$$;
revoke all on function public.faturar_medicao(uuid, jsonb) from public, anon;
grant execute on function public.faturar_medicao(uuid, jsonb) to authenticated;

-- Aprovar medição de empreiteiro: documento a pagar + parcela + apropriação + medição Aprovada, juntos.
create or replace function public.aprovar_medicao_contrato(p_medicao uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  m public.medicoes_contrato;
  c public.contratos;
  v_doc uuid := gen_random_uuid();
begin
  if not public.eh(array['Diretoria']) then
    raise exception 'Só a Diretoria aprova medição de empreiteiro.' using errcode = '42501';
  end if;
  select * into m from public.medicoes_contrato where id = p_medicao for update;
  if not found then raise exception 'Medição não encontrada.' using errcode = '42501'; end if;
  if m.situacao <> 'Em elaboração' then
    raise exception 'Esta medição já foi aprovada.' using errcode = '23514';
  end if;
  select * into c from public.contratos where id = m.contrato_id;
  insert into public.documentos_financeiros (id, empresa_id, obra_id, natureza, tipo, numero, fornecedor_id, contrato_id,
      descricao, valor_total, retencoes, plano_conta_id, situacao, created_by)
    values (v_doc, c.empresa_id, c.obra_id, 'A pagar', 'Recibo', 'MC' || m.numero, c.fornecedor_id, c.id,
      'Medição ' || m.numero || ' — contrato ' || c.numero, m.valor,
      case when coalesce(m.retencao, 0) > 0 then jsonb_build_object('Caução', m.retencao) end,
      (select id from public.plano_contas where codigo = '2.3'), 'A pagar', (select auth.uid()));
  insert into public.parcelas (documento_id, numero, vencimento, valor, situacao)
    values (v_doc, 1, current_date + 10, m.valor - coalesce(m.retencao, 0), 'Aberta');
  insert into public.apropriacoes (documento_id, obra_id, planilha_item_id, insumo_id, valor)
    select v_doc, c.obra_id, ci.planilha_item_id, null, mci.valor
      from public.medicao_contrato_itens mci join public.contrato_itens ci on ci.id = mci.contrato_item_id
     where mci.medicao_contrato_id = m.id;
  update public.medicoes_contrato set situacao = 'Aprovada' where id = m.id;
  return v_doc;
end;
$$;
revoke all on function public.aprovar_medicao_contrato(uuid) from public, anon;
grant execute on function public.aprovar_medicao_contrato(uuid) to authenticated;

-- Com o faturamento numa função só, o Engenheiro não cria mais documento direto,
-- e some a janela de "10 minutos" que existia só para ele lançar a parcela depois.
drop policy docs_insert on public.documentos_financeiros;
create policy docs_insert on public.documentos_financeiros for insert to authenticated
  with check (public.mexe_documento(documentos_financeiros));

create or replace function public.mexe_parcelas_de(p_documento uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.documentos_financeiros d where d.id = p_documento and public.mexe_documento(d))
$$;
