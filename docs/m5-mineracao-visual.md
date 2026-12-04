# M5 — Mineração visual e persistente

**Estado:** implementado na branch `m5-mineracao-visual`, criada a partir de `main` (`29b4adb`, etapas 1 a 6). Sem push, merge nem deploy.
**SQL:** nenhum. Tudo fica em `mined_offers.data` (jsonb), que já existe.

## O que muda
- **Vitrine logo ao entrar na Mineração.** Aparece antes de qualquer pesquisa e tem:
  - um **destaque**: dá prioridade a uma oferta real guardada; se não houver, mostra a mais recente;
  - as filas **Ofertas recentes**, **Minhas ofertas guardadas**, **Ofertas analisadas** e **Com anúncios reais na Meta**, em carrossel horizontal;
  - **Descobertas por nicho**, com chips que filtram a biblioteca;
  - **Tendências e oportunidades**.
- **Regras da vitrine:**
  - As **Tendências** só aparecem com pelo menos 3 ofertas reais do mesmo nicho. Somam apenas anúncios verificados. Caso contrário, a secção explica porquê e não mostra nada estimado.
  - Sem ofertas reais, as "Ofertas recentes" mostram exemplos e dizem que são fictícios.
- **Card de oferta.** Mostra:
  - imagem, ou um marcador com o domínio se a imagem falhar;
  - o estado: Exemplo fictício / Leitura real / Leitura real + IA / Anúncios reais (Meta);
  - nicho, país, idioma, preço (ou "Preço não visível"), plataforma, fonte e data de descoberta;
  - as coleções a que pertence;
  - os anúncios ativos e os dias no ar, **só quando vêm da Meta Ad Library**; nos outros casos diz "Sem dados de anúncios recolhidos". Os números inventados do catálogo deixam de aparecer nos cards.
  - Ações: **guardar**, **analisar com IA** (desativado em exemplos, que não têm página real), **comparar** e **criar oferta**. Clicar no card abre os **detalhes**.
- **Biblioteca completa:**
  - pesquisa por nome, palavra-chave, URL, nicho, coleção ou nota (todas as palavras têm de existir);
  - filtros por origem, nicho, país, idioma, plataforma, preço, data de descoberta e coleção (incluindo "Guardadas");
  - ordenação por recentes, atualizadas, anúncios verificados ou preço;
  - "Mostrar mais", de 12 em 12;
  - os filtros mantêm-se ao mudar de secção;
  - com filtros ativos, a vitrine esconde-se e fica só a biblioteca;
  - **Limpar filtros** volta à vitrine.
- **Ficha da oferta**, num painel lateral (ecrã inteiro em mobile). Mostra:
  - imagem, URL e os dados de origem: preço, plataforma, anúncios, fonte, data de descoberta e de atualização;
  - os painéis "Observado / IA" e "Anúncios observados";
  - funil, **coleções** (criar e associar), **notas pessoais** (guardadas automaticamente) e **histórico de análises** da oferta.
  - Botões: **Analisar com IA**, **Construir minha oferta** e **Criar produto**. **Abrir no clonador** está desativado até à M8.
- **Comparação.** Seleciona-se até 3 ofertas; uma barra flutuante abre a tabela lado a lado. "Sem dados" quer dizer que não foi recolhido, não que é zero.
- **Sem duplicados.** Uma oferta real com o mesmo URL (ignorando www, protocolo, barra final e utm/fbclid) é atualizada em vez de duplicada:
  - mantém o id, as marcas do utilizador e a data de descoberta;
  - uma leitura de URL não apaga os anúncios verificados;
  - uma pesquisa de anúncios não substitui o que a IA leu na página;
  - os duplicados que já estavam guardados juntam-se ao abrir a app.
- **Exemplos do catálogo:** guardar, coleções e notas passam a ser guardados na conta (antes perdiam-se ao recarregar). Só as marcas do utilizador são guardadas; o conteúdo do exemplo continua a vir do código.
- **"Pesquisar oportunidades"** ganhou um seletor de país dos anúncios. No fim da pesquisa, a biblioteca abre com as ofertas encontradas, ordenadas por anúncios verificados.

