# Etapa 6 — Anúncios reais com Apify

**Estado:** implementado na branch `etapa-6-anuncios-apify`. Sem push, merge nem deploy.
**SQL:** nenhum. Os anúncios ficam dentro da oferta (`mined_offers.data`), que já existe desde a Etapa 5.

## O que muda
- **"Pesquisar oportunidades" traz anúncios ativos reais da Meta Ad Library**, para a palavra-chave e o país escolhidos. Usa o Actor oficial `apify/facebook-ads-scraper`.
- **O custo aparece antes de pesquisar.** A pesquisa só corre depois de clicar em "Confirmar pesquisa":
  - no máximo 20 anúncios;
  - custo máximo ≈ 0,10 USD (0,005 USD por anúncio);
  - "Só filtrar exemplos" ou "Cancelar" não gastam nada.
- **Os anúncios são agrupados em ofertas.** Cada oferta junta o mesmo anunciante e a mesma página de destino (sem parâmetros utm/fbclid).
- **Os números são todos observados, nada é estimado:**
  - *anúncios ativos* = soma das variações dos anúncios ativos;
  - *dias no ar* = dias desde o anúncio mais antigo até à data da pesquisa;
  - o preço fica "Preço não visível no anúncio";
  - promessa, mecanismo e público ficam "Não analisado";
  - nenhuma oferta é marcada "em destaque".
- **Painel "Anúncios observados na Meta Ad Library"** no detalhe da oferta. Para cada anúncio mostra:
  - o estado (ativo ou inativo);
  - a data de início e os dias no ar;
  - as variações, o formato e as plataformas;
  - o anunciante e o texto;
  - as ligações para o anúncio na Ad Library e para a página de destino.
- **"Analisar esta página com IA"** coloca a página de destino no campo de URL, pronta para a leitura real da Etapa 4.
- **Fica guardado na conta.** As ofertas e a entrada no histórico (modo "Meta Ad Library (Apify)") sincronizam como na Etapa 5.
- **Sem sessão ou sem palavra-chave** a app continua a filtrar o catálogo de exemplos e avisa disso.

## Segurança e custos
- O `APIFY_API_TOKEN` só existe no servidor: em `.env.local` em desenvolvimento e nas variáveis do Vercel em produção. O `dist/` foi verificado e não tem chaves.
- O pedido ao Apify leva `maxItems=20` e `maxTotalChargeUsd=0.11`, por isso o próprio Apify recusa gastar mais.
- Limites por conta, aplicados no servidor:
  - 10 pesquisas por hora;
  - 2 USD por dia.
- O custo máximo é contado **antes** de chamar o Apify, para que pedidos em paralelo não passem o limite. Depois é acertado para o custo real.
- Os limites são guardados em memória por instância do servidor. Em produção com várias instâncias, o limite efetivo pode ser maior; o teto por pedido mantém-se.
- Os erros do Apify (sem créditos, tempo esgotado) aparecem como mensagem clara, sem dados inventados.

## Ficheiros
- `server/mining/adSearch.ts`: URL da Ad Library, chamada ao Apify, normalização dos anúncios.
- `server/mining/searchAdsHandler.ts`: sessão, validação, limites.
- `api/mining/search-ads.ts`: rota Vercel (`maxDuration` 180 s).
- `vite.config.ts` e `nodeAdapter.ts`: rota de desenvolvimento.
- `src/lib/mining/searchAdsClient.ts`: chamada a partir do browser.
- `src/lib/mining/offersFromAds.ts`: agrupamento em ofertas.
- `src/components/views/AdEvidencePanel.tsx`: o painel; `MiningView.tsx`: a confirmação de custo.

## Testes
- `npm test`: 58 testes. Os 14 novos (`tests/adSearch.test.ts`) usam 6 anúncios reais da pesquisa de teste e cobrem:
  - a URL da Ad Library e os limites de gasto;
  - a normalização (sem gasto ou alcance inventados; URLs não http rejeitados);
  - a remoção de duplicados;
  - o erro 402;
  - sessão obrigatória, validação, 10/hora e 2 USD/dia;
  - o agrupamento e a contagem de ativos e dias.
- Typecheck e build passam.
- Verificação no browser com o servidor real: a rota responde 401 sem sessão. O fluxo completo foi testado com uma resposta simulada, sem custo: confirmação, ofertas, painel e "Analisar esta página com IA". Os dados de teste foram removidos da conta no fim.
- Pesquisas reais pagas feitas nesta etapa: 1 de teste (≈0,05 USD, 10 anúncios).

## Para produção (Vercel)
Definir `APIFY_API_TOKEN` (sem o prefixo `VITE_`), além de `OPENAI_API_KEY` e `OPENAI_MODEL` da Etapa 4.
