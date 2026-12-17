-- ============================================================
-- CAMPO (RDO, fotos, FVS) E MEDIÇÃO AO ÓRGÃO.
-- RDO fechado só a Diretoria reabre. Medição acumulada de um item nunca
-- passa da quantidade ajustada (o banco recusa).
-- ============================================================

create table public.medicao_itens (
  id uuid primary key default gen_random_uuid(),
  medicao_id uuid not null references public.medicoes(id) on delete cascade,
  obra_id uuid not null references public.obras(id),
  planilha_item_id uuid not null references public.planilha_itens(id),
  quantidade_medida numeric(18,6) not null check (quantidade_medida >= 0),
  preco_unitario numeric(14,4),
  valor numeric(14,2) generated always as (round(quantidade_medida * coalesce(preco_unitario, 0), 2)) stored,
  unique (medicao_id, planilha_item_id)
);
create index medicao_itens_item on public.medicao_itens (planilha_item_id);

create table public.rdos (
  id uuid primary key default gen_random_uuid(),
  obra_id uuid not null references public.obras(id),
  data date not null,
  clima_manha text check (clima_manha in ('Bom','Nublado','Chuva fraca','Chuva forte','Impraticável')),
  clima_tarde text check (clima_tarde in ('Bom','Nublado','Chuva fraca','Chuva forte','Impraticável')),
  ocorrencias text,
  situacao text not null default 'Rascunho' check (situacao in ('Rascunho','Preenchido','Fechado')),
  autor_id uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  unique (obra_id, data)
);

create table public.rdo_efetivo (
  id uuid primary key default gen_random_uuid(),
  rdo_id uuid not null references public.rdos(id) on delete cascade,
  obra_id uuid not null references public.obras(id),
  insumo_id uuid not null references public.insumos(id),
  vinculo text not null default 'Próprio' check (vinculo in ('Próprio','Empreiteiro')),
  contrato_id uuid references public.contratos(id),
  quantidade_pessoas numeric(8,2) not null,
  horas numeric(8,2) not null,
  planilha_item_id uuid references public.planilha_itens(id)
);

create table public.rdo_apontamentos (
  id uuid primary key default gen_random_uuid(),
  rdo_id uuid not null references public.rdos(id) on delete cascade,
  obra_id uuid not null references public.obras(id),
  planilha_item_id uuid not null references public.planilha_itens(id),
  quantidade_executada numeric(18,6) not null,
  observacao text
);

create table public.fvs_registros (
  id uuid primary key default gen_random_uuid(),
  obra_id uuid not null references public.obras(id),
  planilha_item_id uuid not null references public.planilha_itens(id),
  modelo_id uuid not null references public.fvs_modelos(id),
  local text,
  data date not null default current_date,
  inspetor_id uuid not null references public.profiles(id),
  situacao text not null check (situacao in ('Aprovada','Reprovada','Aprovada com ressalva'))
);

create table public.fvs_respostas (
  id uuid primary key default gen_random_uuid(),
  registro_id uuid not null references public.fvs_registros(id) on delete cascade,
  modelo_item_id uuid not null references public.fvs_modelo_itens(id),
  resultado text not null check (resultado in ('Conforme','Não conforme','Não se aplica')),
  observacao text
);

create table public.fotos (
  id uuid primary key default gen_random_uuid(),
  obra_id uuid not null references public.obras(id),
  path text,
  data_foto timestamptz not null default now(),
  planilha_item_id uuid references public.planilha_itens(id),
  rdo_id uuid references public.rdos(id),
  medicao_id uuid references public.medicoes(id),
  fvs_registro_id uuid references public.fvs_registros(id),
  local text,
  legenda text,
  autor_id uuid not null references public.profiles(id)
);
create index fotos_obra on public.fotos (obra_id);

-- ── O acumulado medido não passa da quantidade ajustada ──
create or replace function public.trava_medicao_acumulada()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_total numeric; v_ajust numeric; v_num text;
begin
  select coalesce(sum(mi.quantidade_medida), 0) into v_total
    from public.medicao_itens mi where mi.planilha_item_id = new.planilha_item_id and mi.id <> new.id;
  v_ajust := public.quantidade_ajustada(new.planilha_item_id);
  if v_total + new.quantidade_medida > v_ajust + 0.000001 then
    select numero into v_num from public.planilha_itens where id = new.planilha_item_id;
    raise exception 'Passa do saldo do item %: o acumulado não pode passar de %.', v_num, v_ajust using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger medicao_itens_acumulado before insert or update on public.medicao_itens
  for each row execute function public.trava_medicao_acumulada();

-- ── medições: quem vê valor na obra; Diretoria e Engenheiro da obra lançam; Financeiro fatura ──
alter table public.medicoes enable row level security;
create policy medicoes_select on public.medicoes for select to authenticated
  using ((select public.pode_ver_valores()) and public.pode_ver_obra(obra_id));
create policy medicoes_insert on public.medicoes for insert to authenticated
  with check (public.edita_obra(obra_id) and situacao = 'Em elaboração');
