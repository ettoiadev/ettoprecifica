-- Fotos com a marca da étto e nomes de arquivo neutros (o cliente vê o endereço da foto).
update public.loja_produtos
   set imagens = array(select replace(i,'/loja/giv-','/loja/loja-') from unnest(imagens) with ordinality u(i,n) order by n)
 where array_to_string(imagens,',') like '%/loja/giv-%';
update public.loja_variacoes set imagem = replace(imagem,'/loja/giv-','/loja/loja-') where imagem like '/loja/giv-%';
