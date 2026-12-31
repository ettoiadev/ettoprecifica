-- Prazo prometido ao cliente: 7 dias úteis (simples) ou 15 (complexo).
-- `loja_variacoes.prazo` continua sendo a produção do fornecedor (uso interno);
-- o do cliente sai da view, como o preço.
alter table public.loja_config
  add column prazo_simples smallint not null default 7 check (prazo_simples > 0),
  add column prazo_complexo smallint not null default 15 check (prazo_complexo > 0),
  -- produção do fornecedor até este nº de dias = produto simples
  add column limite_simples smallint not null default 4 check (limite_simples >= 0);

-- preenchido = vale para todas as opções do produto; nulo = automático
alter table public.loja_produtos add column prazo_cliente smallint check (prazo_cliente > 0);

-- prazo_dias nulo = a confirmar: produção desconhecida, ou que sozinha já
-- consome todo o prazo complexo.
create or replace view public.loja_variacoes_preco with (security_invoker = true) as
select v.id, v.produto_id, v.atributos, v.quantidade, v.custo, v.preco_manual,
       v.prazo, v.imagem, v.origem_id, v.ativo,
       coalesce(v.preco_manual,
         case when v.custo > 0 then ceil(v.custo * c.multiplicador + c.acrescimo) end) as preco,
       coalesce(p.prazo_cliente,
         case when d.dias <= c.limite_simples then c.prazo_simples
              when d.dias < c.prazo_complexo then c.prazo_complexo end) as prazo_dias
from public.loja_variacoes v
join public.loja_produtos p on p.id = v.produto_id
cross join public.loja_config c
cross join lateral (select substring(v.prazo from '^\d+')::int as dias) d;