create policy medicoes_update on public.medicoes for update to authenticated
  using (public.edita_obra(obra_id) or (select public.eh(array['Financeiro'])));
grant select, insert, update on public.medicoes to authenticated;
grant select, insert, update, delete on public.medicoes to service_role;

alter table public.medicao_itens enable row level security;
create policy mi_select on public.medicao_itens for select to authenticated
  using ((select public.pode_ver_valores()) and public.pode_ver_obra(obra_id));
create policy mi_insert on public.medicao_itens for insert to authenticated
  with check (public.edita_obra(obra_id) and exists (select 1 from public.medicoes m where m.id = medicao_id and m.situacao = 'Em elaboração'));
create policy mi_update on public.medicao_itens for update to authenticated
  using (public.edita_obra(obra_id) and exists (select 1 from public.medicoes m where m.id = medicao_id and m.situacao = 'Em elaboração'));
create policy mi_delete on public.medicao_itens for delete to authenticated
  using (public.edita_obra(obra_id) and exists (select 1 from public.medicoes m where m.id = medicao_id and m.situacao = 'Em elaboração'));
grant select, insert, update, delete on public.medicao_itens to authenticated;
grant select, insert, update, delete on public.medicao_itens to service_role;

-- ── RDO: campo da obra registra; fechado só a Diretoria reabre ──
alter table public.rdos enable row level security;
create policy rdos_select on public.rdos for select to authenticated using (public.pode_ver_obra(obra_id));
create policy rdos_insert on public.rdos for insert to authenticated
  with check (public.campo_obra(obra_id) and (situacao <> 'Fechado' or public.edita_obra(obra_id)));
create policy rdos_update on public.rdos for update to authenticated
  using (public.campo_obra(obra_id) and (situacao <> 'Fechado' or (select public.eh(array['Diretoria']))))
  with check (situacao <> 'Fechado' or public.edita_obra(obra_id));
grant select, insert, update on public.rdos to authenticated;
grant select, insert, update, delete on public.rdos to service_role;

-- Efetivo e apontamentos são regravados a cada salvamento do RDO (enquanto ele não está fechado).
create or replace function public.rdo_editavel(p_rdo uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.rdos r where r.id = p_rdo and public.campo_obra(r.obra_id)
                 and (r.situacao <> 'Fechado' or public.eh(array['Diretoria'])))
$$;
revoke all on function public.rdo_editavel(uuid) from public, anon;
grant execute on function public.rdo_editavel(uuid) to authenticated;

alter table public.rdo_efetivo enable row level security;
create policy re_select on public.rdo_efetivo for select to authenticated using (public.pode_ver_obra(obra_id));
create policy re_insert on public.rdo_efetivo for insert to authenticated with check (public.rdo_editavel(rdo_id));
create policy re_delete on public.rdo_efetivo for delete to authenticated using (public.rdo_editavel(rdo_id));
grant select, insert, delete on public.rdo_efetivo to authenticated;
grant select, insert, update, delete on public.rdo_efetivo to service_role;

alter table public.rdo_apontamentos enable row level security;
create policy ra_select on public.rdo_apontamentos for select to authenticated using (public.pode_ver_obra(obra_id));
create policy ra_insert on public.rdo_apontamentos for insert to authenticated with check (public.rdo_editavel(rdo_id));
create policy ra_delete on public.rdo_apontamentos for delete to authenticated using (public.rdo_editavel(rdo_id));
grant select, insert, delete on public.rdo_apontamentos to authenticated;
grant select, insert, update, delete on public.rdo_apontamentos to service_role;

alter table public.fvs_registros enable row level security;
create policy fvs_select on public.fvs_registros for select to authenticated using (public.pode_ver_obra(obra_id));
create policy fvs_insert on public.fvs_registros for insert to authenticated
  with check (public.campo_obra(obra_id) and inspetor_id = (select auth.uid()));
grant select, insert on public.fvs_registros to authenticated;
grant select, insert, update, delete on public.fvs_registros to service_role;

alter table public.fvs_respostas enable row level security;
create policy fr_select on public.fvs_respostas for select to authenticated
  using (exists (select 1 from public.fvs_registros r where r.id = registro_id));
create policy fr_insert on public.fvs_respostas for insert to authenticated
  with check (exists (select 1 from public.fvs_registros r where r.id = registro_id and public.campo_obra(r.obra_id)));
grant select, insert on public.fvs_respostas to authenticated;
grant select, insert, update, delete on public.fvs_respostas to service_role;

alter table public.fotos enable row level security;
create policy fotos_select on public.fotos for select to authenticated using (public.pode_ver_obra(obra_id));
create policy fotos_insert on public.fotos for insert to authenticated
  with check (public.campo_obra(obra_id) and autor_id = (select auth.uid()));
-- Ligar foto ao boletim é de quem edita a medição.
create policy fotos_update on public.fotos for update to authenticated using (public.edita_obra(obra_id));
grant select, insert, update on public.fotos to authenticated;
grant select, insert, update, delete on public.fotos to service_role;
