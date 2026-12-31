-- Cartões de visita: todas as quantidades do fornecedor nas 9 combinações já à venda.
-- Cada linha de g: origem_id da opção de 1.000 un (dá produto, atributos e foto)|qtd:custo:id:dias ...
do $carga$
declare g text := $g$4527|100:42.99:77883:3 500:43.99:4526:3 1000:57.99:4527:1 2000:101.99:31098:1 3000:144.99:11868:1 4000:187.99:11760:1 5000:228.99:4528:1 10000:437.99:4529:1 20000:850.99:4530:1
4532|500:48.99:4531:4 1000:59.99:4532:2 2000:105.99:11812:2 3000:150.99:11849:2 4000:196.99:16972:2 5000:240.99:4533:2 10000:463.99:4534:2 20000:905.99:4535:2
4537|500:54.99:4536:2 1000:65.99:4537:2 3000:169.99:11768:2 4000:221.99:11971:2 5000:270.99:4538:2 10000:522.99:4539:2 20000:1022.99:4540:2
4542|500:76.99:4541:8 1000:78.99:4542:8 5000:323.99:4543:8 10000:618.99:4544:8 20000:1194.99:4545:8
4552|500:77.99:4551:8 1000:79.99:4552:8 5000:330.99:4553:8 10000:629.99:4554:8 20000:1214.99:4555:8
21406|500:79.99:11726:4 1000:81.99:21406:4 5000:339.99:4613:4 10000:648.99:4614:4
4602|500:78.99:4601:4 1000:80.99:4602:4 5000:334.99:4603:4 10000:638.99:4604:4
4627|100:88.99:20847:3 500:100.99:4626:3 1000:110.99:4627:2 5000:485.99:4628:2 10000:944.99:4629:2 20000:1847.99:4630:2
4617|500:90.99:4616:3 1000:110.99:4617:2 5000:481.99:4618:2 10000:935.99:4619:2 20000:1830.99:4620:2$g$; n int;
begin
if md5(g) <> 'd6d0e95ba1ce077bd8cd93c57af3be69' then raise exception 'carga corrompida'; end if;
with l as (select string_to_array(x,'|') f from unnest(string_to_array(g,chr(10))) x)
insert into public.loja_variacoes(produto_id,atributos,quantidade,custo,origem_id,prazo,imagem)
select v.produto_id,v.atributos,split_part(o,':',1)::int,split_part(o,':',2)::numeric,split_part(o,':',3)::bigint,
 case split_part(o,':',4) when '1' then '1 dia útil' else split_part(o,':',4)||' dias úteis' end,v.imagem
from l join public.loja_variacoes v on v.origem_id=f[1]::bigint and v.quantidade=1000 cross join lateral unnest(string_to_array(f[2],' ')) o
on conflict (produto_id,atributos,quantidade) do update set prazo=excluded.prazo;
get diagnostics n = row_count;
if n <> 53 then raise exception 'linhas inesperadas: %', n; end if;
end $carga$;
