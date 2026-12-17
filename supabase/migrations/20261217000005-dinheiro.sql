-- ============================================================
-- NOTAS FISCAIS, CONCILIAÇÃO E FINANCEIRO (pagar, receber, banco).
-- Financeiro é por empresa (ABCON ou consórcio). O Comprador só enxerga e
-- cria o que nasce de ordem de compra; o Engenheiro da obra só fatura a medição.
-- ============================================================

create table public.notas_fiscais (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id),
  obra_id uuid references public.obras(id),
  chave_acesso text not null unique,
  numero text not null,
  serie text not null,
  emitente_cnpj text not null,
  fornecedor_id uuid references public.fornecedores(id),
  data_emissao date not null,
  valor_total numeric(14,2) not null,
  xml_path text not null,
  origem text not null default 'Upload' check (origem in ('SEFAZ','Upload')),
  situacao text not null default 'Recebida' check (situacao in ('Recebida','Conciliável','Com diferença','Conciliada','Arquivada')),
  ordem_compra_id uuid references public.ordens_compra(id),
  duplicatas jsonb,
  created_at timestamptz not null default now()
);
alter table public.recebimentos add constraint recebimentos_nota_fk foreign key (nota_fiscal_id) references public.notas_fiscais(id);

create table public.nota_itens (
  id uuid primary key default gen_random_uuid(),
  nota_fiscal_id uuid not null references public.notas_fiscais(id) on delete cascade,
  numero_item integer not null,
  codigo_fornecedor text,
  descricao text not null,
  unidade text,
  quantidade numeric(18,6) not null,
  preco_unitario numeric(14,4) not null,
  valor numeric(14,2) not null,
  ordem_compra_item_id uuid references public.ordem_compra_itens(id),
  insumo_id uuid references public.insumos(id),
  situacao_casamento text not null default 'Sem par' check (situacao_casamento in ('Casado','Diferença de quantidade','Diferença de preço','Sem par'))
);

create table public.vinculos_fornecedor_insumo (
  id uuid primary key default gen_random_uuid(),
  fornecedor_id uuid not null references public.fornecedores(id),
  codigo_fornecedor text not null,
  descricao_fornecedor text,
  insumo_id uuid not null references public.insumos(id),
  fator_conversao numeric(18,6) not null default 1,
  confirmado_por uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  unique (fornecedor_id, codigo_fornecedor)
);

create table public.medicoes (
  id uuid primary key default gen_random_uuid(),
  obra_id uuid not null references public.obras(id),
  numero integer not null,
  periodo_inicio date not null,
  periodo_fim date not null,
  situacao text not null default 'Em elaboração' check (situacao in ('Em elaboração','Enviada','Aprovada','Faturada')),
  valor_total numeric(14,2),
  created_at timestamptz not null default now(),
  unique (obra_id, numero)
);

create table public.documentos_financeiros (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id),
  obra_id uuid references public.obras(id),
  natureza text not null check (natureza in ('A pagar','A receber')),
  tipo text not null check (tipo in ('Nota fiscal','Boleto','Recibo','Folha','Imposto','Medição','Outro')),
  numero text,
  fornecedor_id uuid references public.fornecedores(id),
  orgao_id uuid references public.orgaos(id),
  ordem_compra_id uuid references public.ordens_compra(id),
  contrato_id uuid references public.contratos(id),
  nota_fiscal_id uuid references public.notas_fiscais(id),
  medicao_id uuid references public.medicoes(id),
  descricao text not null,
  valor_total numeric(14,2) not null,
  retencoes jsonb,
  plano_conta_id uuid not null references public.plano_contas(id),
  situacao text not null check (situacao in ('Prevista','Em aprovação','A pagar','A receber','Programada','Paga','Recebida','Cancelada')),
  created_by uuid references public.profiles(id) default auth.uid(),
  created_at timestamptz not null default now()
);
create index documentos_empresa on public.documentos_financeiros (empresa_id);

create table public.parcelas (
  id uuid primary key default gen_random_uuid(),
  documento_id uuid not null references public.documentos_financeiros(id) on delete cascade,
  numero integer not null,
  vencimento date not null,
  valor numeric(14,2) not null,
  situacao text not null default 'Aberta' check (situacao in ('Aberta','Programada','Paga','Recebida','Cancelada')),
  conta_bancaria_id uuid references public.contas_bancarias(id),
  data_programada date,
  data_pagamento date,
  valor_pago numeric(14,2),
  comprovante_path text,
  baixado_por uuid references public.profiles(id)
);
create index parcelas_documento on public.parcelas (documento_id);

create table public.apropriacoes (
  id uuid primary key default gen_random_uuid(),
  documento_id uuid not null references public.documentos_financeiros(id) on delete cascade,
  obra_id uuid not null references public.obras(id),
  planilha_item_id uuid references public.planilha_itens(id),
  insumo_id uuid references public.insumos(id),
  percentual numeric(7,4),
  valor numeric(14,2)
);
create index apropriacoes_documento on public.apropriacoes (documento_id);

create table public.movimentos_bancarios (
  id uuid primary key default gen_random_uuid(),
  conta_bancaria_id uuid not null references public.contas_bancarias(id),
  data date not null,
  descricao text not null,
  valor numeric(14,2) not null,
  origem text not null default 'Manual' check (origem in ('OFX','Manual')),
  parcela_id uuid references public.parcelas(id),
  conciliado boolean not null default false
);