## Indicador da conta (correção)
- "Guardado na conta" só aparece depois de um envio que correu bem. Antes disso aparece "Ligado à conta".
- A sessão perdida passa a ser detetada:
  - ao voltar à janela, confirma no servidor que a sessão ainda é válida;
  - quando a sessão termina noutro separador;
  - quando um envio falha por sessão expirada.
- Nesses casos a app volta ao ecrã de entrada em vez de continuar a dizer "guardado". Os dados locais ficam intactos.

## Ficheiros
- `src/lib/mining/library.ts` (novo): estado da oferta, datas, URL normalizado, junção e deduplicação, coleções, filtros, ordenação, vitrine e marcas do catálogo.
- `src/components/mining/` (novos): `OfferCard.tsx`, `MiningShowcase.tsx`, `OfferDetailDrawer.tsx` e `OfferCompareDialog.tsx`.
- `src/components/views/MiningView.tsx`: a vitrine e a biblioteca substituem a lista; a ficha passa a painel lateral; "Analisar" pode ser chamado a partir dos cards.
- `src/App.tsx`: `handleAddOffer` junta sem duplicar e devolve o id; `handleUpdateOffer`; marcas do catálogo guardadas.
- `src/types/radar.ts`: `collections`, `notes`, `discoveredAt` e `updatedAt` em `WatchedOffer`.
- `src/components/cloud/CloudBadge.tsx`, `CloudRoot.tsx` e `src/lib/cloud/sessionFlow.ts`: indicador honesto e deteção de sessão perdida.

## Testes
- `npm test`: 73 testes. Os 15 novos (`tests/miningLibrary.test.ts`) cobrem:
  - estados e indicadores de anúncios (sem números sem fonte);
  - normalização de URL e deduplicação, incluindo o que nunca se perde numa junção;
  - marcas do catálogo e coleções;
  - todos os filtros e ordenações;
  - a vitrine com e sem ofertas reais e o limiar das tendências;
  - o indicador da conta e a deteção de sessão perdida.
- Typecheck e build passam. `dist/` sem segredos.
- `test:sql`, `check:remote`, `check:remote:auth` e `check:remote:sync` passam na `main` integrada. A M5 não muda o esquema.
- No browser, num servidor isolado sem conta (`radar-dev-local`, porta 3002), em desktop e mobile 375 px:
  - vitrine, cards, filtros, coleções, notas, comparação;
  - persistência depois de recarregar;
  - deduplicação ao carregar;
  - tendências com 5 ofertas reais (a partir da fixture de anúncios reais).
  - Os dados de teste foram apagados no fim.
- Corrigido durante a verificação: um transbordo horizontal da página, causado pela caixa de comparação oculta dentro dos carrosséis.

## Limitações
- As imagens dos exemplos do catálogo já não carregam na origem (links expirados). Aparece o marcador com o domínio.
- As imagens dos anúncios vêm do CDN da Meta e expiram passados uns dias. Acontece o mesmo.
- As coleções são etiquetas por oferta. Ainda não há uma página de gestão de coleções (mudar o nome, apagar uma coleção em bloco).
- "Construir minha oferta" usa o motor de concepções atual. O briefing guiado é da M7.

## Como verificar no navegador
1. `npm run dev` (ou a configuração `radar-dev`) e entrar na conta.
2. Abrir **Mineração de Ofertas**: a vitrine aparece logo.
3. Num card, testar guardar, comparar (escolher 2 e clicar em **Comparar** na barra) e **Criar oferta**.
4. Abrir um card: criar uma coleção, escrever uma nota, fechar e recarregar a página. Tudo deve continuar lá.
5. Na **Biblioteca**, filtrar por coleção, origem e data e mudar a ordenação.
6. Analisar um URL real que já esteja na biblioteca: a oferta é atualizada e não aparece duplicada.
7. Em mobile (ou numa janela estreita): os carrosséis deslizam e a ficha ocupa o ecrã.
