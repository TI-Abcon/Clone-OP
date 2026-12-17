-- ============================================================
-- BASE: perfis (login → pessoa), funções de permissão e o cadastro.
-- Perfis com texto idêntico à interface (src/lib/perfis.js, PERFIS).
-- ============================================================

create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  nome       text not null default '',
  email      text not null unique,
  role       text not null default 'Pendente'
             check (role in ('Pendente','Diretoria','Engenheiro','Assistente técnico','Comprador','Financeiro')),
  telefone   text,
  ativo      boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- ── Funções de apoio às regras (security definer: leem profiles sem cair na RLS dela) ──

create or replace function public.meu_papel()
returns text language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = (select auth.uid()) and ativo
$$;

create or replace function public.liberado()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.meu_papel() not in ('Pendente'), false)
$$;

create or replace function public.eh(papeis text[])
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.meu_papel() = any (papeis), false)
$$;

create or replace function public.pode_ver_valores()
returns boolean language sql stable security definer set search_path = public as $$
  select public.liberado() and public.meu_papel() <> 'Assistente técnico'
$$;

revoke all on function public.meu_papel() from public, anon;
revoke all on function public.liberado() from public, anon;
revoke all on function public.eh(text[]) from public, anon;
revoke all on function public.pode_ver_valores() from public, anon;
grant execute on function public.meu_papel() to authenticated;
grant execute on function public.liberado() to authenticated;
grant execute on function public.eh(text[]) to authenticated;
grant execute on function public.pode_ver_valores() to authenticated;

-- ── Regras da tabela ──
-- Ver: a própria linha sempre (o Pendente só vê a dele); liberados veem todos (nomes nas telas).
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.liberado()));
-- Editar: a própria linha, ou a Diretoria em qualquer uma. Quais colunas, decide o gatilho abaixo.
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select public.eh(array['Diretoria'])))
  with check (id = (select auth.uid()) or (select public.eh(array['Diretoria'])));

revoke all on public.profiles from anon;
revoke insert, update, delete on public.profiles from authenticated;
grant select on public.profiles to authenticated;
grant update (nome, telefone, role, ativo) on public.profiles to authenticated;
grant select, insert, update, delete on public.profiles to service_role;

-- ── A trava do papel ──
-- A Diretoria libera contas pela tela (muda papel de OUTRAS pessoas), então a trava é por gatilho:
-- quem não é Diretoria ativa não muda papel nem situação de ninguém, nem a própria.
-- Sem login (painel, SQL, gatilho de cadastro) passa.
create or replace function public.trava_papel()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select auth.uid()) is null then return new; end if;
  if (new.role is distinct from old.role or new.ativo is distinct from old.ativo or new.email is distinct from old.email)
     and not exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'Diretoria' and p.ativo) then
    raise exception 'Só a Diretoria muda o perfil de acesso.' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger profiles_trava_papel before update on public.profiles
  for each row execute function public.trava_papel();

-- ── Cadastro: o gatilho cria o perfil. A primeira conta do sistema nasce Diretoria. ──
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, nome, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nome', ''),
    new.email,
    case when exists (select 1 from public.profiles) then 'Pendente' else 'Diretoria' end
  );
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
