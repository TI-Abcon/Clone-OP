-- ============================================================
-- COMPRAS (solicitação → cotação → ordem de compra → recebimento),
-- CONTRATOS DE EMPREITEIRO E APROVAÇÕES.
-- Situações com o texto idêntico ao de src/lib/compras.js e aprovacoes.js.
-- ============================================================

create table public.solicitacoes (
  id uuid primary key default gen_random_uuid(),
  obra_id uuid not null references public.obras(id),
  numero integer not null,
  descricao text,
  data_necessidade date not null,
  situacao text not null default 'Rascunho' check (situacao in ('Rascunho','Em aprovação','Aberta','Em cotação','Pedido emitido','Recebida','Não aprovada','Cancelada')),
  solicitante_id uuid not null references public.profiles(id),
  origem text not null default 'Tela' check (origem in ('Tela','Assistente')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index solicitacoes_obra on public.solicitacoes (obra_id);

create table public.solicitacao_itens (
  id uuid primary key default gen_random_uuid(),
  solicitacao_id uuid not null references public.solicitacoes(id) on delete cascade,
  obra_id uuid not null references public.obras(id),
  planilha_item_id uuid references public.planilha_itens(id),
  insumo_id uuid not null references public.insumos(id),
  quantidade numeric(18,6) not null check (quantidade > 0),
  orcado boolean not null default true,
  saldo_no_pedido numeric(18,6) not null default 0,
  observacao text,
  situacao text not null default 'Pendente' check (situacao in ('Pendente','Em cotação','Comprado','Rejeitado'))
);
create index solicitacao_itens_obra_insumo on public.solicitacao_itens (obra_id, insumo_id);
create index solicitacao_itens_sol on public.solicitacao_itens (solicitacao_id);

create table public.cotacoes (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id),
  obra_id uuid not null references public.obras(id),
  numero integer not null,
  descricao text,
  data_limite date,
  situacao text not null default 'Nova' check (situacao in ('Nova','Enviada','Respondida parcialmente','Respondida','Pedido parcial','Pedido gerado','Cancelada')),
  comprador_id uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  unique (empresa_id, numero)
);

create table public.cotacao_itens (
  id uuid primary key default gen_random_uuid(),
  cotacao_id uuid not null references public.cotacoes(id) on delete cascade,
  solicitacao_item_id uuid not null references public.solicitacao_itens(id),
  quantidade numeric(18,6) not null
);

create table public.cotacao_fornecedores (
  id uuid primary key default gen_random_uuid(),
  cotacao_id uuid not null references public.cotacoes(id) on delete cascade,
  fornecedor_id uuid not null references public.fornecedores(id),
  condicao_pagamento text,
  prazo_entrega_dias integer,
  frete numeric(14,2) default 0,
  situacao text not null default 'Aguardando' check (situacao in ('Aguardando','Respondida','Recusou')),
  unique (cotacao_id, fornecedor_id)
);

create table public.cotacao_precos (
  id uuid primary key default gen_random_uuid(),
  cotacao_fornecedor_id uuid not null references public.cotacao_fornecedores(id) on delete cascade,
  cotacao_item_id uuid not null references public.cotacao_itens(id) on delete cascade,
  preco_unitario numeric(14,4),
  selecionado boolean not null default false,
  unique (cotacao_fornecedor_id, cotacao_item_id)
);

create table public.ordens_compra (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id),
  obra_id uuid not null references public.obras(id),
  numero integer not null,
  fornecedor_id uuid not null references public.fornecedores(id),
  cotacao_id uuid references public.cotacoes(id),
  valor_total numeric(14,2) not null,
  frete numeric(14,2) default 0,
  condicao_pagamento text,
  data_entrega_prevista date,
  situacao text not null default 'Em aprovação' check (situacao in ('Em aprovação','Aprovada','Enviada','Recebida parcialmente','Recebida','Não aprovada','Cancelada')),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  unique (empresa_id, numero)
);

