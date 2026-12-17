-- ============================================================
-- PLANILHA CONTRATUAL, ADITIVOS, REFERENCIAL E ARQUIVOS DA OBRA.
-- Item contratual nunca é apagado nem tem a quantidade original alterada:
-- tudo muda por aditivo assinado (quantidade ajustada é calculada).
-- ============================================================

create table public.planilha_itens (
  id uuid primary key default gen_random_uuid(),
  obra_id uuid not null references public.obras(id),
  pai_id uuid references public.planilha_itens(id),
  tipo text not null check (tipo in ('Etapa','Subetapa','Item')),
  numero text not null,
  ordem numeric(12,4) not null,
  codigo text,
  fonte text,
  descricao text not null,
  unidade_id uuid references public.unidades(id),
  quantidade_contratual numeric(18,6),
  custo_unitario numeric(14,4),
  preco_unitario numeric(14,4),
  bdi numeric(6,2),
  base_servico_id uuid references public.base_servicos(id),
  situacao_composicao text not null default 'Não encontrada' check (situacao_composicao in ('Encontrada na base','Própria','Não encontrada')),
  origem text not null default 'Contrato' check (origem in ('Contrato','Aditivo')),
  aditivo_id uuid,
  classe_abc text check (classe_abc in ('A','B','C')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index planilha_itens_obra on public.planilha_itens (obra_id);

create table public.planilha_item_insumos (
  id uuid primary key default gen_random_uuid(),
  obra_id uuid not null references public.obras(id),
  planilha_item_id uuid not null references public.planilha_itens(id) on delete cascade,
  insumo_id uuid not null references public.insumos(id),
  coeficiente numeric(18,6) not null,
  quantidade_orcada numeric(18,6) not null,
  preco_unitario_orcado numeric(14,4)
);
create index pii_obra_insumo on public.planilha_item_insumos (obra_id, insumo_id);
create index pii_item on public.planilha_item_insumos (planilha_item_id);

create table public.aditivos (
  id uuid primary key default gen_random_uuid(),
  obra_id uuid not null references public.obras(id),
  numero integer not null,
  data_assinatura date,
  situacao text not null default 'Em elaboração' check (situacao in ('Em elaboração','Assinado','Cancelado')),
  prazo_dias_acrescido integer default 0,
  objeto text,
  arquivo_path text,
  created_at timestamptz not null default now(),
  unique (obra_id, numero)
);
alter table public.planilha_itens add constraint planilha_itens_aditivo_fk foreign key (aditivo_id) references public.aditivos(id);

create table public.aditivo_itens (
  id uuid primary key default gen_random_uuid(),
  aditivo_id uuid not null references public.aditivos(id) on delete cascade,
  planilha_item_id uuid not null references public.planilha_itens(id),
  tipo text not null check (tipo in ('Adição','Extensão','Redução','Supressão')),
  quantidade numeric(18,6) not null check (quantidade >= 0),
  preco_unitario numeric(14,4)
);
create index aditivo_itens_item on public.aditivo_itens (planilha_item_id);

create table public.referencial_contratual (
  id uuid primary key default gen_random_uuid(),
  obra_id uuid not null references public.obras(id),
  planilha_item_id uuid not null references public.planilha_itens(id),
  mes date not null,
  percentual numeric(7,4) not null,
  aditivo_id uuid references public.aditivos(id)
);
create unique index referencial_unico on public.referencial_contratual (planilha_item_id, mes, coalesce(aditivo_id, '00000000-0000-0000-0000-000000000000'::uuid));

create table public.versoes_planilha (
  id uuid primary key default gen_random_uuid(),
  obra_id uuid not null references public.obras(id),
  aditivo_id uuid references public.aditivos(id),
  dados jsonb not null,
  created_at timestamptz not null default now()
);

create table public.arquivos (
  id uuid primary key default gen_random_uuid(),
  obra_id uuid not null references public.obras(id),
  pasta text not null,
  nome text not null,
  tamanho bigint,
  path text,
  created_by uuid references public.profiles(id) default auth.uid(),
  created_at timestamptz not null default now()
);

-- Quantidade ajustada (igual a src/lib/planilha.js quantidadeAjustada): contratual + extensões/adições
-- − reduções dos aditivos ASSINADOS; supressão zera.
create or replace function public.quantidade_ajustada(p_item uuid)
returns numeric language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from public.aditivo_itens ai join public.aditivos a on a.id = ai.aditivo_id
                 where ai.planilha_item_id = p_item and a.situacao = 'Assinado' and ai.tipo = 'Supressão') then 0
    else greatest(0, coalesce((select quantidade_contratual from public.planilha_itens where id = p_item), 0)
      + coalesce((select sum(case when ai.tipo in ('Adição','Extensão') then ai.quantidade when ai.tipo = 'Redução' then -ai.quantidade else 0 end)
                  from public.aditivo_itens ai join public.aditivos a on a.id = ai.aditivo_id
                  where ai.planilha_item_id = p_item and a.situacao = 'Assinado'), 0))
  end
$$;
revoke all on function public.quantidade_ajustada(uuid) from public, anon;
grant execute on function public.quantidade_ajustada(uuid) to authenticated;

-- A quantidade contratual do item que veio do contrato nunca muda.
create or replace function public.trava_quantidade_contratual()
returns trigger language plpgsql set search_path = public as $$
begin
  if old.origem = 'Contrato' and new.quantidade_contratual is distinct from old.quantidade_contratual then
    raise exception 'A quantidade contratual não muda: use um aditivo.' using errcode = '23514';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger planilha_trava_quantidade before update on public.planilha_itens for each row execute function public.trava_quantidade_contratual();

-- ── Regras ── (preço em R$: o Assistente técnico lê pelas visões sem valor)
alter table public.planilha_itens enable row level security;
create policy planilha_select on public.planilha_itens for select to authenticated
  using ((select public.pode_ver_valores()) and public.pode_ver_obra(obra_id));
create policy planilha_insert on public.planilha_itens for insert to authenticated with check (public.edita_obra(obra_id));
create policy planilha_update on public.planilha_itens for update to authenticated using (public.edita_obra(obra_id)) with check (public.edita_obra(obra_id));
grant select, insert, update on public.planilha_itens to authenticated;
grant select, insert, update, delete on public.planilha_itens to service_role;

alter table public.planilha_item_insumos enable row level security;
create policy pii_select on public.planilha_item_insumos for select to authenticated
  using ((select public.pode_ver_valores()) and public.pode_ver_obra(obra_id));
create policy pii_insert on public.planilha_item_insumos for insert to authenticated with check (public.edita_obra(obra_id));
create policy pii_update on public.planilha_item_insumos for update to authenticated using (public.edita_obra(obra_id)) with check (public.edita_obra(obra_id));
create policy pii_delete on public.planilha_item_insumos for delete to authenticated using (public.edita_obra(obra_id));
grant select, insert, update, delete on public.planilha_item_insumos to authenticated;
grant select, insert, update, delete on public.planilha_item_insumos to service_role;

-- Assinar aditivo é da Diretoria.
alter table public.aditivos enable row level security;
create policy aditivos_select on public.aditivos for select to authenticated using (public.pode_ver_obra(obra_id));
create policy aditivos_insert on public.aditivos for insert to authenticated
  with check (public.edita_obra(obra_id) and situacao = 'Em elaboração');
create policy aditivos_update on public.aditivos for update to authenticated
  using (public.edita_obra(obra_id) and situacao = 'Em elaboração')
  with check (public.edita_obra(obra_id) and (situacao <> 'Assinado' or (select public.eh(array['Diretoria']))));
grant select, insert, update on public.aditivos to authenticated;
grant select, insert, update, delete on public.aditivos to service_role;

alter table public.aditivo_itens enable row level security;
create policy aditivo_itens_select on public.aditivo_itens for select to authenticated
  using ((select public.pode_ver_valores()) and exists (select 1 from public.aditivos a where a.id = aditivo_id and public.pode_ver_obra(a.obra_id)));
create policy aditivo_itens_insert on public.aditivo_itens for insert to authenticated
  with check (exists (select 1 from public.aditivos a where a.id = aditivo_id and a.situacao = 'Em elaboração' and public.edita_obra(a.obra_id)));
grant select, insert on public.aditivo_itens to authenticated;
grant select, insert, update, delete on public.aditivo_itens to service_role;

alter table public.referencial_contratual enable row level security;
create policy referencial_select on public.referencial_contratual for select to authenticated using (public.pode_ver_obra(obra_id));
create policy referencial_insert on public.referencial_contratual for insert to authenticated with check (public.edita_obra(obra_id));
create policy referencial_delete on public.referencial_contratual for delete to authenticated using (public.edita_obra(obra_id));
grant select, insert, delete on public.referencial_contratual to authenticated;
grant select, insert, update, delete on public.referencial_contratual to service_role;

alter table public.versoes_planilha enable row level security;
create policy versoes_select on public.versoes_planilha for select to authenticated
  using ((select public.pode_ver_valores()) and public.pode_ver_obra(obra_id));
create policy versoes_insert on public.versoes_planilha for insert to authenticated with check (public.edita_obra(obra_id));
grant select, insert on public.versoes_planilha to authenticated;
grant select, insert, update, delete on public.versoes_planilha to service_role;

alter table public.arquivos enable row level security;
create policy arquivos_select on public.arquivos for select to authenticated using (public.pode_ver_obra(obra_id));
create policy arquivos_insert on public.arquivos for insert to authenticated with check (public.campo_obra(obra_id));
grant select, insert on public.arquivos to authenticated;
grant select, insert, update, delete on public.arquivos to service_role;
