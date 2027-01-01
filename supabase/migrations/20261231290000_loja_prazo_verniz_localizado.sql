-- Verniz localizado é sempre prazo complexo, mesmo com produção rápida no
-- fornecedor (pedido do Étto). Vale pelo acabamento, em qualquer produto;
-- o prazo fixo do produto (prazo_cliente) continua tendo prioridade.
create or replace view public.loja_variacoes_preco with (security_invoker = true) as
select v.id, v.produto_id, v.atributos, v.quantidade, v.custo, v.preco_manual,
       v.prazo, v.imagem, v.origem_id, v.ativo,
       coalesce(v.preco_manual,
         case when v.custo > 0 then ceil(v.custo * c.multiplicador + c.acrescimo) end) as preco,
       coalesce(p.prazo_cliente,
         case when d.dias <= c.limite_simples and v.atributos::text not ilike '%verniz localizado%' then c.prazo_simples
              when d.dias < c.prazo_complexo then c.prazo_complexo end) as prazo_dias
from public.loja_variacoes v
join public.loja_produtos p on p.id = v.produto_id
cross join public.loja_config c
cross join lateral (select substring(v.prazo from '^\d+')::int as dias) d;