create table public.ordem_compra_itens (
  id uuid primary key default gen_random_uuid(),
  ordem_compra_id uuid not null references public.ordens_compra(id) on delete cascade,
  obra_id uuid not null references public.obras(id),
  solicitacao_item_id uuid references public.solicitacao_itens(id),
  planilha_item_id uuid references public.planilha_itens(id),
  insumo_id uuid not null references public.insumos(id),
  quantidade numeric(18,6) not null,
  preco_unitario numeric(14,4) not null,
  quantidade_recebida numeric(18,6) not null default 0,
  check (quantidade_recebida <= quantidade)
);
create index oci_obra_insumo on public.ordem_compra_itens (obra_id, insumo_id);

create table public.recebimentos (
  id uuid primary key default gen_random_uuid(),
  ordem_compra_id uuid not null references public.ordens_compra(id),
  nota_fiscal_id uuid,
  data date not null default current_date,
  recebido_por uuid not null references public.profiles(id),
  itens jsonb not null
);

create table public.contratos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id),
  obra_id uuid not null references public.obras(id),
  numero integer not null,
  fornecedor_id uuid not null references public.fornecedores(id),
  objeto text not null,
  valor_total numeric(14,2) not null,
  retencao_percentual numeric(5,2),
  data_inicio date, data_fim date,
  situacao text not null default 'Em aprovação' check (situacao in ('Em aprovação','Ativo','Encerrado','Não aprovado','Cancelado')),
  arquivo_path text,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  unique (empresa_id, numero)
);

create table public.contrato_itens (
  id uuid primary key default gen_random_uuid(),
  contrato_id uuid not null references public.contratos(id) on delete cascade,
  obra_id uuid not null references public.obras(id),
  planilha_item_id uuid not null references public.planilha_itens(id),
  quantidade numeric(18,6) not null,
  preco_unitario numeric(14,4) not null
);

create table public.medicoes_contrato (
  id uuid primary key default gen_random_uuid(),
  contrato_id uuid not null references public.contratos(id),
  obra_id uuid not null references public.obras(id),
  numero integer not null,
  periodo_inicio date, periodo_fim date,
  situacao text not null default 'Em elaboração' check (situacao in ('Em elaboração','Aprovada','Paga')),
  valor numeric(14,2) not null default 0,
  retencao numeric(14,2) not null default 0,
  created_at timestamptz not null default now(),
  unique (contrato_id, numero)
);

create table public.medicao_contrato_itens (
  id uuid primary key default gen_random_uuid(),
  medicao_contrato_id uuid not null references public.medicoes_contrato(id) on delete cascade,
  contrato_item_id uuid not null references public.contrato_itens(id),
  quantidade_medida numeric(18,6) not null,
  valor numeric(14,2) not null
);

create table public.alcadas_aprovacao (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id),
  tipo_documento text not null check (tipo_documento in ('Solicitação fora do orçado','Ordem de compra','Contrato','Documento a pagar')),
  nivel integer not null check (nivel between 1 and 4),
  aprovador_id uuid not null references public.profiles(id),
  valor_minimo numeric(14,2) not null default 0,
  obrigatorio boolean not null default true,
  unique (empresa_id, tipo_documento, nivel)
);

create table public.aprovacoes (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id),
  obra_id uuid not null references public.obras(id),
  tipo_documento text not null check (tipo_documento in ('Solicitação fora do orçado','Ordem de compra','Contrato','Documento a pagar')),
  documento_id uuid not null,
  valor numeric(14,2) not null,
  motivo text not null check (motivo in ('Alçada','Acima do orçado','Insumo não orçado')),
  nivel integer not null,
  aprovador_id uuid not null references public.profiles(id),
  criador_id uuid references public.profiles(id),
  obrigatorio boolean not null default true,
  situacao text not null default 'Pendente' check (situacao in ('Pendente','Aprovado','Reprovado')),
  justificativa text,
  respondido_em timestamptz,
  created_at timestamptz not null default now(),
  check (situacao <> 'Reprovado' or justificativa is not null)
);
create index aprovacoes_documento on public.aprovacoes (documento_id);
create index aprovacoes_aprovador on public.aprovacoes (aprovador_id) where situacao = 'Pendente';

