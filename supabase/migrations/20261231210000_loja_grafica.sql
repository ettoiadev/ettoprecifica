-- Loja "Gráfica" (revenda GIV Online): categorias > produtos > variações.
-- Compartilhada pela empresa (como guide_sections), não por vendedor.
-- O preço de venda NÃO é gravado: sai da view loja_variacoes_preco.

create table public.loja_config (
  id smallint primary key default 1 check (id = 1),
  multiplicador numeric(6,3) not null default 2 check (multiplicador > 0),
  acrescimo numeric(10,2) not null default 10 check (acrescimo >= 0),
  updated_at timestamptz not null default now()
);
insert into public.loja_config default values;

create table public.loja_categorias (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  nome text not null check (btrim(nome) <> ''),
  ordem integer not null default 0,
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.loja_produtos (
  id uuid primary key default gen_random_uuid(),
  categoria_id uuid not null references public.loja_categorias(id) on delete restrict,
  slug text not null unique,
  nome text not null check (btrim(nome) <> ''),
  descricao text not null default '',
  imagens text[] not null default '{}',
  url_origem text,
  ordem integer not null default 0,
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index loja_produtos_categoria_idx on public.loja_produtos (categoria_id, ordem);

create table public.loja_variacoes (
  id uuid primary key default gen_random_uuid(),
  produto_id uuid not null references public.loja_produtos(id) on delete cascade,
  atributos jsonb not null default '{}' check (jsonb_typeof(atributos) = 'object'),
  quantidade integer not null check (quantidade > 0),
  custo numeric(12,2) not null default 0 check (custo >= 0),
  -- preenchido = vale no lugar da regra; nulo = usa a regra
  preco_manual numeric(12,2) check (preco_manual > 0),
  prazo text not null default '',
  imagem text,
  origem_id bigint,
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (produto_id, atributos, quantidade)
);

create function public.loja_touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
create trigger loja_config_touch before update on public.loja_config for each row execute function public.loja_touch();
create trigger loja_categorias_touch before update on public.loja_categorias for each row execute function public.loja_touch();
create trigger loja_produtos_touch before update on public.loja_produtos for each row execute function public.loja_touch();
create trigger loja_variacoes_touch before update on public.loja_variacoes for each row execute function public.loja_touch();

-- Fonte única do preço: custo x multiplicador + acréscimo, SEMPRE para cima,
-- em real inteiro. Sem custo e sem preço manual = null (nunca R$ 10,00).
create view public.loja_variacoes_preco with (security_invoker = true) as
select v.id, v.produto_id, v.atributos, v.quantidade, v.custo, v.preco_manual,
       v.prazo, v.imagem, v.origem_id, v.ativo,
       coalesce(v.preco_manual,
         case when v.custo > 0 then ceil(v.custo * c.multiplicador + c.acrescimo) end) as preco
from public.loja_variacoes v cross join public.loja_config c;

create view public.loja_produtos_resumo with (security_invoker = true) as
select produto_id, count(*)::int as variacoes, min(preco) as preco_min
from public.loja_variacoes_preco where ativo and preco is not null group by produto_id;

-- Só usuário logado: a tabela tem o nosso custo.
alter table public.loja_config enable row level security;
alter table public.loja_categorias enable row level security;
alter table public.loja_produtos enable row level security;
alter table public.loja_variacoes enable row level security;
create policy "Autenticados leem a regra" on public.loja_config for select to authenticated using (true);
create policy "Autenticados editam a regra" on public.loja_config for update to authenticated using (true) with check (true);
create policy "Autenticados gerenciam categorias" on public.loja_categorias for all to authenticated using (true) with check (true);
create policy "Autenticados gerenciam produtos" on public.loja_produtos for all to authenticated using (true) with check (true);
create policy "Autenticados gerenciam variacoes" on public.loja_variacoes for all to authenticated using (true) with check (true);

revoke all on public.loja_config, public.loja_categorias, public.loja_produtos, public.loja_variacoes,
  public.loja_variacoes_preco, public.loja_produtos_resumo from anon, authenticated;
grant select, update on public.loja_config to authenticated;
grant select, insert, update, delete on public.loja_categorias, public.loja_produtos, public.loja_variacoes to authenticated;
grant select on public.loja_variacoes_preco, public.loja_produtos_resumo to authenticated;

-- Fotos enviadas por Configurações (as importadas da GIV ficam em public/loja).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('loja', 'loja', true, 5242880, array['image/webp','image/png','image/jpeg']);
create policy "Loja: autenticados listam fotos" on storage.objects for select to authenticated using (bucket_id = 'loja');
create policy "Loja: autenticados enviam fotos" on storage.objects for insert to authenticated with check (bucket_id = 'loja');
create policy "Loja: autenticados excluem fotos" on storage.objects for delete to authenticated using (bucket_id = 'loja');
