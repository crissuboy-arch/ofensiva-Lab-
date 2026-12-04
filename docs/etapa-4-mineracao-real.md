# Etapa 4 — Mineração real: análise de URL

**Estado:** implementado na branch `etapa-4-mineracao-real`. Sem push, merge nem deploy.

## O que faz
Em **Mineração → URL de página de vendas → Analisar URL**, com sessão iniciada:
1. O browser envia o URL e o token da sessão para `POST /api/mining/analyze-url`.
2. O servidor valida o token no Supabase Auth (`/auth/v1/user`).
3. O servidor lê a página de forma segura (ver abaixo) e extrai dela, sem IA:
   - título e descrição;
   - imagem de partilha;
   - língua;
   - títulos da página;
   - preços (€, R$, US$);
   - plataformas de checkout (Hotmart, Kiwify, Eduzz, Stripe, …).
4. Se houver IA configurada, a oferta é analisada pela IA. A IA devolve:
   - promessa, mecanismo e público;
   - funil;
   - ângulos de diferenciação;
   - gancho;
   - país.
5. A oferta aparece na lista como **leitura real**, com `isFictionalDemo: false` e a fonte "Leitura real · domínio · IA (...)".

Sem sessão, ou com o serviço em baixo, mantém-se o **modo demonstrativo** de antes, com o motivo indicado.
Um URL recusado por segurança, por exemplo um endereço interno, mostra um erro e não cria um exemplo fictício.

**O que esta leitura não inventa:** anúncios ativos e dias no ar ficam a 0, porque não fazem parte dela. Isso vem na próxima fase, com o Apify (Meta Ad Library).

## Segurança
- **Chaves de IA só no servidor.** Ficam em `process.env`, sem prefixo `VITE_`. Confirmado: o build não contém chaves.
- **Endpoint autenticado**, com limite de 20 análises por utilizador a cada 10 minutos.
- **Proteção SSRF** (`server/mining/safeFetch.ts`):
  - só http/https, portas 80/443 e URLs sem credenciais;
  - recusa IPs privados, locais, de metadados (169.254.169.254) e IPv6 equivalentes, incluindo endereços mapeados;
  - o IP é validado no momento da ligação, o que também cobre DNS rebinding;
  - cada redirecionamento é validado (máx. 3);
  - tempo limite de 10 s e máximo de 2 MB.
- **O texto da página é tratado como dados.** O prompt manda ignorar instruções que venham da página, e a resposta da IA é validada e cortada nos tamanhos máximos.

## Dados observados vs. inferências da IA
O painel de detalhe de uma oferta lida a sério mostra dois blocos separados:
- **Observado na página · dados reais:** preços, plataformas, língua, descrição e títulos, tal como estão no HTML.
- **Interpretação da IA · fornecedor · modelo:** posicionamento e dores abordadas.
  - Público-alvo, promessa e mecanismo levam a etiqueta "interpretação da IA".

Regras que se mantêm:
- **A IA nunca define números.** O preço principal só pode ser um dos preços observados. Se a IA indicar um preço que não está na página, é ignorado. Vendas, anúncios ativos e dias no ar não são lidos nem inventados: ficam a 0.
- **Se a IA falhar**, a extração real mantém-se, com um aviso a vermelho que mostra o erro. A oferta continua marcada como "Leitura real" e não passa a ser um exemplo fictício. Os campos interpretativos ficam com "Não interpretado (IA indisponível)".

## Configuração da IA
- **Modelo validado:** `OPENAI_MODEL=gpt-4.1-mini`, testado a 2026-12-04, incluindo resposta em JSON estruturado.
- **Onde está definido:**
  - `.env.local`, só no servidor e fora do git;
  - documentado em `.env.example`.
- **Para a Vercel:** é preciso definir `OPENAI_API_KEY` e `OPENAI_MODEL` nas variáveis de ambiente do projeto (sem o prefixo `VITE_`).
O fornecedor usado é o primeiro que tenha **chave e modelo** definidos, por esta ordem: `OPENAI_*`, `GEMINI_*`, `OPENROUTER_*`.
Com `OPENAI_API_KEY` preenchida e `OPENAI_MODEL` vazio, a leitura real funciona sem IA e avisa: "falta definir OPENAI_MODEL".

## Ficheiros
| Ficheiro | Conteúdo |
|---|---|
| `server/mining/safeFetch.ts` | Leitura segura de páginas |
| `server/mining/extractPage.ts` | Extração de factos do HTML |
| `server/mining/aiAnalyze.ts` | Escolha do fornecedor de IA, prompt e validação da resposta |
| `server/mining/analyzeUrlHandler.ts` | Lógica do endpoint |
| `server/mining/nodeAdapter.ts` | Ligação a pedidos Node |
| `api/mining/analyze-url.ts` | Função Vercel |
| `vite.config.ts` | Plugin `radar-dev-api`, que serve a mesma rota em desenvolvimento |
| `src/lib/mining/*` | Tipos, chamada do browser e conversão para `WatchedOffer` |

## Notas
- **Antivírus neste computador.** O Avast interceta HTTPS. Em desenvolvimento, o Node tem de confiar nos certificados do Windows, por isso o `npm run dev` passou a usar `node --use-system-ca`. Na Vercel isto não se aplica.
- **"Terminar sessão"** passou a fechar só a sessão atual (`scope: 'local'`). Antes, sair numa janela invalidava a sessão em todas as outras.
- **Pendente:**
  - o atalho "Analisar URL Concorrente" da Visão Geral continua a ser de demonstração (só a página Mineração faz leitura real);
  - guardar ofertas mineradas e o histórico na conta (requer novas tabelas);
  - pesquisa de anúncios reais com o Apify.

## Testes
`npm test`: 39 testes, dos quais 14 da mineração. Cobrem SSRF (incluindo um servidor local que nunca chega a ser contactado), extração, preços, escolha do fornecedor, validação da IA, autenticação, limite de pedidos e mapeamento da oferta.