-- ── solicitações ──
alter table public.solicitacoes enable row level security;
create policy solicitacoes_select on public.solicitacoes for select to authenticated using (public.pode_ver_obra(obra_id));
create policy solicitacoes_insert on public.solicitacoes for insert to authenticated
  with check (solicitante_id = (select auth.uid()) and ((select public.eh(array['Diretoria','Comprador'])) or public.edita_obra(obra_id)));
create policy solicitacoes_update on public.solicitacoes for update to authenticated
  using (public.pode_ver_obra(obra_id) and ((select public.eh(array['Diretoria','Comprador'])) or solicitante_id = (select auth.uid()) or public.edita_obra(obra_id)));
-- Apagar de verdade: só a Diretoria, e só rascunho.
create policy solicitacoes_delete on public.solicitacoes for delete to authenticated
  using ((select public.eh(array['Diretoria'])) and situacao = 'Rascunho');
grant select, insert, update, delete on public.solicitacoes to authenticated;
grant select, insert, update, delete on public.solicitacoes to service_role;

alter table public.solicitacao_itens enable row level security;
create policy si_select on public.solicitacao_itens for select to authenticated using (public.pode_ver_obra(obra_id));
create policy si_insert on public.solicitacao_itens for insert to authenticated
  with check ((select public.eh(array['Diretoria','Comprador'])) or public.edita_obra(obra_id));
create policy si_update on public.solicitacao_itens for update to authenticated
  using (public.pode_ver_obra(obra_id) and ((select public.eh(array['Diretoria','Comprador'])) or public.edita_obra(obra_id)));
create policy si_delete on public.solicitacao_itens for delete to authenticated
  using (((select public.eh(array['Diretoria','Comprador'])) or public.edita_obra(obra_id))
         and exists (select 1 from public.solicitacoes s where s.id = solicitacao_id and s.situacao = 'Rascunho'));
grant select, insert, update, delete on public.solicitacao_itens to authenticated;
grant select, insert, update, delete on public.solicitacao_itens to service_role;

-- ── cotações: Diretoria e Comprador fazem; Engenheiro vê as da sua obra ──
alter table public.cotacoes enable row level security;
create policy cotacoes_select on public.cotacoes for select to authenticated
  using ((select public.eh(array['Diretoria','Comprador'])) or (public.eh(array['Engenheiro']) and public.membro(obra_id)));
create policy cotacoes_insert on public.cotacoes for insert to authenticated with check ((select public.eh(array['Diretoria','Comprador'])));
create policy cotacoes_update on public.cotacoes for update to authenticated using ((select public.eh(array['Diretoria','Comprador'])));
grant select, insert, update on public.cotacoes to authenticated;
grant select, insert, update, delete on public.cotacoes to service_role;

alter table public.cotacao_itens enable row level security;
create policy ci_select on public.cotacao_itens for select to authenticated
  using (exists (select 1 from public.cotacoes c where c.id = cotacao_id));
create policy ci_insert on public.cotacao_itens for insert to authenticated with check ((select public.eh(array['Diretoria','Comprador'])));
grant select, insert on public.cotacao_itens to authenticated;
grant select, insert, update, delete on public.cotacao_itens to service_role;

alter table public.cotacao_fornecedores enable row level security;
create policy cf_select on public.cotacao_fornecedores for select to authenticated
  using (exists (select 1 from public.cotacoes c where c.id = cotacao_id));
create policy cf_insert on public.cotacao_fornecedores for insert to authenticated with check ((select public.eh(array['Diretoria','Comprador'])));
create policy cf_update on public.cotacao_fornecedores for update to authenticated using ((select public.eh(array['Diretoria','Comprador'])));
grant select, insert, update on public.cotacao_fornecedores to authenticated;
grant select, insert, update, delete on public.cotacao_fornecedores to service_role;

