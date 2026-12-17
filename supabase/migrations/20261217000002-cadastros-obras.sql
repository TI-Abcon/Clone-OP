-- ============================================================
-- CADASTROS DO GRUPO, OBRAS E QUEM TRABALHA EM QUAL OBRA.
-- Obra é a unidade principal, e são várias: Engenheiro e Assistente técnico
-- só enxergam as obras em que estão em membros_obra.
-- ============================================================

create table public.empresas (
  id uuid primary key default gen_random_uuid(),
  razao_social text not null,
  nome_curto text not null,
  cnpj text not null unique,
  tipo text not null check (tipo in ('Empresa','Consórcio')),
  participacao_abcon numeric(5,2),
  certificado_validade date,
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.orgaos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  sigla text,
  cnpj text,
  tipo text not null default 'Público' check (tipo in ('Público','Privado')),
  contato_nome text, contato_email text, contato_telefone text,
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.obras (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id),
  orgao_id uuid not null references public.orgaos(id),
  codigo text not null,
  nome text not null,
  nome_curto text not null,
  situacao text not null default 'Não iniciada' check (situacao in ('Não iniciada','Em andamento','Paralisada','Finalizada','Cancelada')),
  categoria text not null default 'Obra pública' check (categoria in ('Obra pública','Obra privada','Subcontratada')),
  numero_contrato text,
  processo_administrativo text,
  modalidade text check (modalidade in ('Concorrência','Tomada de preços','Pregão','Ata de registro de preço','Dispensa','Contrato privado','Outra')),
  ata_registro_preco text,
  data_base date,
  regime_desoneracao text not null default 'Sem desoneração' check (regime_desoneracao in ('Sem desoneração','Com desoneração')),
  bdi_obra numeric(6,2),
  bdi_equipamentos numeric(6,2),
  valor_contratado numeric(14,2),
  data_inicio date,
  prazo_dias integer,
  data_fim_contratual date,
  fiscal_nome text, responsavel_tecnico text, art text, cno text,
  endereco text, bairro text, cidade text, uf text,
  observacao text,
  created_by uuid references public.profiles(id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (empresa_id, codigo)
);

create table public.membros_obra (
  id uuid primary key default gen_random_uuid(),
  obra_id uuid not null references public.obras(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  funcao text not null check (funcao in ('Engenheiro responsável','Engenheiro','Assistente técnico')),
  created_at timestamptz not null default now(),
  unique (obra_id, profile_id)
);
create index membros_obra_profile on public.membros_obra (profile_id);

-- ── Funções de obra ──
create or replace function public.membro(p_obra uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.membros_obra m where m.obra_id = p_obra and m.profile_id = (select auth.uid()))
$$;

-- Diretoria, Comprador e Financeiro veem todas; Engenheiro e Assistente, só as suas.
create or replace function public.pode_ver_obra(p_obra uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.eh(array['Diretoria','Comprador','Financeiro'])
      or (public.eh(array['Engenheiro','Assistente técnico']) and public.membro(p_obra))
$$;

-- Edita dados, planilha, aditivo, medição: Diretoria, ou Engenheiro da obra.
create or replace function public.edita_obra(p_obra uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.eh(array['Diretoria']) or (public.eh(array['Engenheiro']) and public.membro(p_obra))
$$;

-- Registra campo (RDO, fotos, FVS, arquivos): Diretoria, ou Engenheiro/Assistente da obra.
create or replace function public.campo_obra(p_obra uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.eh(array['Diretoria']) or (public.eh(array['Engenheiro','Assistente técnico']) and public.membro(p_obra))
$$;

-- Compras da obra (cotação, OC, contrato): quem compra vê tudo; Engenheiro vê as da sua obra.
create or replace function public.ve_compras(p_obra uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.eh(array['Diretoria','Comprador','Financeiro']) or (public.eh(array['Engenheiro']) and public.membro(p_obra))
$$;

do $$ declare f text; begin
  foreach f in array array['membro(uuid)','pode_ver_obra(uuid)','edita_obra(uuid)','campo_obra(uuid)','ve_compras(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- ── empresas ──
alter table public.empresas enable row level security;
create policy empresas_select on public.empresas for select to authenticated using ((select public.liberado()));
create policy empresas_insert on public.empresas for insert to authenticated with check ((select public.eh(array['Diretoria'])));
create policy empresas_update on public.empresas for update to authenticated using ((select public.eh(array['Diretoria'])));
grant select, insert, update on public.empresas to authenticated;
grant select, insert, update, delete on public.empresas to service_role;

-- ── orgaos ──
alter table public.orgaos enable row level security;
create policy orgaos_select on public.orgaos for select to authenticated using ((select public.liberado()));
create policy orgaos_insert on public.orgaos for insert to authenticated with check ((select public.eh(array['Diretoria'])));
create policy orgaos_update on public.orgaos for update to authenticated using ((select public.eh(array['Diretoria'])));
grant select, insert, update on public.orgaos to authenticated;
grant select, insert, update, delete on public.orgaos to service_role;

-- ── obras ── (valor em R$: o Assistente técnico lê pela visão v_obras, sem valores)
alter table public.obras enable row level security;
create policy obras_select on public.obras for select to authenticated
  using ((select public.pode_ver_valores()) and public.pode_ver_obra(id));
create policy obras_insert on public.obras for insert to authenticated with check ((select public.eh(array['Diretoria'])));
create policy obras_update on public.obras for update to authenticated using (public.edita_obra(id)) with check (public.edita_obra(id));
grant select, insert, update on public.obras to authenticated;
grant select, insert, update, delete on public.obras to service_role;

-- Engenheiro edita a obra, mas não troca a empresa dela.
create or replace function public.trava_empresa_da_obra()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select auth.uid()) is not null and new.empresa_id is distinct from old.empresa_id and not public.eh(array['Diretoria']) then
    raise exception 'Só a Diretoria troca a empresa da obra.' using errcode = '42501';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger obras_trava_empresa before update on public.obras for each row execute function public.trava_empresa_da_obra();

-- ── membros_obra ──
alter table public.membros_obra enable row level security;
create policy membros_select on public.membros_obra for select to authenticated
  using (profile_id = (select auth.uid()) or public.pode_ver_obra(obra_id));
create policy membros_insert on public.membros_obra for insert to authenticated with check ((select public.eh(array['Diretoria'])));
create policy membros_delete on public.membros_obra for delete to authenticated using ((select public.eh(array['Diretoria'])));
grant select, insert, delete on public.membros_obra to authenticated;
grant select, insert, update, delete on public.membros_obra to service_role;

-- ── Bases de referência e insumos (do grupo, sem obra) ──
create table public.unidades (
  id uuid primary key default gen_random_uuid(),
  sigla text not null unique,
  descricao text not null
);

create table public.bases_referencia (
  id uuid primary key default gen_random_uuid(),
  fonte text not null check (fonte in ('PMSP-EDIF','PMSP-INFRA','PMSP-AUX','CDHU','CDHU-CPOS','SINAPI','FDE','Própria')),
  data_base date not null,
  regime text not null check (regime in ('Sem desoneração','Com desoneração')),
  bdi_referencia numeric(6,2),
  encargos_referencia numeric(6,2),
  vigente boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index bases_uma_vigente on public.bases_referencia (fonte, regime) where vigente;

create table public.base_servicos (
  id uuid primary key default gen_random_uuid(),
  base_id uuid not null references public.bases_referencia(id) on delete cascade,
  codigo text not null,
  codigo_antigo text,
  grupo text, subgrupo text,
  descricao text not null,
  unidade_id uuid not null references public.unidades(id),
  custo_unitario numeric(14,4),
  criterio_como_mede text,
  criterio_o_que_remunera text,
  normas text,
  detalhe_tecnico_ref text,
  created_at timestamptz not null default now(),
  unique (base_id, codigo)
);
create index base_servicos_codigo on public.base_servicos (codigo);
create index base_servicos_codigo_antigo on public.base_servicos (codigo_antigo);

create table public.insumos (
  id uuid primary key default gen_random_uuid(),
  codigo text,
  fonte text check (fonte in ('PMSP-EDIF','PMSP-INFRA','PMSP-AUX','CDHU','CDHU-CPOS','SINAPI','FDE','Própria')),
  descricao text not null,
  unidade_id uuid not null references public.unidades(id),
  tipo text not null check (tipo in ('Material','Mão de obra','Equipamento','Serviço de terceiro','Outro')),
  categoria text,
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.base_insumo_precos (
  id uuid primary key default gen_random_uuid(),
  base_id uuid not null references public.bases_referencia(id) on delete cascade,
  insumo_id uuid not null references public.insumos(id),
  preco numeric(14,4) not null,
  unique (base_id, insumo_id)
);

create table public.base_composicao_itens (
  id uuid primary key default gen_random_uuid(),
  servico_id uuid not null references public.base_servicos(id) on delete cascade,
  insumo_id uuid references public.insumos(id),
  servico_auxiliar_id uuid references public.base_servicos(id),
  coeficiente numeric(18,6) not null,
  check (insumo_id is not null or servico_auxiliar_id is not null)
);
create index base_composicao_servico on public.base_composicao_itens (servico_id);

create table public.fornecedores (
  id uuid primary key default gen_random_uuid(),
  razao_social text not null,
  nome_fantasia text,
  cnpj_cpf text not null unique,
  tipo text not null default 'Fornecedor' check (tipo in ('Fornecedor','Empreiteiro','Prestador de serviço')),
  categorias text[],
  contato_nome text, email text, telefone text,
  banco text, agencia text, conta text, pix text,
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.plano_contas (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  descricao text not null,
  pai_id uuid references public.plano_contas(id),
  tipo text not null check (tipo in ('Receita','Despesa')),
  ativo boolean not null default true
);

create table public.contas_bancarias (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id),
  banco text not null, agencia text, conta text,
  descricao text not null,
  saldo_inicial numeric(14,2) not null default 0,
  data_saldo_inicial date not null default current_date,
  ativo boolean not null default true
);

create table public.fvs_modelos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  base_servico_id uuid references public.base_servicos(id),
  grupo_servico text,
  ativo boolean not null default true
);

create table public.fvs_modelo_itens (
  id uuid primary key default gen_random_uuid(),
  modelo_id uuid not null references public.fvs_modelos(id) on delete cascade,
  ordem integer not null,
  descricao text not null,
  criterio_aceitacao text
);

-- Leitura para todo liberado; escrita conforme a matriz de permissões.
alter table public.unidades enable row level security;
create policy unidades_select on public.unidades for select to authenticated using ((select public.liberado()));
create policy unidades_write on public.unidades for insert to authenticated with check ((select public.eh(array['Diretoria'])));
grant select, insert on public.unidades to authenticated;
grant select, insert, update, delete on public.unidades to service_role;

alter table public.bases_referencia enable row level security;
create policy bases_select on public.bases_referencia for select to authenticated using ((select public.liberado()));
create policy bases_insert on public.bases_referencia for insert to authenticated with check ((select public.eh(array['Diretoria'])));
create policy bases_update on public.bases_referencia for update to authenticated using ((select public.eh(array['Diretoria'])));
grant select, insert, update on public.bases_referencia to authenticated;
grant select, insert, update, delete on public.bases_referencia to service_role;

-- Custo do serviço é R$: o Assistente técnico lê pela visão v_base_servicos.
alter table public.base_servicos enable row level security;
create policy base_servicos_select on public.base_servicos for select to authenticated using ((select public.pode_ver_valores()));
create policy base_servicos_insert on public.base_servicos for insert to authenticated with check ((select public.eh(array['Diretoria'])));
create policy base_servicos_update on public.base_servicos for update to authenticated using ((select public.eh(array['Diretoria'])));
grant select, insert, update on public.base_servicos to authenticated;
grant select, insert, update, delete on public.base_servicos to service_role;

alter table public.insumos enable row level security;
create policy insumos_select on public.insumos for select to authenticated using ((select public.liberado()));
create policy insumos_insert on public.insumos for insert to authenticated with check ((select public.eh(array['Diretoria','Comprador'])));
create policy insumos_update on public.insumos for update to authenticated using ((select public.eh(array['Diretoria','Comprador'])));
grant select, insert, update on public.insumos to authenticated;
grant select, insert, update, delete on public.insumos to service_role;

alter table public.base_insumo_precos enable row level security;
create policy bip_select on public.base_insumo_precos for select to authenticated using ((select public.pode_ver_valores()));
create policy bip_insert on public.base_insumo_precos for insert to authenticated with check ((select public.eh(array['Diretoria'])));
create policy bip_update on public.base_insumo_precos for update to authenticated using ((select public.eh(array['Diretoria'])));
grant select, insert, update on public.base_insumo_precos to authenticated;
grant select, insert, update, delete on public.base_insumo_precos to service_role;

alter table public.base_composicao_itens enable row level security;
create policy bci_select on public.base_composicao_itens for select to authenticated using ((select public.liberado()));
create policy bci_insert on public.base_composicao_itens for insert to authenticated with check ((select public.eh(array['Diretoria'])));
grant select, insert on public.base_composicao_itens to authenticated;
grant select, insert, update, delete on public.base_composicao_itens to service_role;

alter table public.fornecedores enable row level security;
create policy fornecedores_select on public.fornecedores for select to authenticated using ((select public.liberado()));
create policy fornecedores_insert on public.fornecedores for insert to authenticated with check ((select public.eh(array['Diretoria','Comprador'])));
create policy fornecedores_update on public.fornecedores for update to authenticated using ((select public.eh(array['Diretoria','Comprador'])));
grant select, insert, update on public.fornecedores to authenticated;
grant select, insert, update, delete on public.fornecedores to service_role;

alter table public.plano_contas enable row level security;
create policy plano_select on public.plano_contas for select to authenticated using ((select public.liberado()));
create policy plano_insert on public.plano_contas for insert to authenticated with check ((select public.eh(array['Diretoria','Financeiro'])));
create policy plano_update on public.plano_contas for update to authenticated using ((select public.eh(array['Diretoria','Financeiro'])));
grant select, insert, update on public.plano_contas to authenticated;
grant select, insert, update, delete on public.plano_contas to service_role;

alter table public.contas_bancarias enable row level security;
create policy contas_select on public.contas_bancarias for select to authenticated using ((select public.eh(array['Diretoria','Financeiro'])));
create policy contas_insert on public.contas_bancarias for insert to authenticated with check ((select public.eh(array['Diretoria','Financeiro'])));
create policy contas_update on public.contas_bancarias for update to authenticated using ((select public.eh(array['Diretoria','Financeiro'])));
grant select, insert, update on public.contas_bancarias to authenticated;
grant select, insert, update, delete on public.contas_bancarias to service_role;

alter table public.fvs_modelos enable row level security;
create policy fvs_modelos_select on public.fvs_modelos for select to authenticated using ((select public.liberado()));
create policy fvs_modelos_insert on public.fvs_modelos for insert to authenticated with check ((select public.eh(array['Diretoria'])));
create policy fvs_modelos_update on public.fvs_modelos for update to authenticated using ((select public.eh(array['Diretoria'])));
grant select, insert, update on public.fvs_modelos to authenticated;
grant select, insert, update, delete on public.fvs_modelos to service_role;

alter table public.fvs_modelo_itens enable row level security;
create policy fvs_mi_select on public.fvs_modelo_itens for select to authenticated using ((select public.liberado()));
create policy fvs_mi_insert on public.fvs_modelo_itens for insert to authenticated with check ((select public.eh(array['Diretoria'])));
grant select, insert on public.fvs_modelo_itens to authenticated;
grant select, insert, update, delete on public.fvs_modelo_itens to service_role;