-- ── notas: Diretoria, Comprador e Financeiro veem; Diretoria e Comprador conciliam ──
alter table public.notas_fiscais enable row level security;
create policy notas_select on public.notas_fiscais for select to authenticated using ((select public.eh(array['Diretoria','Comprador','Financeiro'])));
create policy notas_insert on public.notas_fiscais for insert to authenticated with check ((select public.eh(array['Diretoria','Comprador'])));
create policy notas_update on public.notas_fiscais for update to authenticated using ((select public.eh(array['Diretoria','Comprador'])));
grant select, insert, update on public.notas_fiscais to authenticated;
grant select, insert, update, delete on public.notas_fiscais to service_role;

alter table public.nota_itens enable row level security;
create policy ni_select on public.nota_itens for select to authenticated using ((select public.eh(array['Diretoria','Comprador','Financeiro'])));
create policy ni_insert on public.nota_itens for insert to authenticated with check ((select public.eh(array['Diretoria','Comprador'])));
create policy ni_update on public.nota_itens for update to authenticated using ((select public.eh(array['Diretoria','Comprador'])));
grant select, insert, update on public.nota_itens to authenticated;
grant select, insert, update, delete on public.nota_itens to service_role;

alter table public.vinculos_fornecedor_insumo enable row level security;
create policy vf_select on public.vinculos_fornecedor_insumo for select to authenticated using ((select public.eh(array['Diretoria','Comprador','Financeiro'])));
create policy vf_insert on public.vinculos_fornecedor_insumo for insert to authenticated with check ((select public.eh(array['Diretoria','Comprador'])));
grant select, insert on public.vinculos_fornecedor_insumo to authenticated;
grant select, insert, update, delete on public.vinculos_fornecedor_insumo to service_role;

-- ── documentos financeiros ──
-- Quem mexe em cada documento: Diretoria e Financeiro em todos; Comprador nos nascidos de OC;
-- Engenheiro da obra só cria a conta a receber da medição que ele fatura.
create or replace function public.mexe_documento(p_doc public.documentos_financeiros)
returns boolean language sql stable security definer set search_path = public as $$
  select public.eh(array['Diretoria','Financeiro'])
      or (public.eh(array['Comprador']) and p_doc.ordem_compra_id is not null and p_doc.natureza = 'A pagar')
$$;
revoke all on function public.mexe_documento(public.documentos_financeiros) from public, anon;
grant execute on function public.mexe_documento(public.documentos_financeiros) to authenticated;

alter table public.documentos_financeiros enable row level security;
create policy docs_select on public.documentos_financeiros for select to authenticated
  using (public.mexe_documento(documentos_financeiros));
create policy docs_insert on public.documentos_financeiros for insert to authenticated
  with check (public.mexe_documento(documentos_financeiros)
    or (natureza = 'A receber' and medicao_id is not null and obra_id is not null and public.edita_obra(obra_id)));
create policy docs_update on public.documentos_financeiros for update to authenticated
  using (public.mexe_documento(documentos_financeiros));
grant select, insert, update on public.documentos_financeiros to authenticated;
grant select, insert, update, delete on public.documentos_financeiros to service_role;

-- Parcelas e apropriações seguem o documento. A parcela da medição faturada pelo Engenheiro
-- entra junto com o documento (ele não lê o documento, então a regra olha a medição).
create or replace function public.mexe_parcelas_de(p_documento uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.documentos_financeiros d where d.id = p_documento
      and (public.mexe_documento(d)
           or (d.natureza = 'A receber' and d.medicao_id is not null and d.obra_id is not null and public.edita_obra(d.obra_id)
               and d.created_by = (select auth.uid()) and d.created_at > now() - interval '10 minutes')))
$$;
revoke all on function public.mexe_parcelas_de(uuid) from public, anon;
grant execute on function public.mexe_parcelas_de(uuid) to authenticated;

alter table public.parcelas enable row level security;
create policy parcelas_select on public.parcelas for select to authenticated
  using (exists (select 1 from public.documentos_financeiros d where d.id = documento_id));
create policy parcelas_insert on public.parcelas for insert to authenticated with check (public.mexe_parcelas_de(documento_id));
create policy parcelas_update on public.parcelas for update to authenticated using (public.mexe_parcelas_de(documento_id));
create policy parcelas_delete on public.parcelas for delete to authenticated
  using (situacao = 'Aberta' and public.mexe_parcelas_de(documento_id));
grant select, insert, update, delete on public.parcelas to authenticated;
grant select, insert, update, delete on public.parcelas to service_role;

alter table public.apropriacoes enable row level security;
create policy apropriacoes_select on public.apropriacoes for select to authenticated
  using (exists (select 1 from public.documentos_financeiros d where d.id = documento_id));
create policy apropriacoes_insert on public.apropriacoes for insert to authenticated with check (public.mexe_parcelas_de(documento_id));
grant select, insert on public.apropriacoes to authenticated;
grant select, insert, update, delete on public.apropriacoes to service_role;

alter table public.movimentos_bancarios enable row level security;
create policy mov_select on public.movimentos_bancarios for select to authenticated using ((select public.eh(array['Diretoria','Financeiro'])));
create policy mov_insert on public.movimentos_bancarios for insert to authenticated with check ((select public.eh(array['Diretoria','Financeiro'])));
create policy mov_update on public.movimentos_bancarios for update to authenticated using ((select public.eh(array['Diretoria','Financeiro'])));
grant select, insert, update on public.movimentos_bancarios to authenticated;
grant select, insert, update, delete on public.movimentos_bancarios to service_role;