alter table public.cotacao_precos enable row level security;
create policy cp_select on public.cotacao_precos for select to authenticated
  using (exists (select 1 from public.cotacao_fornecedores f where f.id = cotacao_fornecedor_id));
create policy cp_insert on public.cotacao_precos for insert to authenticated with check ((select public.eh(array['Diretoria','Comprador'])));
create policy cp_update on public.cotacao_precos for update to authenticated using ((select public.eh(array['Diretoria','Comprador'])));
grant select, insert, update on public.cotacao_precos to authenticated;
grant select, insert, update, delete on public.cotacao_precos to service_role;

-- ── ordens de compra ──
alter table public.ordens_compra enable row level security;
create policy oc_select on public.ordens_compra for select to authenticated using (public.ve_compras(obra_id));
create policy oc_insert on public.ordens_compra for insert to authenticated
  with check ((select public.eh(array['Diretoria','Comprador'])) and situacao = 'Em aprovação' and created_by = (select auth.uid()));
-- Engenheiro da obra só registra recebimento (o gatilho abaixo segura o resto).
create policy oc_update on public.ordens_compra for update to authenticated
  using ((select public.eh(array['Diretoria','Comprador'])) or public.edita_obra(obra_id));
grant select, insert, update on public.ordens_compra to authenticated;
grant select, insert, update, delete on public.ordens_compra to service_role;

-- Aprovada / Não aprovada só vêm da aprovação (Diretoria); quem recebe só mexe na situação de recebimento.
create or replace function public.trava_ordem()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select auth.uid()) is null or public.eh(array['Diretoria']) then return new; end if;
  if new.situacao is distinct from old.situacao and new.situacao in ('Aprovada','Não aprovada') then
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
create trigger ordens_trava before update on public.ordens_compra for each row execute function public.trava_ordem();

alter table public.ordem_compra_itens enable row level security;
create policy oci_select on public.ordem_compra_itens for select to authenticated using (public.ve_compras(obra_id));
create policy oci_insert on public.ordem_compra_itens for insert to authenticated with check ((select public.eh(array['Diretoria','Comprador'])));
create policy oci_update on public.ordem_compra_itens for update to authenticated
  using ((select public.eh(array['Diretoria','Comprador'])) or public.edita_obra(obra_id));
grant select, insert, update on public.ordem_compra_itens to authenticated;
grant select, insert, update, delete on public.ordem_compra_itens to service_role;

create or replace function public.trava_item_ordem()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select auth.uid()) is null or public.eh(array['Diretoria','Comprador']) then return new; end if;
  if row(new.quantidade, new.preco_unitario, new.insumo_id, new.planilha_item_id) is distinct from row(old.quantidade, old.preco_unitario, old.insumo_id, old.planilha_item_id) then
    raise exception 'Seu perfil só registra a quantidade recebida.' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger ordem_itens_trava before update on public.ordem_compra_itens for each row execute function public.trava_item_ordem();

alter table public.recebimentos enable row level security;
create policy rec_select on public.recebimentos for select to authenticated
  using (exists (select 1 from public.ordens_compra o where o.id = ordem_compra_id));
create policy rec_insert on public.recebimentos for insert to authenticated
  with check (recebido_por = (select auth.uid()) and exists (select 1 from public.ordens_compra o where o.id = ordem_compra_id
              and ((select public.eh(array['Diretoria','Comprador'])) or public.edita_obra(o.obra_id))));
grant select, insert on public.recebimentos to authenticated;
grant select, insert, update, delete on public.recebimentos to service_role;

-- ── contratos de empreiteiro ──
alter table public.contratos enable row level security;
create policy contratos_select on public.contratos for select to authenticated using (public.ve_compras(obra_id));
create policy contratos_insert on public.contratos for insert to authenticated
  with check ((select public.eh(array['Diretoria','Comprador'])) and situacao = 'Em aprovação' and created_by = (select auth.uid()));
create policy contratos_update on public.contratos for update to authenticated
  using ((select public.eh(array['Diretoria','Comprador'])))
  with check (situacao not in ('Ativo','Não aprovado') or (select public.eh(array['Diretoria'])));
grant select, insert, update on public.contratos to authenticated;
grant select, insert, update, delete on public.contratos to service_role;

alter table public.contrato_itens enable row level security;
create policy cti_select on public.contrato_itens for select to authenticated using (public.ve_compras(obra_id));
create policy cti_insert on public.contrato_itens for insert to authenticated with check ((select public.eh(array['Diretoria','Comprador'])));
grant select, insert on public.contrato_itens to authenticated;
grant select, insert, update, delete on public.contrato_itens to service_role;

-- Medição de empreiteiro: Engenheiro da obra lança; só a Diretoria aprova.
alter table public.medicoes_contrato enable row level security;
create policy mc_select on public.medicoes_contrato for select to authenticated using (public.ve_compras(obra_id));
create policy mc_insert on public.medicoes_contrato for insert to authenticated
  with check (public.edita_obra(obra_id) and situacao = 'Em elaboração');
create policy mc_update on public.medicoes_contrato for update to authenticated
  using (public.edita_obra(obra_id) or (select public.eh(array['Financeiro'])))
  with check (situacao = 'Em elaboração' or (select public.eh(array['Diretoria','Financeiro'])));
grant select, insert, update on public.medicoes_contrato to authenticated;
grant select, insert, update, delete on public.medicoes_contrato to service_role;

alter table public.medicao_contrato_itens enable row level security;
create policy mci_select on public.medicao_contrato_itens for select to authenticated
  using (exists (select 1 from public.medicoes_contrato m where m.id = medicao_contrato_id));
create policy mci_insert on public.medicao_contrato_itens for insert to authenticated
  with check (exists (select 1 from public.medicoes_contrato m where m.id = medicao_contrato_id and m.situacao = 'Em elaboração' and public.edita_obra(m.obra_id)));
grant select, insert on public.medicao_contrato_itens to authenticated;
grant select, insert, update, delete on public.medicao_contrato_itens to service_role;

-- ── alçadas: quem cria documento precisa ler para montar os níveis ──
alter table public.alcadas_aprovacao enable row level security;
create policy alcadas_select on public.alcadas_aprovacao for select to authenticated using ((select public.liberado()));
create policy alcadas_insert on public.alcadas_aprovacao for insert to authenticated with check ((select public.eh(array['Diretoria'])));
create policy alcadas_update on public.alcadas_aprovacao for update to authenticated using ((select public.eh(array['Diretoria'])));
create policy alcadas_delete on public.alcadas_aprovacao for delete to authenticated using ((select public.eh(array['Diretoria'])));
grant select, insert, update, delete on public.alcadas_aprovacao to authenticated;
grant select, insert, update, delete on public.alcadas_aprovacao to service_role;

-- ── aprovações ──
-- Nascem sempre Pendentes. Aprovar: só o aprovador da linha, e nunca o documento que ele criou.
-- Reprovar: o aprovador; a Diretoria (reprovado em outro nível); o Comprador (ordem cancelada);
-- quem criou o documento (cancelou a própria solicitação).
alter table public.aprovacoes enable row level security;
create policy aprovacoes_select on public.aprovacoes for select to authenticated
  using ((select public.pode_ver_valores()) and public.pode_ver_obra(obra_id));
create policy aprovacoes_insert on public.aprovacoes for insert to authenticated
  with check ((select public.liberado()) and situacao = 'Pendente' and respondido_em is null and public.pode_ver_obra(obra_id));
create policy aprovacoes_update on public.aprovacoes for update to authenticated
  using (situacao = 'Pendente' and public.pode_ver_obra(obra_id))
  with check (
    (situacao = 'Aprovado' and aprovador_id = (select auth.uid()) and aprovador_id is distinct from criador_id)
    or (situacao = 'Reprovado' and (aprovador_id = (select auth.uid()) or criador_id = (select auth.uid())
                                    or (select public.eh(array['Diretoria','Comprador'])))));
grant select, insert, update on public.aprovacoes to authenticated;
grant select, insert, update, delete on public.aprovacoes to service_role;
